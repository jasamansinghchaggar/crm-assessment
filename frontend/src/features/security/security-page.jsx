import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"

import { buttonVariants } from "@/components/ui/button"
import { ChangePasswordCard } from "@/features/security/change-password-card"
import { SessionsCard } from "@/features/security/sessions-card"

export default function SecurityPage({ dashboardPath, onSessionEnded }) {
  const heading = useRef(null)
  const [sessionListVersion, setSessionListVersion] = useState(0)

  useEffect(() => {
    heading.current.focus({ preventScroll: true })
  }, [])

  function refreshSessions() {
    setSessionListVersion((version) => version + 1)
  }

  return (
    <section className="flex w-full max-w-4xl flex-col gap-6 self-start">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-heading text-4xl leading-10 font-normal focus:outline-none"
          >
            Account security
          </h1>
          <p className="text-muted-foreground">
            Manage your password and active sessions.
          </p>
        </div>
        <Link
          to={dashboardPath}
          className={buttonVariants({ variant: "outline" })}
        >
          Back to dashboard
        </Link>
      </header>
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
    </section>
  )
}
