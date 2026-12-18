import { useState } from "react"

import { ChangePasswordCard } from "@/features/security/change-password-card"
import { SessionsCard } from "@/features/security/sessions-card"

export const securityPath = "/settings/security"

export default function SecurityPage({ onSessionEnded }) {
  const [sessionListVersion, setSessionListVersion] = useState(0)

  function refreshSessions() {
    setSessionListVersion((version) => version + 1)
  }

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <ChangePasswordCard
        onSessionEnded={onSessionEnded}
        onSessionsChanged={refreshSessions}
      />
      <SessionsCard
        version={sessionListVersion}
        onSessionEnded={onSessionEnded}
        onSessionsChanged={refreshSessions}
      />
    </div>
  )
}
