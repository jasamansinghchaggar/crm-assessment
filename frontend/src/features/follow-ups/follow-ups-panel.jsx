import { IconCalendarDue, IconPlus } from "@tabler/icons-react"
import { useId, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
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
import { notify } from "@/components/ui/toast"
import { AuthFormError } from "@/features/auth/auth-form-fields"
import {
  completeFollowUp,
  loadFollowUps,
  rescheduleFollowUp,
  scheduleFollowUp,
} from "@/features/follow-ups/follow-up-api"
import { FollowUpForm } from "@/features/follow-ups/follow-up-form"
import { formatDateTime, userLabel } from "@/features/leads/lead-display"
import { useLeadData } from "@/features/leads/use-lead-data"
import {
  TeamListState,
  TeamPagination,
} from "@/features/team/team-list-controls"

const statuses = [
  { value: "ALL", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "UPCOMING", label: "Upcoming", variant: "secondary" },
  { value: "OVERDUE", label: "Overdue", variant: "destructive" },
  { value: "COMPLETED", label: "Completed", variant: "outline" },
]

export function FollowUpsPanel({
  home,
  permissions,
  currentUserId,
  onSessionEnded,
  lead,
}) {
  const id = useId()
  const [searchParams] = useSearchParams()
  const showAll = searchParams.get("view") === "all"
  const [status, setStatus] = useState(lead || showAll ? "ALL" : "OPEN")
  const [mine, setMine] = useState(!lead && !showAll)
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [editor, setEditor] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  const input = useMemo(
    () => ({
      leadId: lead?.id,
      page,
      mine,
      status: status === "ALL" ? undefined : status,
    }),
    [lead?.id, mine, page, status]
  )
  const result = useLeadData(loadFollowUps, { input, version, onSessionEnded })
  const rows = result?.data?.followups
  const canCreate = lead && permissions.includes("followups:create")
  const canSchedule = permissions.includes("followups:create")
  const canUpdate = permissions.includes("followups:update")
  const isFiltered = status !== "ALL" || mine
  const assignee =
    editor?.creating &&
    permissions.includes("leads:assign") &&
    lead?.assignedTo?.id !== currentUserId
      ? lead?.assignedTo
      : undefined

  function refresh() {
    setVersion((value) => value + 1)
  }

  async function mutate(operation, message) {
    setPending(true)
    setError(null)
    try {
      await operation()
      setPage(1)
      refresh()
      notify(message)
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      if (error.status === 404 || error.status === 409) refresh()
      throw error
    } finally {
      setPending(false)
    }
  }

  async function save({ dueAt, ...values }) {
    if (editor.creating) {
      await mutate(
        () => scheduleFollowUp({ ...values, leadId: lead.id, dueAt }),
        "Follow-up scheduled."
      )
    } else {
      await mutate(
        () => rescheduleFollowUp(editor.followup.id, dueAt),
        "Follow-up rescheduled."
      )
    }
    setEditor(null)
  }

  async function complete(followup) {
    try {
      await mutate(() => completeFollowUp(followup.id), "Follow-up completed.")
    } catch (error) {
      setError(error)
    }
  }

  return (
    <Card className="min-w-0">
      {lead && (
        <CardHeader>
          <CardTitle className="font-sans text-lg leading-7">Follow-ups</CardTitle>
          <CardDescription>Track follow-ups for this lead.</CardDescription>
          {canCreate && (
            <CardAction>
              <Button disabled={pending} onClick={() => setEditor({ creating: true })}>
                <IconPlus data-icon="inline-start" aria-hidden="true" />
                Schedule follow-up
              </Button>
            </CardAction>
          )}
        </CardHeader>
      )}
      <CardContent className="flex flex-col gap-4">
        <div role="group" aria-label="Follow-up filters" className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Field className="w-auto gap-2">
            <FieldLabel htmlFor={`${id}-status`}>Status</FieldLabel>
            <Select
              items={statuses}
              value={status}
              onValueChange={(value) => {
                setStatus(value)
                setPage(1)
              }}
            >
              <SelectTrigger id={`${id}-status`} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {statuses.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          {!lead && (
            <Field orientation="horizontal" className="min-h-8 w-auto items-center gap-2">
              <Checkbox
                id={`${id}-mine`}
                checked={mine}
                onCheckedChange={(checked) => {
                  setMine(checked)
                  setPage(1)
                }}
              />
              <FieldLabel htmlFor={`${id}-mine`}>Assigned to me</FieldLabel>
            </Field>
          )}
        </div>
        <AuthFormError error={error} />
        <TeamListState
          result={result}
          retry={refresh}
        >
          {rows?.length > 0 ? (
            <Table aria-label="Follow-ups">
              <TableHeader>
                <TableRow>
                  <TableHead>Follow-up</TableHead>
                  {!lead && <TableHead>Lead</TableHead>}
                  <TableHead>Responsible user</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                  {canUpdate && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((followup) => {
                  const badge = statuses.find(
                    ({ value }) => value === followup.status
                  )
                  return (
                    <TableRow key={followup.id}>
                      <TableCell className="min-w-36 wrap-anywhere whitespace-normal font-medium">
                        {followup.title}
                      </TableCell>
                      {!lead && (
                        <TableCell>
                          <Link
                            className="underline underline-offset-4"
                            to={`${home}/leads/${followup.lead.id}`}
                          >
                            {followup.lead.contactName}
                          </Link>
                        </TableCell>
                      )}
                      <TableCell>
                        {userLabel(followup.responsibleUser)}
                      </TableCell>
                      <TableCell>
                        <time dateTime={followup.dueAt}>
                          {formatDateTime(followup.dueAt)}
                        </time>
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {followup.completedAt && (
                          <time
                            className="mt-1 block text-xs text-muted-foreground"
                            dateTime={followup.completedAt}
                          >
                            {formatDateTime(followup.completedAt)}
                          </time>
                        )}
                      </TableCell>
                      {canUpdate && (
                        <TableCell>
                          {!followup.completedAt && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={pending}
                                onClick={() => setEditor({ followup })}
                              >
                                Reschedule
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={pending}
                                onClick={() => complete(followup)}
                              >
                                Mark complete
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <Empty className="border bg-muted/25 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconCalendarDue aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle className="font-sans">
                  {isFiltered ? "No matching follow-ups" : "No follow-ups yet"}
                </EmptyTitle>
                <EmptyDescription>
                  {isFiltered
                    ? "Clear the filters to see all follow-ups in this view."
                    : canSchedule
                      ? "Schedule a follow-up from a lead’s details."
                      : "No follow-ups have been scheduled in this view."}
                </EmptyDescription>
              </EmptyHeader>
              {(isFiltered || (!lead && canSchedule)) && (
                <EmptyContent>
                  {isFiltered ? (
                    <Button variant="outline" onClick={() => {
                      setStatus("ALL")
                      setMine(false)
                      setPage(1)
                    }}>
                      Clear filters
                    </Button>
                  ) : (
                    <Link to={`${home}/leads`} className={buttonVariants({ variant: "outline" })}>
                      View leads
                    </Link>
                  )}
                </EmptyContent>
              )}
            </Empty>
          )}
        </TeamListState>
        <TeamPagination
          label="Follow-up pages"
          page={page}
          setPage={setPage}
          hasMore={result?.data?.hasMore}
        />
      </CardContent>
      <Sheet
        open={!!editor}
        onOpenChange={(open) => {
          if (!open && !pending) setEditor(null)
        }}
      >
        <SheetContent className="overflow-y-auto" showCloseButton={!pending}>
          <SheetHeader>
            <SheetTitle>
              {editor?.creating ? "Schedule follow-up" : "Reschedule follow-up"}
            </SheetTitle>
            <SheetDescription>
              {editor?.followup?.title ?? lead?.contactName}
            </SheetDescription>
          </SheetHeader>
          {editor && (
            <FollowUpForm
              followup={editor.followup}
              assignee={assignee}
              pending={pending}
              onSave={save}
              onCancel={() => setEditor(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </Card>
  )
}
