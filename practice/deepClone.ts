/**
 * 深層複製，不能使用 structuredClone 或 JSON。
 * - 支援一般物件、陣列、Date、Map、Set
 * - 支援循環引用（提示：WeakMap）
 * - 函式直接沿用同一個
 */
export function deepClone<T>(value: T): T {
  throw new Error('還沒實作')
}
