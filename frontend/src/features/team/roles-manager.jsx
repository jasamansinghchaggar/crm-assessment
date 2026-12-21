import { useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { notify } from "@/components/ui/toast"
import { AuthFormError } from "@/features/auth/auth-form-fields"
import { RoleSheet } from "@/features/team/role-sheet"
import {
  deleteRole,
  loadManagedRoles,
  saveRole,
} from "@/features/team/roles-api"
import { roleLabel } from "@/features/team/team-display"
import { TeamListState } from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

export function RolesManager({
  permissions,
  user,
  onUserUpdated,
  onSessionEnded,
}) {
  const [version, setVersion] = useState(0)
  const [editor, setEditor] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const result = useTeamData(loadManagedRoles, {
    page: 1,
    version,
    onSessionEnded,
  })
  const data = result?.data
  const refresh = () => setVersion((current) => current + 1)

  async function save(id, values) {
    try {
      const { role } = await saveRole(id, values)
      if (role.id === user.role.id) {
        onUserUpdated({
          role: { id: role.id, name: role.name },
          permissions: role.permissions,
        })
      }
      notify(`${roleLabel(role)} ${id ? "updated" : "created"}.`)
      setEditor(null)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      else throw error
    }
  }

  async function confirmDelete() {
    setPending(true)
    setError(null)
    try {
      await deleteRole(deleting.id)
      notify(`${roleLabel(deleting)} deleted.`)
      setDeleting(null)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      else setError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">
          Roles &amp; permissions
        </h2>
        <CardDescription>
          Manage which actions each role can perform.
        </CardDescription>
        {data && permissions.includes("roles:create") && (
          <CardAction>
            <Button onClick={() => setEditor({})}>Create role</Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <TeamListState result={result} retry={refresh} empty="No roles found.">
          {data?.roles.length > 0 && (
            <Table aria-label="Roles and permissions">
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">
                      {roleLabel(role)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {role.description || "—"}
                    </TableCell>
                    <TableCell>{role.permissions.length}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditor({ role })}
                        >
                          {role.canEdit ? "Edit" : "View"}
                        </Button>
                        {role.canDelete && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setError(null)
                              setDeleting(role)
                            }}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TeamListState>
      </CardContent>
      {editor && data && (
        <RoleSheet
          role={editor.role}
          catalog={data.permissions}
          permissions={permissions}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !pending) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete role?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting &&
                `Delete ${roleLabel(deleting)}? Roles still assigned to users or invitations cannot be deleted.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AuthFormError error={error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={confirmDelete}>
              {pending ? "Deleting…" : "Delete role"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
