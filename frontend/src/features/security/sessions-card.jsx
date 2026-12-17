import { useState } from "react"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { AuthFormError } from "@/features/auth/auth-form-fields"
import { EndSessionDialog } from "@/features/security/end-session-dialog"
import { useSessionList } from "@/features/security/use-session-list"
import { revokeSession, signOutEverywhere } from "@/lib/auth"

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

function SessionTime({ value }) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return "Unknown"

  return <time dateTime={date.toISOString()}>{dateTime.format(date)}</time>
}

function SessionRow({ session, disabled, onRevoke }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <p className="font-medium">
          {session.current ? "Current session" : "Other session"}
        </p>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {session.userAgent || "Unknown browser or device"}
        </p>
        <dl className="flex flex-col gap-1 text-xs text-muted-foreground">
          <div>
            <dt className="inline">IP address: </dt>
            <dd className="inline">{session.ipAddress || "Unknown"}</dd>
          </div>
          <div>
            <dt className="inline">Last active: </dt>
            <dd className="inline">
              <SessionTime value={session.lastUsedAt} />
            </dd>
          </div>
          <div>
            <dt className="inline">Expires: </dt>
            <dd className="inline">
              <SessionTime value={session.expiresAt} />
            </dd>
          </div>
        </dl>
      </div>
      <EndSessionDialog
        label={session.current ? "Sign out this session" : "Revoke session"}
        description={
          session.current
            ? "You will be signed out here and returned to sign in."
            : "This session will be signed out. Your current session will stay active."
        }
        disabled={disabled}
        onConfirm={() => onRevoke(session)}
      />
    </li>
  )
}

export function SessionsCard({ version, onSessionsChanged, onSessionEnded }) {
  const result = useSessionList(version, onSessionEnded)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState("")

  async function endSession(session) {
    setPending(true)
    setError(null)
    setNotice("")

    try {
      if (session) await revokeSession(session.id)
      else await signOutEverywhere()

      if (!session || session.current) {
        onSessionEnded()
        return
      }
      setNotice("Session revoked.")
      onSessionsChanged()
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      if (error.code === "SESSION_NOT_FOUND") onSessionsChanged()
      setError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Active sessions</h2>
        <CardDescription>
          Review devices signed in to your account.
        </CardDescription>
      </CardHeader>
      <CardContent
        className="flex flex-col gap-4"
        aria-busy={pending || !result}
      >
        <AuthFormError error={error || result?.error} />
        {notice && (
          <Alert role="status">
            <AlertTitle>{notice}</AlertTitle>
          </Alert>
        )}
        {!result && (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner aria-hidden="true" /> Loading sessions…
          </p>
        )}
        {result?.error && (
          <Button
            variant="outline"
            className="self-start"
            onClick={onSessionsChanged}
          >
            Try again
          </Button>
        )}
        {result?.sessions?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No active sessions found.
          </p>
        )}
        {result?.sessions?.length > 0 && (
          <ul className="divide-y">
            {result.sessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                disabled={pending}
                onRevoke={endSession}
              />
            ))}
          </ul>
        )}
      </CardContent>
      <CardFooter>
        <EndSessionDialog
          label="Sign out everywhere"
          description="All sessions for this account will end, including the one on this device."
          disabled={pending}
          onConfirm={() => endSession()}
        />
      </CardFooter>
    </Card>
  )
}
