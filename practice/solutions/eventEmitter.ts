type Listener = (...args: any[]) => void

export class EventEmitter {
  private listeners = new Map<string, { fn: Listener; once: boolean }[]>()

  on(event: string, fn: Listener): () => void {
    return this.add(event, fn, false)
  }

  once(event: string, fn: Listener): () => void {
    return this.add(event, fn, true)
  }

  off(event: string, fn: Listener): void {
    const list = this.listeners.get(event) ?? []
    // 每次都換成新陣列，正在執行的 emit 還是走舊的那份
    this.listeners.set(event, list.filter((l) => l.fn !== fn))
  }

  emit(event: string, ...args: unknown[]): boolean {
    const list = this.listeners.get(event) ?? []
    this.listeners.set(event, list.filter((l) => !l.once))
    for (const { fn } of list) fn(...args)
    return list.length > 0
  }

  private add(event: string, fn: Listener, once: boolean) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), { fn, once }])
    return () => this.off(event, fn)
  }
}
