import { useEffect, useState } from 'react'

export interface Item {
  id: number
  name: string
}

type State = { status: 'idle' | 'loading' | 'error' } | { status: 'done'; items: Item[] }

export function SearchBox({
  search,
}: {
  search: (query: string, signal: AbortSignal) => Promise<Item[]>
}) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ status: 'idle' })

  useEffect(() => {
    if (!query) {
      setState({ status: 'idle' })
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setState({ status: 'loading' })
      try {
        const items = await search(query, controller.signal)
        // 就算 search 沒有理會 signal，過期的結果也不能顯示
        if (!controller.signal.aborted) setState({ status: 'done', items })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'error' })
      }
    }, 500)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, search])

  return (
    <>
      <input
        type="search"
        aria-label="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {state.status === 'loading' && <p>Loading…</p>}
      {state.status === 'error' && <p role="alert">Something went wrong</p>}
      {state.status === 'done' && state.items.length === 0 && <p>No results</p>}
      {state.status === 'done' && state.items.length > 0 && (
        <ul>
          {state.items.map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}
        </ul>
      )}
    </>
  )
}
