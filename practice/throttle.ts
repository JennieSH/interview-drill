/**
 * 每 wait 毫秒最多執行一次。
 * - 第一次呼叫馬上執行（leading）
 * - 間隔內又有呼叫時，間隔結束後用最後一次的參數補執行一次（trailing）
 * - 保留 this 和參數
 */
export function throttle<T, A extends unknown[]>(
  fn: (this: T, ...args: A) => void,
  wait: number,
): (this: T, ...args: A) => void {
  throw new Error('還沒實作')
}
