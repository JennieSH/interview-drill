/**
 * 比較兩個值的內容是否相同。
 * - 支援基本型別、一般物件、陣列、Date
 * - NaN 等於 NaN
 * - 陣列和物件不相等，例如 [] 和 {}
 * - { a: undefined } 和 {} 不相等
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  throw new Error('還沒實作')
}
