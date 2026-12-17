import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Link } from "react-router"
import { z } from "zod"

import { PageCard } from "@/components/layout/page-card"
import { buttonVariants } from "@/components/ui/button"
import { CardContent, CardFooter } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { emailSchema, showSubmitError } from "@/features/auth/auth-validation"
import { requestPasswordReset } from "@/lib/auth"

const schema = z.object({ email: emailSchema })
const backLink = (
  <Link to="/login" className={buttonVariants({ variant: "outline" })}>
    Back to sign in
  </Link>
)

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  })

  async function submit(values) {
    try {
      await requestPasswordReset(values)
      setSubmitted(true)
    } catch (error) {
      showSubmitError(error, { fields: ["email"], setError, setFocus })
    }
  }

  if (submitted) {
    return (
      <PageCard
        title="Check your email"
        description="If an account exists for that email, a password reset link has been sent."
      >
        <CardFooter>{backLink}</CardFooter>
      </PageCard>
    )
  }

  return (
    <PageCard
      title="Forgot password?"
      description="Enter your work email to request a password reset link."
    >
      <form
        noValidate
        onSubmit={handleSubmit(submit)}
        className="flex flex-col gap-6"
      >
        <CardContent>
          <FieldGroup>
            <AuthFormError error={errors.root} />
            <AuthField
              {...register("email")}
              id="reset-email"
              label="Email"
              type="email"
              autoComplete="email"
              error={errors.email}
              required
            />
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col items-start gap-2">
          <AuthSubmitButton pending={isSubmitting} pendingLabel="Sending link…">
            Send reset link
          </AuthSubmitButton>
          {backLink}
        </CardFooter>
      </form>
    </PageCard>
  )
}
