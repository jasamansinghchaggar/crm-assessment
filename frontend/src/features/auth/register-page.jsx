import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { Button } from "@/components/ui/button"
import { CardContent, CardFooter } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { readLinkToken } from "@/features/auth/auth-validation"
import { InvalidAuthLink } from "@/features/auth/invalid-auth-link"
import { NewPasswordForm } from "@/features/auth/new-password-form"
import { SignOutAction } from "@/features/auth/sign-out-action"
import { getRoleDashboard } from "@/features/dashboard/dashboard-roles"
import { registerAccount, verifyInvitation } from "@/lib/auth"

function InvalidInvitation() {
  return (
    <InvalidAuthLink
      title="Invitation unavailable"
      description="This invitation link is missing, invalid, expired, or already used. Ask your CRM administrator for a new invitation."
      to="/login"
      action="Back to sign in"
    />
  )
}

function VerifyInvitation({ token }) {
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    verifyInvitation(token, controller.signal).then(
      (invitation) => {
        if (!controller.signal.aborted) setResult({ invitation })
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ error })
      }
    )
    return () => controller.abort()
  }, [token, attempt])

  async function submit(values) {
    try {
      await registerAccount({ token, ...values })
      navigate("/login", { replace: true, state: { authNotice: "registered" } })
    } catch (error) {
      if (error.code !== "INVALID_INVITATION") throw error
      setResult({ error })
    }
  }

  if (!result) {
    return (
      <PageCard
        title="Verifying invitation"
        description="Checking whether you can use this link."
      >
        <CardContent>
          <Spinner />
        </CardContent>
      </PageCard>
    )
  }

  if (result.error?.code === "INVALID_INVITATION") return <InvalidInvitation />
  if (result.error) {
    return (
      <PageCard
        title="Could not verify invitation"
        description="The invitation could not be checked right now. Try again."
      >
        <CardFooter>
          <Button
            variant="outline"
            onClick={() => {
              setResult(null)
              setAttempt((value) => value + 1)
            }}
          >
            Try again
          </Button>
        </CardFooter>
      </PageCard>
    )
  }

  const { email, role } = result.invitation
  const roleLabel = getRoleDashboard(role)?.label ?? role

  return (
    <PageCard
      title="Accept invitation"
      description={
        <>
          Create a CRM account for{" "}
          <strong className="wrap-anywhere">{email}</strong> with the{" "}
          <strong>{roleLabel}</strong> role.
        </>
      }
    >
      <NewPasswordForm registration onSubmit={submit} />
    </PageCard>
  )
}

export function RegisterPage({ user, onSignOut }) {
  const [params] = useSearchParams()
  const token = readLinkToken(params)

  if (!token) return <InvalidInvitation />
  if (user) {
    return (
      <PageCard
        title="Accept invitation"
        description="Sign out of your current account to accept this invitation."
      >
        <CardFooter className="flex-col items-start gap-4">
          <SignOutAction onSignOut={onSignOut} />
        </CardFooter>
      </PageCard>
    )
  }

  return <VerifyInvitation key={token} token={token} />
}
