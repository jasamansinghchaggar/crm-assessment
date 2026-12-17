import { zodResolver } from "@hookform/resolvers/zod"
import { useId, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertTitle } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import {
  newPasswordSchema,
  passwordConfirmationSchema,
  passwordMismatchError,
  showSubmitError,
} from "@/features/auth/auth-validation"
import { changePassword } from "@/lib/auth"

const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: newPasswordSchema,
    confirmation: passwordConfirmationSchema,
    revokeOtherSessions: z.boolean(),
  })
  .refine(
    ({ newPassword, confirmation }) => newPassword === confirmation,
    passwordMismatchError
  )

export function ChangePasswordCard({ onSessionEnded, onSessionsChanged }) {
  const id = useId()
  const [notice, setNotice] = useState("")
  const {
    control,
    register,
    reset,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmation: "",
      revokeOtherSessions: true,
    },
  })

  async function submit({ currentPassword, newPassword, revokeOtherSessions }) {
    setNotice("")
    try {
      await changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions,
      })
      reset()
      setNotice(
        revokeOtherSessions
          ? "Password changed. Other sessions were signed out."
          : "Password changed."
      )
      if (revokeOtherSessions) onSessionsChanged()
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      if (error.code === "INVALID_CURRENT_PASSWORD") {
        setError(
          "currentPassword",
          { message: "Current password is incorrect." },
          { shouldFocus: true }
        )
        return
      }
      showSubmitError(error, {
        fields: ["currentPassword", "newPassword"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Change password</h2>
        <CardDescription>
          Update your password while keeping this session signed in.
        </CardDescription>
      </CardHeader>
      <form
        noValidate
        onSubmit={handleSubmit(submit, () => setNotice(""))}
        className="flex flex-col gap-6"
      >
        <CardContent>
          <FieldGroup>
            <AuthFormError error={errors.root} />
            {notice && (
              <Alert role="status">
                <AlertTitle>{notice}</AlertTitle>
              </Alert>
            )}
            <AuthField
              {...register("currentPassword")}
              id={`${id}-current`}
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={errors.currentPassword}
              required
            />
            <AuthField
              {...register("newPassword")}
              id={`${id}-new`}
              label="New password"
              type="password"
              autoComplete="new-password"
              error={errors.newPassword}
              required
              description="Use at least 8 characters, including uppercase and lowercase letters, a number, and a special character."
            />
            <AuthField
              {...register("confirmation")}
              id={`${id}-confirmation`}
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmation}
              required
            />
            <Field orientation="horizontal">
              <Controller
                name="revokeOtherSessions"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    name={field.name}
                    ref={field.ref}
                    id={`${id}-revoke`}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <FieldLabel htmlFor={`${id}-revoke`}>
                Sign out other sessions
              </FieldLabel>
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <AuthSubmitButton
            pending={isSubmitting}
            pendingLabel="Changing password…"
          >
            Change password
          </AuthSubmitButton>
        </CardFooter>
      </form>
    </Card>
  )
}
