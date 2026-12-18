import { cn } from "cn"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

export function AuthField({ id, label, error, description, ...inputProps }) {
  const describedBy = [
    description && `${id}-description`,
    error && `${id}-error`,
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />
      {description && (
        <FieldDescription id={`${id}-description`}>
          {description}
        </FieldDescription>
      )}
      <FieldError id={`${id}-error`}>{error?.message}</FieldError>
    </Field>
  )
}

export function AuthFormError({ error }) {
  if (!error) return null

  return (
    <Alert variant="destructive">
      <AlertTitle>{error.message}</AlertTitle>
    </Alert>
  )
}

export function AuthSubmitButton({
  pending,
  pendingLabel,
  children,
  disabled,
  className,
}) {
  return (
    <Button
      type="submit"
      size="lg"
      className={cn("w-full", className)}
      disabled={pending || disabled}
    >
      {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </Button>
  )
}
