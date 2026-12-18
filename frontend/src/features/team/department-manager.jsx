import { useState } from "react"

import { Alert, AlertTitle } from "@/components/ui/alert"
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
import { AuthFormError } from "@/features/auth/auth-form-fields"
import { DepartmentForm } from "@/features/team/department-form"
import {
  createDepartment,
  deleteDepartment,
  loadDepartments,
  updateDepartment,
} from "@/features/team/team-api"
import { TeamListState } from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

export function DepartmentManager({ onSessionEnded }) {
  const [version, setVersion] = useState(0)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [notice, setNotice] = useState("")
  const result = useTeamData(loadDepartments, {
    page: 1,
    version,
    onSessionEnded,
  })
  const departments = result?.data?.departments

  function refresh() {
    setVersion((value) => value + 1)
  }

  async function handleCreate(values) {
    setNotice("")
    try {
      const { department } = await createDepartment(values)
      setNotice(`Department "${department.name}" created.`)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      throw error
    }
  }

  async function handleUpdate(values) {
    setNotice("")
    try {
      const { department } = await updateDepartment(editing.id, values)
      setNotice(`Department "${department.name}" updated.`)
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
    setNotice("")
    try {
      await deleteDepartment(deleting.id)
      setNotice(
        `Department "${deleting.name}" deleted. Members were unassigned.`
      )
      setDeleting(null)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      else setDeleteError(error)
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Departments</h2>
        <CardDescription>
          Create departments and assign team members so managers have a clear
          team scope.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {notice && (
          <Alert role="status">
            <AlertTitle>{notice}</AlertTitle>
          </Alert>
        )}
        <div className="rounded-lg border p-4">
          <h3 className="mb-3 text-sm font-medium">Add a department</h3>
          <DepartmentForm
            idPrefix="department-create"
            resetOnSuccess
            submitLabel="Create department"
            pendingLabel="Creating department…"
            onSubmit={handleCreate}
          />
        </div>
        <TeamListState
          result={result}
          empty="No departments yet."
          retry={refresh}
        >
          {departments?.length > 0 && (
            <Table aria-label="Departments">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Name</TableHead>
                  <TableHead scope="col">Description</TableHead>
                  <TableHead scope="col">Members</TableHead>
                  <TableHead scope="col">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((department) => (
                  <TableRow key={department.id}>
                    <TableCell className="font-medium">
                      {department.name}
                    </TableCell>
                    <TableCell>{department.description || "—"}</TableCell>
                    <TableCell>{department.memberCount}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(department)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setDeleteError(null)
                            setDeleting(department)
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TeamListState>
      </CardContent>

      <Sheet
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Edit department</SheetTitle>
            <SheetDescription>
              Update the department name or description.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4">
            {editing && (
              <DepartmentForm
                key={editing.id}
                idPrefix="department-edit"
                defaultValues={{
                  name: editing.name,
                  description: editing.description || "",
                }}
                submitLabel="Save changes"
                pendingLabel="Saving changes…"
                onCancel={() => setEditing(null)}
                onSubmit={handleUpdate}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !deletePending) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete department?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `Deleting "${deleting.name}" will unassign its ${deleting.memberCount} member(s). Leads will remain assigned to those users.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AuthFormError error={deleteError} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction disabled={deletePending} onClick={confirmDelete}>
              {deletePending ? "Deleting…" : "Delete department"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
