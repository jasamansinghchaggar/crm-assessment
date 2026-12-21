import { useState } from "react"

import { notify } from "@/components/ui/toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { loadTeam } from "@/features/team/team-api"
import { roleLabel, teamStatus } from "@/features/team/team-display"
import {
  TeamListState,
  TeamPagination,
} from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"
import { UserEditSheet } from "@/features/team/user-edit-sheet"
import { UserPermissionsSheet } from "@/features/team/user-permissions-sheet"

export function TeamDirectory({
  permissions = [],
  currentUserId,
  onSessionEnded,
}) {
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [editing, setEditing] = useState(null)
  const [editingPermissions, setEditingPermissions] = useState(null)
  const canEdit = permissions.includes("users:update")
  const result = useTeamData(loadTeam, { page, version: retry, onSessionEnded })
  const users = result?.data?.users
  const hasMore = result?.data?.hasMore

  function refresh() {
    setRetry((value) => value + 1)
  }

  function handleSaved(updated) {
    notify(`${updated.name || updated.email} updated.`)
    setEditing(null)
    refresh()
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Team directory</h2>
        <CardDescription>
          View CRM members, roles, departments, and account status.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <TeamListState
          result={result}
          empty="No team members found."
          retry={refresh}
        >
          {users?.length > 0 && (
            <Table aria-label="Team directory">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Name</TableHead>
                  <TableHead scope="col">Email</TableHead>
                  <TableHead scope="col">Role</TableHead>
                  <TableHead scope="col">Department</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  {canEdit && <TableHead scope="col">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const { label, variant } = teamStatus(user.status)
                  return (
                    <TableRow key={user.id}>
                      <TableCell>{user.name || "—"}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{roleLabel(user.role)}</TableCell>
                      <TableCell>{user.department?.name || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={variant}>{label}</Badge>
                      </TableCell>
                      {canEdit && (
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Edit ${user.email}`}
                              onClick={() => {
                                setEditing(user)
                              }}
                            >
                              Edit
                            </Button>
                            {user.id !== currentUserId &&
                              user.role.name !== "ADMIN" &&
                              user.status !== "PENDING" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  aria-label={`Permissions for ${user.email}`}
                                  onClick={() => setEditingPermissions(user)}
                                >
                                  Permissions
                                </Button>
                              )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </TeamListState>
      </CardContent>
      {(page > 1 || hasMore) && (
        <CardFooter>
          <TeamPagination
            label="Team directory pages"
            page={page}
            setPage={setPage}
            hasMore={hasMore}
          />
        </CardFooter>
      )}
      {canEdit && (
        <UserEditSheet
          user={editing}
          currentUserId={currentUserId}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onSessionEnded={onSessionEnded}
        />
      )}
      {editingPermissions && (
        <UserPermissionsSheet
          user={editingPermissions}
          permissions={permissions}
          onClose={() => setEditingPermissions(null)}
          onSessionEnded={onSessionEnded}
        />
      )}
    </Card>
  )
}
