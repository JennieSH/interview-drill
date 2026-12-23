/**
 * 自己實作 Promise.all，不能使用 Promise.all、allSettled。
 * - 結果照輸入的順序，不是完成的順序
 * - 可以混用不是 Promise 的值
 * - 空陣列直接 resolve
 * - 任何一個失敗就 reject
 */
export function promiseAll<T>(items: (T | PromiseLike<T>)[]): Promise<T[]> {
  throw new Error('還沒實作')
}
