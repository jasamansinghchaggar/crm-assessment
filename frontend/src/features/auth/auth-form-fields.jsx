import { IconEye, IconEyeOff } from "@tabler/icons-react"
import { cn } from "cn"
import { useState } from "react"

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

export function AuthField({
  id,
  label,
  error,
  description,
  type,
  className,
  disabled,
  ...inputProps
}) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === "password"
  const describedBy = [
    description && `${id}-description`,
    error && `${id}-error`,
  ]
    .filter(Boolean)
    .join(" ")

  const input = (
    <Input
      id={id}
      type={isPassword ? (visible ? "text" : "password") : type}
      disabled={disabled}
      aria-invalid={!!error}
      aria-describedby={describedBy || undefined}
      className={cn(isPassword && "pr-10", className)}
      {...inputProps}
    />
  )

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {isPassword ? (
        <div className="relative">
          {input}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            disabled={disabled}
            onClick={() => setVisible((value) => !value)}
            className="absolute inset-y-0 right-0 h-full w-10 rounded-l-none rounded-r-lg"
          >
            {visible ? (
              <IconEyeOff aria-hidden="true" />
            ) : (
              <IconEye aria-hidden="true" />
            )}
          </Button>
        </div>
      ) : (
        input
      )}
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
