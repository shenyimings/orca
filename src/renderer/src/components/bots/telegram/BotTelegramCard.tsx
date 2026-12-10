import React from 'react'
import { TelegramIcon } from '@/components/icons/TelegramIcon'
import type { Bot, BotTelegramLink } from '../../../../../shared/bot-types'
import { BotAppBrandLogo } from '../apps/BotAppBrandLogo'
import { BotConnectorRowFrame } from '../BotConnectorRow'
import type { BotConnectorTitle } from '../bot-connector-titles'

const TELEGRAM = { id: 'telegram', Icon: TelegramIcon } as const

export function BotTelegramCard({
  link,
  title,
  defaultOpen
}: {
  bot: Bot
  link: BotTelegramLink
  title?: BotConnectorTitle
  defaultOpen?: boolean
}): React.JSX.Element {
  const handle = `@${link.botUsername.replace(/^@+/, '')}`
  return (
    <BotConnectorRowFrame
      icon={<BotAppBrandLogo app={TELEGRAM} />}
      name={title ?? handle}
      description={handle}
      status={null}
      defaultOpen={defaultOpen}
    >
      {null}
    </BotConnectorRowFrame>
  )
}
