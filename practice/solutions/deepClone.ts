export function deepClone<T>(value: T): T {
  const seen = new WeakMap<object, unknown>()

  const clone = (v: unknown): unknown => {
    if (typeof v !== 'object' || v === null) return v
    if (seen.has(v)) return seen.get(v)
    if (v instanceof Date) return new Date(v)

    // 要先記下複製品，再處理裡面的內容，循環引用才找得到
    if (v instanceof Map) {
      const copy = new Map()
      seen.set(v, copy)
      for (const [key, item] of v) copy.set(clone(key), clone(item))
      return copy
    }
    if (v instanceof Set) {
      const copy = new Set()
      seen.set(v, copy)
      for (const item of v) copy.add(clone(item))
      return copy
    }
    const copy: object = Array.isArray(v) ? [] : {}
    seen.set(v, copy)
    for (const key of Object.keys(v)) Reflect.set(copy, key, clone(Reflect.get(v, key)))
    return copy
  }

  return clone(value) as T
}
