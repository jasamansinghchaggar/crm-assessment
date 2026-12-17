import { useEffect, useState } from "react"

export function useTeamData(load, { page, version, onSessionEnded }) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal, page).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ page, version, data })
      },
      (error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) onSessionEnded()
        else setResult({ page, version, error })
      }
    )
    return () => controller.abort()
  }, [load, page, version, onSessionEnded])

  return result && result.page === page && result.version === version
    ? result
    : null
}
