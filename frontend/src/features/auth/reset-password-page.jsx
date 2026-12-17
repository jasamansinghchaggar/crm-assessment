import { useState } from "react"
import { useNavigate, useSearchParams } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { readLinkToken } from "@/features/auth/auth-validation"
import { InvalidAuthLink } from "@/features/auth/invalid-auth-link"
import { NewPasswordForm } from "@/features/auth/new-password-form"

function InvalidResetLink() {
  return (
    <InvalidAuthLink
      title="Reset link unavailable"
      description="This password reset link is missing, invalid, expired, or already used. Request a new link to continue."
      to="/forgot-password"
      action="Request a new link"
    />
  )
}

function ResetForm({ token, onReset }) {
  const navigate = useNavigate()
  const [invalid, setInvalid] = useState(false)

  async function submit({ password }) {
    try {
      await onReset({ token, password })
      navigate("/login", {
        replace: true,
        state: { authNotice: "passwordReset" },
      })
    } catch (error) {
      if (error.code !== "INVALID_RESET_TOKEN") throw error
      setInvalid(true)
    }
  }

  if (invalid) return <InvalidResetLink />

  return (
    <PageCard
      title="Reset password"
      description="Choose a new password for your CRM account."
    >
      <NewPasswordForm onSubmit={submit} />
    </PageCard>
  )
}

export function ResetPasswordPage({ onReset }) {
  const [params] = useSearchParams()
  const token = readLinkToken(params)

  return token ? (
    <ResetForm key={token} token={token} onReset={onReset} />
  ) : (
    <InvalidResetLink />
  )
}
