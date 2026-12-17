import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { useForm } from "react-hook-form"

import { CardContent, CardFooter } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import {
  registerSchema,
  resetPasswordSchema,
  showSubmitError,
} from "@/features/auth/auth-validation"

export function NewPasswordForm({ registration = false, onSubmit }) {
  const id = useId()
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registration ? registerSchema : resetPasswordSchema),
    defaultValues: registration
      ? { name: "", password: "", confirmation: "" }
      : { password: "", confirmation: "" },
  })

  async function submit({ name, password }) {
    try {
      await onSubmit({ name: name || undefined, password })
    } catch (error) {
      showSubmitError(error, {
        fields: registration ? ["name", "password"] : ["password"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
      className="flex flex-col gap-6"
    >
      <CardContent>
        <FieldGroup>
          <AuthFormError error={errors.root} />
          {registration && (
            <AuthField
              {...register("name")}
              id={`${id}-name`}
              label="Name (optional)"
              autoComplete="name"
              error={errors.name}
            />
          )}
          <AuthField
            {...register("password")}
            id={`${id}-password`}
            label="New password"
            type="password"
            autoComplete="new-password"
            description="Use at least 8 characters, including uppercase and lowercase letters, a number, and a special character."
            error={errors.password}
            required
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
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <AuthSubmitButton
          pending={isSubmitting}
          pendingLabel={
            registration ? "Creating account…" : "Resetting password…"
          }
        >
          {registration ? "Create account" : "Reset password"}
        </AuthSubmitButton>
      </CardFooter>
    </form>
  )
}
