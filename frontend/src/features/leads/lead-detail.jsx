import { useMemo, useState } from "react"
import { IconArrowLeft, IconPencil } from "@tabler/icons-react"
import { Link } from "react-router"
import { z } from "zod"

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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { AuthFormError } from "@/features/auth/auth-form-fields"
import { FollowUpsPanel } from "@/features/follow-ups/follow-ups-panel"
import { LeadFormSheet } from "@/features/leads/lead-form"
import { InteractionTimeline } from "@/features/leads/interaction-timeline"
import {
  assignLead,
  changeLeadStage,
  loadAssignees,
  loadLead,
} from "@/features/leads/leads-api"
import {
  PIPELINE_STAGES,
  formatDate,
  formatDateTime,
  sourceLabel,
  stageBadge,
  stageItems,
  userLabel,
} from "@/features/leads/lead-display"
import { LeadAmount } from "@/features/leads/lead-amount"
import { useLeadData } from "@/features/leads/use-lead-data"

const NONE = "none"
const stageSchema = z.enum(PIPELINE_STAGES, "Select a valid stage.")

function Info({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm wrap-anywhere">{value || "—"}</dd>
    </div>
  )
}

function HistoryEntry({ title, detail }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
      <span className="text-sm">{title}</span>
      <span className="text-xs text-muted-foreground">{detail}</span>
    </li>
  )
}

// Keyed by the lead's stage/assignee so a successful change remounts the form
// with fresh defaults instead of syncing state through an effect.
function StageCard({ lead, onRefresh, onSessionEnded }) {
  const [selectedStage, setSelectedStage] = useState(lead.stage)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const stage = stageSchema.safeParse(selectedStage)
    if (!stage.success) {
      setError({ message: stage.error.issues[0].message })
      return
    }
    setError(null)
    setPending(true)
    try {
      await changeLeadStage(lead.id, stage.data)
      notify(`Stage changed to ${stageBadge(stage.data).label}.`)
      onRefresh()
    } catch (submitError) {
      if (submitError.status === 401) onSessionEnded()
      else setError(submitError)
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-xl leading-7">Pipeline stage</h2>
        <CardDescription>
          Move this lead through the pipeline. Every change is recorded in the
          stage history.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-3"
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="lead-stage" className="text-sm font-medium">
              Stage
            </Label>
            <Select
              items={stageItems}
              value={selectedStage}
              onValueChange={setSelectedStage}
            >
              <SelectTrigger id="lead-stage" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  {stageItems.map(({ label, value }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="submit"
            disabled={pending || !selectedStage || selectedStage === lead.stage}
          >
            {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {pending ? "Updating…" : "Update stage"}
          </Button>
        </form>
        <AuthFormError error={error} />
      </CardContent>
    </Card>
  )
}

function AssignmentCard({ lead, onRefresh, onSessionEnded }) {
  const [selectedAssignee, setSelectedAssignee] = useState(
    lead.assignedTo?.id ?? NONE
  )
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)

  const input = useMemo(() => ({}), [])
  const result = useLeadData(loadAssignees, {
    input,
    version: 0,
    onSessionEnded,
  })
  const assignees = result?.data?.assignees ?? []

  const assigneeItems = [
    { label: "Select an assignee", value: NONE },
    ...assignees.map((assignee) => ({
      label: assignee.name || assignee.email,
      value: assignee.id,
    })),
  ]

  async function handleSubmit(event) {
    event.preventDefault()
    const assigneeId = z
      .enum(
        assignees.map(({ id }) => id),
        "Select an eligible assignee."
      )
      .safeParse(selectedAssignee)
    if (!assigneeId.success) {
      setError({ message: assigneeId.error.issues[0].message })
      return
    }
    setError(null)
    setPending(true)
    try {
      const assignee = assignees.find((entry) => entry.id === assigneeId.data)
      await assignLead(lead.id, assigneeId.data)
      notify(
        `Lead assigned to ${assignee?.name || assignee?.email || "the selected rep"}.`
      )
      onRefresh()
    } catch (submitError) {
      if (submitError.status === 401) onSessionEnded()
      else setError(submitError)
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-xl leading-7">Assignment</h2>
        <CardDescription>
          Assign this lead to an active sales representative in your scope.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!result ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner aria-hidden="true" /> Loading assignees…
          </p>
        ) : result.error ? (
          <AuthFormError error={result.error} />
        ) : (
          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="lead-assignee" className="text-sm font-medium">
                Assignee
              </Label>
              <Select
                items={assigneeItems}
                value={selectedAssignee}
                onValueChange={setSelectedAssignee}
              >
                <SelectTrigger id="lead-assignee" className="w-56">
                  <SelectValue placeholder="Select an assignee" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {assigneeItems.map(({ label, value }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              disabled={
                pending ||
                selectedAssignee === NONE ||
                selectedAssignee === (lead.assignedTo?.id ?? NONE)
              }
            >
              {pending && (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              )}
              {pending ? "Assigning…" : "Assign"}
            </Button>
          </form>
        )}
        {result?.data && assignees.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No sales representatives are available in your scope.
          </p>
        )}
        <AuthFormError error={error} />
      </CardContent>
    </Card>
  )
}

export function LeadDetail({
  leadId,
  home,
  permissions,
  currentUserId,
  onSessionEnded,
}) {
  const [retry, setRetry] = useState(0)
  const [editing, setEditing] = useState(false)

  const canUpdate = permissions.includes("leads:update")
  const canAssign = permissions.includes("leads:assign")

  const input = useMemo(() => ({ id: leadId }), [leadId])
  const result = useLeadData(loadLead, {
    input,
    version: retry,
    onSessionEnded,
  })
  const lead = result?.data?.lead

  function refresh() {
    setRetry((value) => value + 1)
  }

  function handleSaved(saved) {
    notify(`${saved.contactName} updated.`)
    setEditing(false)
    refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link to={`${home}/leads`} />}
        >
          <IconArrowLeft aria-hidden="true" /> Back to leads
        </Button>
      </div>
      {!result ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner aria-hidden="true" /> Loading lead…
        </p>
      ) : result.error ? (
        <div className="flex flex-col items-start gap-2">
          <AuthFormError error={result.error} />
          <Button variant="outline" onClick={refresh}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-heading text-2xl leading-8">
                  {lead.contactName}
                </h2>
                <Badge
                  variant="outline"
                  className={stageBadge(lead.stage).className}
                >
                  {stageBadge(lead.stage).label}
                </Badge>
              </div>
              <CardDescription>
                {lead.jobTitle || lead.company
                  ? [lead.jobTitle, lead.company].filter(Boolean).join(" at ")
                  : "Company not set"}
              </CardDescription>
              {canUpdate && (
                <CardAction>
                  <Button variant="outline" onClick={() => setEditing(true)}>
                    <IconPencil aria-hidden="true" /> Edit
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Info label="Email" value={lead.email} />
                <Info label="Phone" value={lead.phone} />
                <Info label="Company" value={lead.company} />
                <Info label="Job title" value={lead.jobTitle} />
                <Info label="Source" value={sourceLabel(lead.source)} />
                <Info label="Value" value={<LeadAmount value={lead.value} />} />
                <Info label="Assignee" value={userLabel(lead.assignedTo)} />
                <Info
                  label="Created"
                  value={`${formatDate(lead.createdAt)} by ${userLabel(lead.createdBy)}`}
                />
                <Info
                  label="Last updated"
                  value={formatDateTime(lead.updatedAt)}
                />
                {lead.closedAt && (
                  <Info label="Closed" value={formatDateTime(lead.closedAt)} />
                )}
              </dl>
              {lead.notes && (
                <>
                  <Separator />
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-medium">Notes</h3>
                    <p className="text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                      {lead.notes}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {canUpdate && (
            <StageCard
              key={`${lead.id}:${lead.stage}`}
              lead={lead}
              onRefresh={refresh}
              onSessionEnded={onSessionEnded}
            />
          )}

          {canAssign && (
            <AssignmentCard
              key={`${lead.id}:${lead.assignedTo?.id ?? NONE}`}
              lead={lead}
              onRefresh={refresh}
              onSessionEnded={onSessionEnded}
            />
          )}

          {permissions.includes("followups:read") && (
            <FollowUpsPanel
              key={lead.id}
              lead={lead}
              home={home}
              permissions={permissions}
              currentUserId={currentUserId}
              onSessionEnded={onSessionEnded}
            />
          )}

          <InteractionTimeline
            key={`${lead.id}:interactions`}
            leadId={lead.id}
            permissions={permissions}
            onSessionEnded={onSessionEnded}
          />

          <Card>
            <CardHeader>
              <h2 className="font-heading text-xl leading-7">History</h2>
              <CardDescription>
                Stage and assignment changes, newest first.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <section className="flex flex-col gap-3">
                <h3 className="text-sm font-medium">Stage history</h3>
                {lead.stageHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No stage changes yet.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {lead.stageHistory.map((entry) => (
                      <HistoryEntry
                        key={entry.id}
                        title={
                          <>
                            {entry.fromStage
                              ? `${stageBadge(entry.fromStage).label} → `
                              : ""}
                            <span className="font-medium">
                              {stageBadge(entry.toStage).label}
                            </span>
                          </>
                        }
                        detail={`${userLabel(entry.changedBy)} · ${formatDateTime(entry.createdAt)}`}
                      />
                    ))}
                  </ul>
                )}
              </section>
              <Separator />
              <section className="flex flex-col gap-3">
                <h3 className="text-sm font-medium">Assignment history</h3>
                {lead.assignmentHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No assignment changes yet.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {lead.assignmentHistory.map((entry) => (
                      <HistoryEntry
                        key={entry.id}
                        title={
                          <>
                            <span className="text-muted-foreground">
                              {entry.fromUser
                                ? userLabel(entry.fromUser)
                                : "Unassigned"}
                            </span>
                            {" → "}
                            <span className="font-medium">
                              {userLabel(entry.toUser)}
                            </span>
                          </>
                        }
                        detail={`${userLabel(entry.assignedBy)} · ${formatDateTime(entry.createdAt)}`}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </CardContent>
          </Card>
        </>
      )}
      <LeadFormSheet
        open={editing && Boolean(lead)}
        lead={lead}
        canAssign={canAssign}
        onClose={() => setEditing(false)}
        onSaved={handleSaved}
        onSessionEnded={onSessionEnded}
      />
    </div>
  )
}
