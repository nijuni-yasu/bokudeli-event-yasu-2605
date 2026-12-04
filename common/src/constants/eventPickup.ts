/**
 * 受取枠の長さ（分）。受取枠は「受取時刻の 30 分前〜受取時刻」。
 * 受取時刻を主催者が指定できるまでは、受取時刻 = イベント開始時刻として扱う（#1534 / #1427）。
 */
export const PICKUP_WINDOW_MINUTES = 30

/** {@link PICKUP_WINDOW_MINUTES} のミリ秒表現 */
export const PICKUP_WINDOW_MILLIS = PICKUP_WINDOW_MINUTES * 60 * 1000
