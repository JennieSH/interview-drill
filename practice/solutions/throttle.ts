export function throttle<T, A extends unknown[]>(
  fn: (this: T, ...args: A) => void,
  wait: number,
): (this: T, ...args: A) => void {
  let waiting = false
  let pending: (() => void) | null = null

  const run = (call: () => void) => {
    waiting = true
    setTimeout(() => {
      waiting = false
      const next = pending
      pending = null
      if (next) run(next)
    }, wait)
    call()
  }

  return function (...args) {
    const call = () => fn.apply(this, args)
    if (waiting) pending = call
    else run(call)
  }
}
