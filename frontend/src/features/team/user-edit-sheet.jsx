import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { showSubmitError } from "@/features/auth/auth-validation"
import { loadUserEditOptions, updateUser } from "@/features/team/team-api"
import { roleLabel } from "@/features/team/team-display"
import { TeamListState } from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

const NONE = "none"

function SelectField({ id, label, error, items, disabled, ...props }) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Controller
        {...props}
        render={({ field }) => (
          <Select
            name={field.name}
            items={items}
            value={field.value}
            onValueChange={(value) => field.onChange(value)}
            disabled={disabled}
          >
            <SelectTrigger
              id={id}
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
            >
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {items.map(({ label: itemLabel, value }) => (
                  <SelectItem key={value} value={value}>
                    {itemLabel}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      />
      <FieldError id={`${id}-error`}>{error?.message}</FieldError>
    </Field>
  )
}

function UserEditForm({
  user,
  options,
  isSelf,
  onSaved,
  onCancel,
  onSessionEnded,
}) {
  const roleItems = options.roles.map((role) => ({
    label: roleLabel(role),
    value: role.id,
  }))
  const departmentItems = [
    { label: "No department", value: NONE },
    ...options.departments.map((department) => ({
      label: department.name,
      value: department.id,
    })),
  ]
  const statusItems = [
    { label: "Active", value: "ACTIVE" },
    { label: "Inactive", value: "INACTIVE" },
    { label: "Suspended", value: "SUSPENDED" },
  ]
  const schema = z.object({
    name: z.string().trim().max(100, "Use 100 characters or fewer."),
    departmentId: z.enum(
      [
        ...new Set([
          user.department?.id ?? NONE,
          ...departmentItems.map(({ value }) => value),
        ]),
      ],
      "Select an available department."
    ),
    roleId: z.enum(
      [...new Set([user.role.id, ...roleItems.map(({ value }) => value)])],
      "Select an available role."
    ),
    status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
  })
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name ?? "",
      departmentId: user.department?.id ?? NONE,
      roleId: user.role.id,
      status: user.status,
    },
  })

  async function submit(values) {
    const departmentId =
      values.departmentId === NONE ? null : values.departmentId
    const currentDepartmentId = user.department?.id ?? null
    const payload = {}

    if (values.name !== (user.name ?? "")) payload.name = values.name || null
    if (departmentId !== currentDepartmentId)
      payload.departmentId = departmentId
    if (!isSelf && values.roleId !== user.role.id)
      payload.roleId = values.roleId
    if (!isSelf && values.status !== user.status) payload.status = values.status

    if (Object.keys(payload).length === 0) {
      setError("root", { message: "Make at least one change before saving." })
      return
    }

    try {
      const { user: updated } = await updateUser(user.id, payload)
      onSaved(updated)
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      showSubmitError(error, {
        fields: ["name", "departmentId", "roleId", "status"],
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
      <div className="px-4">
        <FieldGroup className="gap-4">
          <AuthFormError error={errors.root} />
          <AuthField
            {...register("name")}
            id="user-edit-name"
            label="Full name"
            autoComplete="off"
            error={errors.name}
          />
          <Field data-invalid={!!errors.departmentId}>
            <FieldLabel htmlFor="user-edit-department">Department</FieldLabel>
            <Controller
              name="departmentId"
              control={control}
              render={({ field }) => (
                <Select
                  name={field.name}
                  items={departmentItems}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value)}
                >
                  <SelectTrigger
                    id="user-edit-department"
                    ref={field.ref}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.departmentId}
                    aria-describedby={
                      errors.departmentId
                        ? "user-edit-department-error"
                        : undefined
                    }
                  >
                    <SelectValue placeholder="Select a department" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {departmentItems.map(({ label, value }) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError id="user-edit-department-error">
              {errors.departmentId?.message}
            </FieldError>
          </Field>
          <SelectField
            id="user-edit-role"
            label="Role"
            name="roleId"
            control={control}
            error={errors.roleId}
            items={roleItems}
            disabled={isSelf}
          />
          {!isSelf && (
            <p className="text-sm text-muted-foreground">
              Changing this member’s role resets their individual permission
              overrides.
            </p>
          )}
          <SelectField
            id="user-edit-status"
            label="Status"
            name="status"
            control={control}
            error={errors.status}
            items={statusItems}
            disabled={isSelf}
          />
          {isSelf && (
            <p className="text-sm text-muted-foreground">
              You cannot change your own role or deactivate your own account.
            </p>
          )}
        </FieldGroup>
      </div>
      <SheetFooter>
        <AuthSubmitButton pending={isSubmitting} pendingLabel="Saving changes…">
          Save changes
        </AuthSubmitButton>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
      </SheetFooter>
    </form>
  )
}

function UserEditSheetContent({
  user,
  isSelf,
  onClose,
  onSaved,
  onSessionEnded,
}) {
  const [version, setVersion] = useState(0)
  const result = useTeamData(loadUserEditOptions, {
    page: 1,
    version,
    onSessionEnded,
  })
  const options = result?.data

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent side="right" className="gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Edit team member</SheetTitle>
          <SheetDescription>
            Update {user.email}. Changes take effect immediately.
          </SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-4 py-4">
          {options?.roles && options?.departments ? (
            <UserEditForm
              key={user.id}
              user={user}
              options={options}
              isSelf={isSelf}
              onSaved={onSaved}
              onCancel={onClose}
              onSessionEnded={onSessionEnded}
            />
          ) : (
            <TeamListState
              result={result}
              empty="No options found."
              retry={() => setVersion((value) => value + 1)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function UserEditSheet({
  user,
  currentUserId,
  onClose,
  onSaved,
  onSessionEnded,
}) {
  if (!user) return null
  return (
    <UserEditSheetContent
      user={user}
      isSelf={user.id === currentUserId}
      onClose={onClose}
      onSaved={onSaved}
      onSessionEnded={onSessionEnded}
    />
  )
}
