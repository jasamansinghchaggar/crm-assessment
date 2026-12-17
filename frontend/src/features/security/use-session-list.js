import { useEffect, useState } from "react"

import { listSessions } from "@/lib/auth"

export function useSessionList(version, onSessionEnded) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    listSessions(controller.signal).then(
      (sessions) => {
        if (!controller.signal.aborted) setResult({ version, sessions })
      },
      (error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          onSessionEnded()
          return
        }
        setResult({ version, error })
      }
    )

    return () => controller.abort()
  }, [version, onSessionEnded])

  return result?.version === version ? result : null
}
