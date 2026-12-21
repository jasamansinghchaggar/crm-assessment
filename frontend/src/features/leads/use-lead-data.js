import { useEffect, useState } from "react"

// Like useTeamData, but the loader receives a memoised `input` object instead
// of a page number, so filters, sort and lead ids can drive the same states.
export function useLeadData(load, { input, version, onSessionEnded }) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal, input).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ input, version, data })
      },
      (error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) onSessionEnded()
        else setResult({ input, version, error })
      }
    )
    return () => controller.abort()
  }, [load, input, version, onSessionEnded])

  return result && result.input === input && result.version === version
    ? result
    : null
}
