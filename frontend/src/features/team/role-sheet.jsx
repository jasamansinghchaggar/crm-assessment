import { useId, useState } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import {
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"

export function RoleSheet({ role, catalog, permissions, onSave, onClose }) {
  const id = useId()
  const [name, setName] = useState(role?.name ?? "")
  const [description, setDescription] = useState(role?.description ?? "")
  const [selected, setSelected] = useState(role?.permissions ?? [])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const readOnly = Boolean(role && !role.canEdit)
  const groups = Object.groupBy(
    catalog,
    (permission) => permission.name.split(":")[0]
  )

  async function submit(event) {
    event.preventDefault()
    if (readOnly || pending) return
    setPending(true)
    setError(null)
    try {
      await onSave(role?.id, {
        name: name.trim(),
        description: description.trim() || null,
        permissions: selected,
      })
    } catch (error) {
      setError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    >
      <SheetContent side="right" className="gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {role ? (readOnly ? "View role" : "Edit role") : "Create role"}
          </SheetTitle>
          <SheetDescription>
            Review or configure the individual actions this role can perform.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="overflow-y-auto px-4 py-4">
            <FieldGroup className="gap-4">
              <AuthFormError error={error} />
              <Field>
                <FieldLabel htmlFor={`${id}-name`}>Role name</FieldLabel>
                <Input
                  id={`${id}-name`}
                  value={name}
                  required
                  maxLength={60}
                  pattern="[A-Z][A-Z0-9_]*"
                  title="Use uppercase letters, numbers, and underscores"
                  disabled={readOnly || pending || role?.builtIn}
                  onChange={(event) =>
                    setName(event.target.value.toUpperCase())
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-description`}>
                  Description
                </FieldLabel>
                <Textarea
                  id={`${id}-description`}
                  value={description}
                  maxLength={250}
                  disabled={readOnly || pending}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
              {Object.entries(groups).map(([module, items]) => (
                <fieldset
                  key={module}
                  className="flex flex-col gap-2 rounded-lg border p-3"
                >
                  <legend className="px-1 text-sm font-medium capitalize">
                    {module}
                  </legend>
                  {items.map(({ name, description }) => (
                    <Field key={name} orientation="horizontal">
                      <Checkbox
                        id={`${id}-${name}`}
                        checked={selected.includes(name)}
                        disabled={
                          readOnly || pending || !permissions.includes(name)
                        }
                        onCheckedChange={(checked) =>
                          setSelected((current) =>
                            checked
                              ? [...current, name]
                              : current.filter((item) => item !== name)
                          )
                        }
                      />
                      <FieldLabel htmlFor={`${id}-${name}`}>
                        {description}
                      </FieldLabel>
                    </Field>
                  ))}
                </fieldset>
              ))}
            </FieldGroup>
          </div>
          <SheetFooter>
            {!readOnly && (
              <AuthSubmitButton pending={pending} pendingLabel="Saving…">
                {role ? "Save changes" : "Create role"}
              </AuthSubmitButton>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onClose}
            >
              {readOnly ? "Close" : "Cancel"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
