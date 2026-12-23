/**
 * 停止呼叫 wait 毫秒後，才用最後一次的參數執行 fn。
 * - 保留 this 和參數
 * - cancel() 取消還沒執行的那次
 */
export interface Debounced<T, A extends unknown[]> {
  (this: T, ...args: A): void
  cancel(): void
}

export function debounce<T, A extends unknown[]>(
  fn: (this: T, ...args: A) => void,
  wait: number,
): Debounced<T, A> {
  throw new Error('還沒實作')
}
