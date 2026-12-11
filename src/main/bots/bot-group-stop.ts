import { botGroupRemoteKey, botGroupRoom } from '../../shared/bots/bot-group'
import { structuredAgentSessionPayloadFingerprint } from '../../shared/agent-session/lifecycle/operations/structured-agent-session-mutation'
import { runKeyedSerializedOperation } from '../../shared/concurrency/keyed-serialized-operations'
import { mintAgentSessionOperationId } from '../runtime/orchestration/mailbox/structured-pointer/structured-pointer-operation-id'
import { requireStructuredHost } from './bot-chat-session'
import type { BotGroupRuntime } from './bot-group-runtime'
import { BotFailureError } from '../../shared/bots/bot-failure-copy'
import { QUEUED_MESSAGE_RETURNED_TURN_ENDED } from '../../shared/agent-session/requests/queued-message-return-refusal'
import type { StructuredAgentSessionHost } from '../native-chat/agent-session-wire/host/structured-agent-session-host'

/** The cutoff and the cancels are one room operation, so a send at the new revision cannot start
 *  a turn that a late cancel then stops. */
export function stopBotGroup(
  groups: BotGroupRuntime,
  groupId: string,
  botId?: string,
  threadId?: string
) {
  return runKeyedSerializedOperation(groups.queues, groupId, async () => {
    const group = groups.store.get(groupId)
    const previous = botGroupRoom(group, threadId)
    const sequence = groups.store.roomMessages(groupId, threadId, 1)[0]?.sequence ?? 0
    const stopping = (member: { botId: string }) => !botId || member.botId === botId
    const members = previous.members.map((member) =>
      stopping(member) ? { ...member, stoppedThroughSequence: sequence } : member
    )
    // Remote members can't be stopped from here: their unanswered asks only say so.
    for (const message of groups.store.roomMessages(groupId, threadId, 40)) {
      const stops = (ask: NonNullable<typeof message.remoteAsks>[number]) =>
        !ask.reply && !ask.stopped && stopping({ botId: botGroupRemoteKey(ask) })
      if (message.remoteAsks?.some(stops)) {
        groups.store.update({
          ...message,
          remoteAsks: message.remoteAsks.map((ask) =>
            stops(ask) ? { ...ask, stopped: true as const } : ask
          )
        })
      }
    }
    groups.store.put({
      ...group,
      revision: group.revision + 1,
      ...(threadId
        ? {
            threads: group.threads?.map((thread) =>
              thread.id === threadId ? { ...thread, members } : thread
            )
          }
        : { members })
    })
    groups.changed(group.id)
    const host = await requireStructuredHost(groups.runtime)
    const cancelled = await Promise.all(
      previous.members.filter(stopping).map(({ sessionId }) =>
        host.cancel(
          { callerKey: `bot-group-stop:${groupId}` },
          {
            envelope: {
              sessionId,
              clientOperationId: mintAgentSessionOperationId(Date.now()),
              expectedRuntimeFence:
                host.deps.store.requireWritableRecord(sessionId).lease.runtimeFence,
              payloadFingerprint: structuredAgentSessionPayloadFingerprint({
                method: 'agentSession.cancel',
                sessionId,
                fields: {}
              })
            }
          }
        )
      )
    )
    await returnStoppedQueuedCards(
      groups,
      host,
      new Set(previous.members.filter(stopping).map(({ sessionId }) => sessionId)),
      group.id,
      sequence
    )
    return cancelled
  })
}

/** A queued card of a stopped turn returns to its owner, and its room turn reads not started: both at the Stop. */
async function returnStoppedQueuedCards(
  groups: BotGroupRuntime,
  host: StructuredAgentSessionHost,
  sessionIds: ReadonlySet<string>,
  groupId: string,
  through: number
): Promise<void> {
  for (const sessionId of sessionIds) {
    const page = await host.history({ sessionId, direction: 'tail' })
    const cards = page.ok ? (page.page.queuedMessages ?? []) : []
    const messageIds: string[] = []
    for (const card of cards) {
      const message = groups.store.operationMessage(card.messageId)
      const turn = message?.turns.find(
        (item) => item.operationId === card.messageId && item.sessionId === sessionId
      )
      if (
        card.state !== 'waiting' ||
        !message ||
        !turn ||
        message.groupId !== groupId ||
        (message.rootSequence ?? message.sequence) > through
      ) {
        continue
      }
      messageIds.push(card.messageId)
      const error = new BotFailureError('groupTurnInactive')
      groups.store.update({
        ...message,
        turns: message.turns.map((item) =>
          item.operationId === card.messageId
            ? { ...item, error: error.message, failure: error.data.botFailure }
            : item
        )
      })
    }
    if (messageIds.length > 0) {
      const { journal } = await host.conversation(sessionId)
      await journal.queuedMessages.returnToOwner(messageIds, QUEUED_MESSAGE_RETURNED_TURN_ENDED)
    }
  }
}
