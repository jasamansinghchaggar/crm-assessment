import { useCallback, useId, useState } from "react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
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
import { notify } from "@/components/ui/toast"
import {
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import {
  loadUserPermissions,
  saveUserPermissions,
} from "@/features/team/team-api"
import { TeamListState } from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

function PermissionsForm({
  user,
  data,
  actorPermissions,
  pending,
  setPending,
  onClose,
  onSessionEnded,
}) {
  const id = useId()
  const [overrides, setOverrides] = useState(() =>
    Object.fromEntries(
      data.overrides.map(({ permission, allowed }) => [permission, allowed])
    )
  )
  const [error, setError] = useState(null)
  const groups = Object.groupBy(data.catalog, ({ name }) => name.split(":")[0])
  const dirty = data.catalog.some(
    ({ name }) =>
      overrides[name] !==
      data.overrides.find(({ permission }) => permission === name)?.allowed
  )

  async function submit(event) {
    event.preventDefault()
    if (!dirty || pending) return
    setPending(true)
    setError(null)
    try {
      const changes = Object.entries(overrides)
        .filter(([, allowed]) => allowed !== undefined)
        .map(([permission, allowed]) => ({ permission, allowed }))
      const permissions = data.catalog.map(({ name }) => name)
      const result = z
        .array(
          z.strictObject({
            permission: z.enum(permissions),
            allowed: z.boolean(),
          })
        )
        .max(permissions.length)
        .refine(
          (items) =>
            new Set(items.map(({ permission }) => permission)).size ===
            items.length,
          "Specify each permission only once."
        )
        .refine(
          (items) =>
            items.every(
              ({ permission, allowed }) =>
                !allowed || actorPermissions.includes(permission)
            ),
          "You cannot grant permissions beyond your own."
        )
        .safeParse(changes)
      if (!result.success) {
        setError({ message: result.error.issues[0].message })
        return
      }
      await saveUserPermissions(user.id, result.data)
      notify(`Permissions updated for ${user.name || user.email}.`)
      onClose()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      else setError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-4 overflow-y-auto px-4 py-4">
        <AuthFormError error={error} />
        {Object.entries(groups).map(([module, items]) => (
          <FieldSet
            key={module}
            className="gap-3 rounded-lg border p-3"
            disabled={pending}
          >
            <FieldLegend variant="label" className="px-1 capitalize">
              {module}
            </FieldLegend>
            {items.map(({ name, description }) => {
              const inherited = data.inheritedPermissions.includes(name)
              const allowed = overrides[name]
              return (
                <Field
                  key={name}
                  orientation="horizontal"
                  className="flex-wrap justify-between"
                >
                  <FieldLabel htmlFor={`${id}-${name}`}>
                    {description}
                  </FieldLabel>
                  <Select
                    value={allowed === undefined ? "inherit" : String(allowed)}
                    onValueChange={(value) => {
                      setOverrides((current) => ({
                        ...current,
                        [name]:
                          value === "inherit" ? undefined : value === "true",
                      }))
                    }}
                  >
                    <SelectTrigger id={`${id}-${name}`} className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        <SelectItem value="inherit">
                          Inherit ({inherited ? "allowed" : "denied"})
                        </SelectItem>
                        <SelectItem
                          value="true"
                          disabled={!actorPermissions.includes(name)}
                        >
                          Allow
                        </SelectItem>
                        <SelectItem value="false">Deny</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )
            })}
          </FieldSet>
        ))}
      </div>
      <SheetFooter>
        <AuthSubmitButton
          pending={pending}
          pendingLabel="Saving…"
          disabled={!dirty}
        >
          Save permissions
        </AuthSubmitButton>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onClose}
        >
          Cancel
        </Button>
      </SheetFooter>
    </form>
  )
}

export function UserPermissionsSheet({
  user,
  permissions,
  onClose,
  onSessionEnded,
}) {
  const [version, setVersion] = useState(0)
  const [pending, setPending] = useState(false)
  const load = useCallback(
    (signal) => loadUserPermissions(user.id, signal),
    [user.id]
  )
  const result = useTeamData(load, { version, onSessionEnded })

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    >
      <SheetContent side="right" className="gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Individual permissions</SheetTitle>
          <SheetDescription>
            Customize access for {user.name || user.email}. Inherited actions
            follow this person’s role.
          </SheetDescription>
        </SheetHeader>
        {result?.data ? (
          <PermissionsForm
            user={user}
            data={result.data}
            actorPermissions={permissions}
            pending={pending}
            setPending={setPending}
            onClose={onClose}
            onSessionEnded={onSessionEnded}
          />
        ) : (
          <div className="px-4 py-4">
            <TeamListState
              result={result}
              retry={() => setVersion((value) => value + 1)}
              empty="No permissions found."
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
