import { BotFailureError } from '../../bots/bot-failure-copy'

/** A host guard refused a queued card because its turn ended for good: the card returns to the owner rather than holding as a failed send. */
export class QueuedMessageReturnRefusal extends Error {
  override readonly name = 'QueuedMessageReturnRefusal'
}

export const QUEUED_MESSAGE_RETURNED_TURN_ENDED = 'turn_ended' as const

export function isQueuedMessageReturnRefusal(error: unknown): error is QueuedMessageReturnRefusal {
  return error instanceof QueuedMessageReturnRefusal
}

/** A room turn no longer active is a return refusal; any other error passes through unchanged. */
export function returnRefusalOf(error: unknown): unknown {
  return error instanceof BotFailureError && error.data.botFailure.code === 'groupTurnInactive'
    ? new QueuedMessageReturnRefusal(error.message)
    : error
}
