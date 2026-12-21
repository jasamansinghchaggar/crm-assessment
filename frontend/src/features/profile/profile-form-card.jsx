import { zodResolver } from "@hookform/resolvers/zod"
import { useId, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertTitle } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { emailSchema, showSubmitError } from "@/features/auth/auth-validation"
import { updateProfile } from "@/lib/auth"

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Use 100 characters or fewer."),
  email: emailSchema,
})

export function ProfileFormCard({ user, onUserUpdated, onSessionEnded }) {
  const id = useId()
  const [notice, setNotice] = useState("")
  const {
    register,
    reset,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name ?? "",
      email: user.email ?? "",
    },
  })

  async function submit(values) {
    setNotice("")
    try {
      const { user: updated } = await updateProfile(values)
      reset(values)
      onUserUpdated(updated)
      setNotice("Profile updated.")
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      showSubmitError(error, {
        fields: ["name", "email"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Profile</h2>
        <CardDescription>
          Update the name and email address shown across the CRM.
        </CardDescription>
      </CardHeader>
      <form
        noValidate
        onSubmit={handleSubmit(submit, () => setNotice(""))}
        className="flex flex-col gap-6"
      >
        <CardContent>
          <div className="flex flex-col gap-6">
            <AuthFormError error={errors.root} />
            {notice && (
              <Alert role="status">
                <AlertTitle>{notice}</AlertTitle>
              </Alert>
            )}
            <AuthField
              {...register("name")}
              id={`${id}-name`}
              label="Name"
              autoComplete="name"
              error={errors.name}
              required
            />
            <AuthField
              {...register("email")}
              id={`${id}-email`}
              label="Email"
              type="email"
              autoComplete="email"
              error={errors.email}
              required
              description="Used to sign in. Other members see this address."
            />
          </div>
        </CardContent>
        <CardFooter>
          <AuthSubmitButton pending={isSubmitting} pendingLabel="Saving…">
            Save changes
          </AuthSubmitButton>
        </CardFooter>
      </form>
    </Card>
  )
}
