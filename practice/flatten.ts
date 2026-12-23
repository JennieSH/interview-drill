/**
 * 攤平巢狀陣列，不能使用 Array.prototype.flat。
 * - depth 是要攤平幾層，預設全部
 * - 不能改到原本的陣列
 */
export type Nested<T> = (T | Nested<T>)[]

export function flatten<T>(items: Nested<T>, depth = Infinity): Nested<T> {
  throw new Error('還沒實作')
}
