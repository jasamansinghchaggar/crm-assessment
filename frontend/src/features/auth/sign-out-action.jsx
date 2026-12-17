import { useState } from "react"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export function SignOutAction({ onSignOut }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function handleSignOut() {
    setPending(true)
    setError("")
    try {
      await onSignOut()
    } catch (error) {
      setError(`Could not sign out. ${error.message}`)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      )}
      <Button variant="outline" onClick={handleSignOut} disabled={pending}>
        {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
        {pending ? "Signing out…" : "Sign out"}
      </Button>
    </>
  )
}
