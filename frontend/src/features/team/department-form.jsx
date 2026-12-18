import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { showSubmitError } from "@/features/auth/auth-validation"

const departmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Department name is required.")
    .max(100, "Use 100 characters or fewer."),
  description: z.string().trim().max(500, "Use 500 characters or fewer."),
})

export function DepartmentForm({
  defaultValues = { name: "", description: "" },
  submitLabel = "Save department",
  pendingLabel = "Saving department…",
  onSubmit,
  onCancel,
  resetOnSuccess = false,
  idPrefix = "department",
}) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues,
  })

  async function submit(values) {
    try {
      await onSubmit({
        name: values.name,
        description: values.description || null,
      })
      if (resetOnSuccess) reset()
    } catch (error) {
      showSubmitError(error, {
        fields: ["name", "description"],
        setError,
        setFocus,
      })
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)}>
      <FieldGroup className="gap-4">
        <AuthFormError error={errors.root} />
        <AuthField
          {...register("name")}
          id={`${idPrefix}-name`}
          label="Department name"
          placeholder="e.g. Field sales"
          error={errors.name}
          required
        />
        <AuthField
          {...register("description")}
          id={`${idPrefix}-description`}
          label="Description"
          placeholder="Optional description"
          error={errors.description}
        />
        <div className="flex flex-wrap justify-end gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          )}
          <AuthSubmitButton
            className="w-auto"
            pending={isSubmitting}
            pendingLabel={pendingLabel}
          >
            {submitLabel}
          </AuthSubmitButton>
        </div>
      </FieldGroup>
    </form>
  )
}
