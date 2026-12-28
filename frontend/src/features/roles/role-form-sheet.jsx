import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { showSubmitError } from "@/features/auth/auth-validation"

const roleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Role name is required.")
    .max(100, "Use 100 characters or fewer."),
  description: z.string().trim().max(500, "Use 500 characters or fewer."),
  permissions: z.array(z.string()),
})

function PermissionGroups({
  idPrefix,
  catalog,
  actorPermissions,
  selected,
  onToggle,
  disabled = false,
}) {
  const groups = Object.groupBy(catalog, ({ name }) => name.split(":")[0])

  return (
    <div className="flex flex-col gap-3">
      {Object.entries(groups).map(([module, items]) => (
        <FieldSet
          key={module}
          className="gap-3 rounded-lg border p-3"
          disabled={disabled}
        >
          <FieldLegend variant="label" className="px-1 capitalize">
            {module}
          </FieldLegend>
          {items.map(({ name, description }) => (
            <Field
              key={name}
              orientation="horizontal"
              className="flex-wrap justify-between"
            >
              <FieldLabel htmlFor={`${idPrefix}-${name}`}>
                {description}
              </FieldLabel>
              <Checkbox
                id={`${idPrefix}-${name}`}
                name={name}
                checked={selected.includes(name)}
                disabled={disabled || !actorPermissions.includes(name)}
                onCheckedChange={(checked) => onToggle(name, checked === true)}
              />
            </Field>
          ))}
        </FieldSet>
      ))}
    </div>
  )
}

export function RoleForm({
  idPrefix = "role",
  role = null,
  catalog = [],
  actorPermissions = [],
  readOnly = false,
  submitLabel = "Save role",
  pendingLabel = "Saving role…",
  onSubmit,
  onCancel,
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? "",
      permissions: role?.permissions ?? [],
    },
  })

  const selected = useWatch({ control, name: "permissions" }) ?? []

  function togglePermission(name, checked) {
    const next = checked
      ? [...new Set([...selected, name])]
      : selected.filter((value) => value !== name)
    setValue("permissions", next, { shouldDirty: true, shouldValidate: true })
  }

  function setAll(checked) {
    setValue(
      "permissions",
      checked
        ? catalog
            .filter(({ name }) => actorPermissions.includes(name))
            .map(({ name }) => name)
        : [],
      { shouldDirty: true, shouldValidate: true }
    )
  }

  async function submit(values) {
    try {
      await onSubmit({
        name: values.name,
        description: values.description || null,
        permissions: values.permissions,
      })
      if (!role) reset()
    } catch (error) {
      showSubmitError(error, {
        fields: ["name", "description"],
        setError,
        setFocus,
      })
    }
  }

  const restricted = catalog.some(
    ({ name }) => !actorPermissions.includes(name)
  )

  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex shrink-0 flex-col gap-4">
        <AuthFormError error={errors.root} />
        <AuthField
          {...register("name")}
          id={`${idPrefix}-name`}
          label="Role name"
          placeholder="e.g. Sales support"
          error={errors.name}
          disabled={readOnly || isSubmitting}
          required
        />
        <AuthField
          {...register("description")}
          id={`${idPrefix}-description`}
          label="Description"
          placeholder="Optional description"
          error={errors.description}
          disabled={readOnly || isSubmitting}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Permissions</p>
          {!readOnly && (
            <div className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmitting}
                onClick={() => setAll(true)}
              >
                Select all
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmitting || selected.length === 0}
                onClick={() => setAll(false)}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
        {restricted && (
          <p className="text-xs text-muted-foreground">
            Permissions your account does not hold stay disabled. You cannot
            grant access beyond your own.
          </p>
        )}
      </div>

      <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1">
        <PermissionGroups
          idPrefix={idPrefix}
          catalog={catalog}
          actorPermissions={actorPermissions}
          selected={selected}
          onToggle={togglePermission}
          disabled={readOnly || isSubmitting}
        />
      </div>

      <div className="flex shrink-0 flex-wrap justify-end gap-2 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {readOnly ? "Close" : "Cancel"}
        </Button>
        {!readOnly && (
          <AuthSubmitButton
            className="w-auto"
            pending={isSubmitting}
            pendingLabel={pendingLabel}
            disabled={!isDirty && Boolean(role)}
          >
            {submitLabel}
          </AuthSubmitButton>
        )}
      </div>
    </form>
  )
}
