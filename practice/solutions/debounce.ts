export interface Debounced<T, A extends unknown[]> {
  (this: T, ...args: A): void
  cancel(): void
}

export function debounce<T, A extends unknown[]>(
  fn: (this: T, ...args: A) => void,
  wait: number,
): Debounced<T, A> {
  let timer: ReturnType<typeof setTimeout> | undefined
  function debounced(this: T, ...args: A) {
    clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), wait)
  }
  debounced.cancel = () => clearTimeout(timer)
  return debounced
}
