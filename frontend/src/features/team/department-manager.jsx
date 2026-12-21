import { useState } from "react"
import { IconLayoutGrid, IconList, IconPlus } from "@tabler/icons-react"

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

function DepartmentActions({ department, onEdit, onDelete }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => onEdit(department)}>
        Edit
      </Button>
      <Button size="sm" variant="destructive" onClick={() => onDelete(department)}>
        Delete
      </Button>
    </div>
  )
}

export function DepartmentManager({ onSessionEnded }) {
  const [version, setVersion] = useState(0)
  const [view, setView] = useState("table")
  const [creating, setCreating] = useState(false)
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
      setCreating(false)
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

  function openDelete(department) {
    setDeleteError(null)
    setDeleting(department)
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Departments</h2>
        <CardDescription>
          Create departments and assign team members so managers have a clear
          team scope.
        </CardDescription>
        <CardAction>
          <Button
            onClick={() => {
              setNotice("")
              setCreating(true)
            }}
          >
            <IconPlus aria-hidden="true" data-icon="inline-start" />
            Create department
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {notice && (
          <Alert role="status">
            <AlertTitle>{notice}</AlertTitle>
          </Alert>
        )}
        <div className="flex items-center justify-end gap-1">
          <Button
            variant={view === "table" ? "secondary" : "ghost"}
            size="icon-sm"
            aria-label="Table view"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            <IconList aria-hidden="true" />
          </Button>
          <Button
            variant={view === "grid" ? "secondary" : "ghost"}
            size="icon-sm"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            <IconLayoutGrid aria-hidden="true" />
          </Button>
        </div>
        <TeamListState
          result={result}
          empty="No departments yet."
          retry={refresh}
        >
          {departments?.length > 0 && view === "table" && (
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
                      <DepartmentActions
                        department={department}
                        onEdit={setEditing}
                        onDelete={openDelete}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {departments?.length > 0 && view === "grid" && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {departments.map((department) => (
                <div
                  key={department.id}
                  className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-medium">{department.name}</h3>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {department.description || "No description"}
                      </p>
                    </div>
                    <p className="bg-muted shrink-0 rounded-md px-2 py-1 text-xs font-medium">
                      {department.memberCount}{" "}
                      {department.memberCount === 1 ? "member" : "members"}
                    </p>
                  </div>
                  <DepartmentActions
                    department={department}
                    onEdit={setEditing}
                    onDelete={openDelete}
                  />
                </div>
              ))}
            </div>
          )}
        </TeamListState>
      </CardContent>

      <Sheet
        open={creating}
        onOpenChange={(open) => {
          if (!open) setCreating(false)
        }}
      >
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Create department</SheetTitle>
            <SheetDescription>
              Add a department to organize team members.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4">
            <DepartmentForm
              idPrefix="department-create"
              resetOnSuccess
              submitLabel="Create department"
              pendingLabel="Creating department…"
              onCancel={() => setCreating(false)}
              onSubmit={handleCreate}
            />
          </div>
        </SheetContent>
      </Sheet>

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
