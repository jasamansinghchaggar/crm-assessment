import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { notify } from "@/components/ui/toast"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { Field, FieldTitle } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { AuthField, AuthFormError } from "@/features/auth/auth-form-fields"
import { showSubmitError } from "@/features/auth/auth-validation"
import { updateProfile } from "@/lib/auth"

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Use 100 characters or fewer."),
})

export function ProfileFormCard({ user, onUserUpdated, onSessionEnded }) {
  const id = useId()
  const formId = `${id}-form`
  const {
    register,
    reset,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name ?? "",
    },
  })

  async function submit({ name }) {
    try {
      const { user: updated } = await updateProfile({ name })
      reset({ name })
      onUserUpdated(updated)
      notify("Profile updated.")
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      showSubmitError(error, {
        fields: ["name"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Profile</h2>
        <CardDescription>Update the name shown across the CRM.</CardDescription>
        <CardAction>
          <Button
            type="submit"
            form={formId}
            disabled={!isDirty || isSubmitting}
          >
            {isSubmitting && (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            )}
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </CardAction>
      </CardHeader>
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit(submit)}
        className="flex flex-col gap-6"
      >
        <CardContent>
          <div className="flex flex-col gap-6">
            <AuthFormError error={errors.root} />
            <AuthField
              {...register("name")}
              id={`${id}-name`}
              label="Name"
              autoComplete="name"
              error={errors.name}
              required
            />
            <Field>
              <FieldTitle>Email</FieldTitle>
              <p className="text-sm wrap-anywhere">{user.email}</p>
            </Field>
          </div>
        </CardContent>
      </form>
    </Card>
  )
}
