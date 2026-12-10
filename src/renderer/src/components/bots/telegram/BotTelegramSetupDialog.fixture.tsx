import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { PortalContainerContext } from '../../ui/portal-container-context'
import { base } from '../bot-connectors-host-fixture'
import { BotTelegramSetupDialog } from './BotTelegramSetupDialog'
import type { TelegramSetupStep } from './telegram-setup-step'

const BOT = { ...base, id: 'bot-scout', name: 'Scout' }
const PAIRING = {
  pairingId: 'pair-fixture-1',
  suggestedUsername: 'scout_a8f29c10fe_bot',
  deepLink: 'https://t.me/newbot/OrcaSetupBot/scout_a8f29c10fe_bot?name=Scout',
  expiresAt: Date.now() + 580_000
}
const CONNECTED = {
  telegramBotId: '777001',
  botId: 'bot-scout',
  botUsername: 'scout_a8f29c10fe_bot',
  botName: 'Scout',
  ownerTelegramUserId: '5001',
  ownerName: 'Maya Lin',
  ownerUsername: 'mayalin',
  canReadAllGroupMessages: false,
  canJoinGroups: true,
  hasTopicsEnabled: false,
  pollState: 'connected' as const
}

function Stage({ step, height }: { step: TelegramSetupStep; height: number }) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  return (
    <div
      ref={setBox}
      className="relative translate-x-0 bg-background"
      style={{ width: 520, height }}
    >
      {box ? (
        <PortalContainerContext.Provider value={box}>
          <BotTelegramSetupDialog bot={BOT} open onOpenChange={() => {}} initialStep={step} />
        </PortalContainerContext.Provider>
      ) : null}
    </div>
  )
}

export const qr = defineFixture({
  width: 520,
  render: () => (
    <Stage height={430} step={{ kind: 'qr', pairing: PAIRING, expired: false, error: null }} />
  )
})
export const qrSoon = defineFixture({
  width: 520,
  render: () => (
    <Stage
      height={430}
      step={{
        kind: 'qr',
        pairing: { ...PAIRING, expiresAt: Date.now() + 102_000 },
        expired: false,
        error: null
      }}
    />
  )
})
export const qrExpired = defineFixture({
  width: 520,
  render: () => (
    <Stage height={430} step={{ kind: 'qr', pairing: PAIRING, expired: true, error: null }} />
  )
})
export const connected = defineFixture({
  width: 520,
  render: () => <Stage height={290} step={{ kind: 'connected', bot: CONNECTED, error: null }} />
})
export const connectedPrivacyOff = defineFixture({
  width: 520,
  render: () => (
    <Stage
      height={240}
      step={{
        kind: 'connected',
        bot: { ...CONNECTED, canReadAllGroupMessages: true },
        error: null
      }}
    />
  )
})
