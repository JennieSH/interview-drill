export interface Item {
  id: number
  name: string
}

/**
 * 搜尋框：停止輸入 500ms 後才呼叫 search。
 * - 輸入框是 type="search"，名稱（aria-label）是 Search
 * - 結果用 <ul>、<li> 顯示；清空輸入時清掉結果，也不搜尋
 * - 搜尋中顯示 Loading…，沒有結果顯示 No results
 * - 失敗時用 role="alert" 顯示 Something went wrong
 * - 舊的搜尋比較晚回來時，不能蓋掉新結果；開始新的搜尋時，用 signal 取消舊的
 */
export function SearchBox(props: {
  search: (query: string, signal: AbortSignal) => Promise<Item[]>
}) {
  return null
}
