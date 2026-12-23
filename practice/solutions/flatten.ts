export type Nested<T> = (T | Nested<T>)[]

export function flatten<T>(items: Nested<T>, depth = Infinity): Nested<T> {
  const out: Nested<T> = []
  for (const item of items) {
    // 不用 push(...陣列)，元素太多時會超過參數數量上限
    if (Array.isArray(item) && depth > 0) for (const x of flatten(item, depth - 1)) out.push(x)
    else out.push(item)
  }
  return out
}
