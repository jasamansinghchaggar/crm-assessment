import { zodResolver } from "@hookform/resolvers/zod"
import { IconAlertCircle } from "@tabler/icons-react"
import { Controller, useForm } from "react-hook-form"
import { Link } from "react-router"
import { z } from "zod"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { CardContent, CardFooter } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { emailSchema } from "@/features/auth/auth-validation"

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  rememberMe: z.boolean(),
})

export function LoginForm({ onSignIn, restoreError }) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  })

  async function submit(values) {
    try {
      await onSignIn(values)
    } catch (error) {
      const fieldErrors = Array.isArray(error.details)
        ? error.details.filter(
            (detail) =>
              (detail?.field === "email" || detail?.field === "password") &&
              typeof detail.message === "string"
          )
        : []

      if (error.status === 422 && fieldErrors.length) {
        for (const { field, message } of fieldErrors)
          setError(field, { message })
        setFocus(fieldErrors[0].field)
        return
      }

      setError("root", {
        message:
          error.code === "INVALID_CREDENTIALS"
            ? "Email or password is incorrect."
            : error.message,
      })
    }
  }

  const errorMessage = errors.root?.message || (!isSubmitted && restoreError)

  return (
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      className="flex flex-col gap-6"
    >
      <CardContent>
        <FieldGroup>
          {errorMessage && (
            <Alert variant="destructive">
              <IconAlertCircle aria-hidden="true" />
              <AlertTitle>{errorMessage}</AlertTitle>
            </Alert>
          )}
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              {...register("email")}
              id="email"
              type="email"
              autoComplete="username"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            <FieldError id="email-error">{errors.email?.message}</FieldError>
          </Field>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              {...register("password")}
              id="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
            />
            <FieldError id="password-error">
              {errors.password?.message}
            </FieldError>
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Field orientation="horizontal" className="w-auto">
              <Controller
                name="rememberMe"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="remember-me"
                    name={field.name}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  />
                )}
              />
              <FieldLabel htmlFor="remember-me">Remember me</FieldLabel>
            </Field>
            <Link
              to="/forgot-password"
              className={buttonVariants({ variant: "link" })}
            >
              Forgot password?
            </Link>
          </div>
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting && (
            <Spinner data-icon="inline-start" aria-hidden="true" />
          )}
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </CardFooter>
    </form>
  )
}
