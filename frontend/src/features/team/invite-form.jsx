import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { CardContent, CardFooter } from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { emailSchema, showSubmitError } from "@/features/auth/auth-validation"
import { roleLabel } from "@/features/team/team-display"

export function InviteForm({ roles, pending, onInvite }) {
  const items = roles.map((role) => ({
    label: roleLabel(role),
    value: role.id,
  }))
  const schema = z.object({
    email: emailSchema,
    roleId: z.string().refine((id) => roles.some((role) => role.id === id), {
      message: "Select an eligible role.",
    }),
  })
  const {
    control,
    handleSubmit,
    register,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", roleId: "" },
  })

  async function submit(values) {
    try {
      await onInvite(values)
      reset()
    } catch (error) {
      showSubmitError(error, {
        fields: ["email", "roleId"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
      className="flex flex-col gap-4"
    >
      <CardContent>
        <FieldGroup>
          <AuthFormError error={errors.root} />
          <AuthField
            {...register("email")}
            id="invite-email"
            label="Work email"
            type="email"
            autoComplete="off"
            error={errors.email}
            required
          />
          <Field data-invalid={!!errors.roleId}>
            <FieldLabel htmlFor="invite-role">Role</FieldLabel>
            <Controller
              name="roleId"
              control={control}
              render={({ field }) => (
                <Select
                  name={field.name}
                  items={items}
                  value={field.value || null}
                  onValueChange={(value) => field.onChange(value ?? "")}
                  required
                >
                  <SelectTrigger
                    id="invite-role"
                    ref={field.ref}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.roleId}
                    aria-describedby={
                      errors.roleId ? "invite-role-error" : undefined
                    }
                  >
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {items.map(({ label, value }) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError id="invite-role-error">
              {errors.roleId?.message}
            </FieldError>
          </Field>
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <AuthSubmitButton
          pending={isSubmitting}
          disabled={pending}
          pendingLabel="Sending invitation…"
        >
          Send invitation
        </AuthSubmitButton>
      </CardFooter>
    </form>
  )
}
