import { onSchedule } from 'firebase-functions/v2/scheduler'
import { broadcastEventConcludedMessage } from './utils/lineEventBroadcast.js'

const LINE_SECRETS = ['LINE_CHANNEL_ACCESS_TOKEN'] as const

/**
 * legacy line_event_information から移行。export 名は維持する。
 * LINE の一斉配信はこのスケジュール実行だけで行う。呼び出し元を検証しない HTTP 版
 * `broadcast_event_message_request` は #2433 で削除した。
 */
export const line_event_information = onSchedule(
  {
    schedule: '15 12 * * 5',
    timeZone: 'Asia/Tokyo',
    region: 'asia-northeast1',
    secrets: [...LINE_SECRETS],
  },
  async () => {
    await broadcastEventConcludedMessage()
  },
)
