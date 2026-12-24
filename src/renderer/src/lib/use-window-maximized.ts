import { useEffect, useState } from 'react'

export function useWindowMaximized(): boolean {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    const api = window.api
    if (!api) return
    return api.onMaximized(setMaximized)
  }, [])

  return maximized
}
