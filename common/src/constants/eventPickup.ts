/**
 * 受取枠（商品をお店から受け取る時間帯）の長さ（分）。受取枠は「受取時刻（受取枠の終わり）の 30 分前〜受取時刻」。
 * 受取時刻を主催者が指定しないイベントは、イベント開始時刻を受取時刻として扱う（#1534 / #1427）。
 */
export const PICKUP_WINDOW_MINUTES = 30

/** {@link PICKUP_WINDOW_MINUTES} のミリ秒表現 */
export const PICKUP_WINDOW_MILLIS = PICKUP_WINDOW_MINUTES * 60 * 1000

/** 主催者が受取時刻を指定するときの刻み（分）（#1427） */
export const PICKUP_STEP_MINUTES = 15

/** {@link PICKUP_STEP_MINUTES} のミリ秒表現 */
export const PICKUP_STEP_MILLIS = PICKUP_STEP_MINUTES * 60 * 1000
