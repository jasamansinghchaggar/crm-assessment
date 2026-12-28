import { useCallback, useState } from "react"
import { IconKey } from "@tabler/icons-react"

import { notify } from "@/components/ui/toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { RoleDeleteDialog } from "@/features/roles/role-delete-dialog"
import { RoleForm } from "@/features/roles/role-form-sheet"
import {
  roleScope,
  roleType,
  summarizePermissions,
} from "@/features/roles/role-display"
import {
  createRole,
  deleteRole,
  loadPermissionCatalog,
  loadRoleDirectory,
  updateRole,
} from "@/features/team/team-api"
import {
  TeamListState,
  TeamPagination,
} from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

function RoleSheet({ open, title, description, onClose, children }) {
  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
    >
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-4">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function RoleActions({ role, canUpdate, canDelete, onView, onEdit, onDelete }) {
  if (role.isSystem) {
    return (
      <Button size="sm" variant="outline" onClick={() => onView(role)}>
        View
      </Button>
    )
  }

  if (!canUpdate && !canDelete) {
    return <span className="text-sm text-muted-foreground">Read-only</span>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canUpdate && (
        <Button size="sm" variant="outline" onClick={() => onEdit(role)}>
          Edit
        </Button>
      )}
      {canDelete && (
        <Button size="sm" variant="destructive" onClick={() => onDelete(role)}>
          Delete
        </Button>
      )}
    </div>
  )
}

function RolePermissions({ permissions }) {
  const { shown, hidden } = summarizePermissions(permissions)

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm">
        {permissions.length}{" "}
        {permissions.length === 1 ? "permission" : "permissions"}
      </span>
      {shown.length > 0 && (
        <span className="text-xs text-muted-foreground">
          {shown.join(", ")}
          {hidden > 0 ? ` +${hidden} more` : ""}
        </span>
      )}
    </div>
  )
}

export function RolesManager({
  permissions = [],
  home = "/dashboard",
  onSessionEnded,
}) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [catalogVersion, setCatalogVersion] = useState(0)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const canCreate = permissions.includes("roles:create")
  const canUpdate = permissions.includes("roles:update")
  const canDelete = permissions.includes("roles:delete")

  const result = useTeamData(loadRoleDirectory, {
    page,
    version,
    onSessionEnded,
  })
  const loadCatalog = useCallback((signal) => loadPermissionCatalog(signal), [])
  const catalogResult = useTeamData(loadCatalog, {
    page: 1,
    version: catalogVersion,
    onSessionEnded,
  })

  const roles = result?.data?.roles
  const hasMore = result?.data?.hasMore
  const catalog = catalogResult?.data?.permissions ?? []
  const actorPermissions = permissions

  function refresh() {
    setVersion((value) => value + 1)
  }

  function retryCatalog() {
    setCatalogVersion((value) => value + 1)
  }

  async function handleCreate(values) {
    try {
      const { role } = await createRole(values)
      notify(`Role "${role.name}" created.`)
      setCreating(false)
      setPage(1)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      throw error
    }
  }

  async function handleUpdate(values) {
    try {
      const { role } = await updateRole(editing.id, values)
      notify(`Role "${role.name}" updated.`)
      setEditing(null)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      throw error
    }
  }

  async function confirmDelete() {
    setDeletePending(true)
    setDeleteError(null)
    try {
      await deleteRole(deleting.id)
      notify(`Role "${deleting.name}" deleted.`)
      setDeleting(null)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      else setDeleteError(error)
    } finally {
      setDeletePending(false)
    }
  }

  function openDelete(role) {
    setDeleteError(null)
    setDeleting(role)
  }

  function formResult() {
    return catalogResult?.data ? (
      <RoleForm
        idPrefix={creating ? "role-create" : "role-edit"}
        role={editing}
        catalog={catalog}
        actorPermissions={actorPermissions}
        submitLabel={creating ? "Create role" : "Save changes"}
        pendingLabel={creating ? "Creating role…" : "Saving changes…"}
        onCancel={() => (creating ? setCreating(false) : setEditing(null))}
        onSubmit={creating ? handleCreate : handleUpdate}
      />
    ) : (
      <TeamListState
        result={catalogResult}
        empty="No permissions available."
        retry={retryCatalog}
      />
    )
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Roles</h2>
        <CardDescription>
          Create custom roles and control the permissions each role grants.
          Built-in roles cannot be changed.
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button onClick={() => setCreating(true)}>
              <IconKey aria-hidden="true" data-icon="inline-start" />
              Create role
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <TeamListState result={result} empty="No roles found." retry={refresh}>
          {roles?.length > 0 && (
            <>
              <Table aria-label="Roles">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Role</TableHead>
                    <TableHead scope="col">Permissions</TableHead>
                    <TableHead scope="col">Type</TableHead>
                    <TableHead scope="col">Users</TableHead>
                    <TableHead scope="col">Invitations</TableHead>
                    <TableHead scope="col">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roles.map((role) => {
                    const type = roleType(role)
                    return (
                      <TableRow key={role.id}>
                        <TableCell className="font-medium">
                          <div className="flex flex-col gap-0.5">
                            <span>{role.name}</span>
                            {role.description && (
                              <span className="text-xs font-normal text-muted-foreground">
                                {role.description}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <RolePermissions permissions={role.permissions} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={type.variant}>{type.label}</Badge>
                            <Badge variant="outline">{roleScope(role)}</Badge>
                          </div>
                        </TableCell>
                        <TableCell>{role.userCount}</TableCell>
                        <TableCell>{role.pendingInvitationCount}</TableCell>
                        <TableCell>
                          <RoleActions
                            role={role}
                            canUpdate={canUpdate}
                            canDelete={canDelete}
                            onView={setViewing}
                            onEdit={setEditing}
                            onDelete={openDelete}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              <TeamPagination
                label="Roles"
                page={page}
                setPage={setPage}
                hasMore={hasMore}
              />
            </>
          )}
        </TeamListState>
      </CardContent>

      <RoleSheet
        open={creating}
        title="Create role"
        description="Name the role and choose the permissions it grants."
        onClose={() => setCreating(false)}
      >
        {creating && formResult()}
      </RoleSheet>

      <RoleSheet
        open={Boolean(editing)}
        title="Edit role"
        description="Update the role name, description or permissions."
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div key={editing.id} className="flex min-h-0 flex-1 flex-col">
            {formResult()}
          </div>
        )}
      </RoleSheet>

      <RoleSheet
        open={Boolean(viewing)}
        title="Role details"
        description="Built-in roles are read-only."
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div key={viewing.id} className="flex min-h-0 flex-1 flex-col">
            {catalogResult?.data ? (
              <RoleForm
                idPrefix="role-view"
                role={viewing}
                catalog={catalog}
                actorPermissions={actorPermissions}
                readOnly
                onCancel={() => setViewing(null)}
                onSubmit={async () => {}}
              />
            ) : (
              <TeamListState
                result={catalogResult}
                empty="No permissions available."
                retry={retryCatalog}
              />
            )}
          </div>
        )}
      </RoleSheet>

      <RoleDeleteDialog
        role={deleting}
        permissions={permissions}
        home={home}
        pending={deletePending}
        error={deleteError}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </Card>
  )
}
