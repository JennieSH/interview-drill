/**
 * - on(event, fn)：註冊，回傳取消註冊的函式
 * - off(event, fn)：取消註冊，用 once 註冊的也能取消
 * - once(event, fn)：只執行一次
 * - emit(event, ...args)：依註冊順序執行，回傳有沒有人監聽
 * - emit 途中有人取消註冊，不能害其他監聽器被跳過
 */
type Listener = (...args: any[]) => void

export class EventEmitter {
  on(event: string, fn: Listener): () => void {
    throw new Error('還沒實作')
  }

  off(event: string, fn: Listener): void {
    throw new Error('還沒實作')
  }

  once(event: string, fn: Listener): () => void {
    throw new Error('還沒實作')
  }

  emit(event: string, ...args: unknown[]): boolean {
    throw new Error('還沒實作')
  }
}
