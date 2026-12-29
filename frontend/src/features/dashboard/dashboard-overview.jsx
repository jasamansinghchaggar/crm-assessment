import {
  IconAlertCircle,
  IconBuilding,
  IconCalculator,
  IconCalendarDue,
  IconChartBar,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconListCheck,
  IconMail,
  IconSitemap,
  IconTrophy,
} from "@tabler/icons-react"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  CardAction,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  loadDashboardFollowUps,
  loadDashboardSummary,
} from "@/features/dashboard/dashboard-api"
import { MonthPicker } from "@/features/dashboard/month-picker"
import { LeadAmount } from "@/features/leads/lead-amount"
import { formatDateTime } from "@/features/leads/lead-display"
import { TeamListState } from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

const STATUS_LABELS = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  PROPOSAL: "Proposal",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
}

function Metric({ label, value }) {
  return (
    <div>
      <p className="text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

function SummaryCard({
  link,
  icon: CardIcon,
  title,
  description,
  action,
  metric,
  cardAction,
  compact = false,
  children,
}) {
  const Icon = CardIcon ?? link?.icon

  return (
    <Card className={compact ? "min-w-0" : "col-span-full min-w-0 justify-between"}>
      <CardHeader>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          {Icon && (
            <Icon
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground"
            />
          )}
          {title}
        </h2>
        <CardDescription>{description}</CardDescription>
        {cardAction ? (
          <CardAction className="col-span-full col-start-1 row-span-1 row-start-3 justify-self-stretch xl:col-span-1 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:justify-self-end">
            {cardAction}
          </CardAction>
        ) : (
          link && (
            <CardAction>
              <Link
                to={link.path}
                className={buttonVariants({ variant: "outline" })}
              >
                {action}
              </Link>
            </CardAction>
          )
        )}
      </CardHeader>
      <CardContent
        className={
          compact
            ? "flex flex-col gap-4 border-t pt-4"
            : "flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:gap-8"
        }
      >
        {metric && <div className={compact ? undefined : "shrink-0 sm:w-32"}>{metric}</div>}
        {children}
      </CardContent>
    </Card>
  )
}

function SummaryDetail({ icon: Icon, title, value, children }) {
  return (
    <div className="flex min-w-0 flex-1 items-start gap-3 rounded-lg bg-muted/50 p-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <div>
        {value == null ? (
          <p className="font-medium">{title}</p>
        ) : (
          <p className="text-3xl font-semibold tabular-nums">{value}</p>
        )}
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

function CountBar({ value, total }) {
  return (
    <div
      aria-hidden="true"
      className="h-2 overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full rounded-full bg-chart-3"
        style={{ width: total > 0 ? `${(value / total) * 100}%` : "0%" }}
      />
    </div>
  )
}

function ConversionCard({
  conversion,
  from,
  to,
  refreshing,
  onFromChange,
  onToChange,
}) {
  const { won, lost, closed, rate } = conversion
  const hasClosedLeads = closed > 0
  const isSingleMonth = from === to

  return (
    <SummaryCard
      icon={IconChartBar}
      title="Conversion"
      description="Closed-lead conversion for the reporting period you choose."
      cardAction={
        <div className="flex flex-col gap-1.5 xl:items-end">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field orientation="vertical" className="w-full sm:w-48">
              <FieldLabel htmlFor="conversion-from" className="text-xs">
                From (IST)
              </FieldLabel>
              <MonthPicker
                id="conversion-from"
                value={from}
                onChange={onFromChange}
              />
            </Field>
            <Field orientation="vertical" className="w-full sm:w-48">
              <FieldLabel htmlFor="conversion-to" className="text-xs">
                To (IST)
              </FieldLabel>
              <MonthPicker
                id="conversion-to"
                value={to}
                onChange={onToChange}
              />
            </Field>
          </div>
          {refreshing && (
            <span
              role="status"
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Spinner className="size-3.5" aria-hidden="true" />
              Updating…
            </span>
          )}
        </div>
      }
      metric={
        <Metric
          label="Conversion rate"
          value={rate === null ? "—" : `${Math.round(rate * 100)}%`}
        />
      }
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="w-fit">
            {conversion.label}
          </Badge>
          {isSingleMonth && (
            <span className="text-xs text-muted-foreground">Single month</span>
          )}
        </div>
        {hasClosedLeads ? (
          <ul
            aria-label="Conversion counts"
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <SummaryDetail icon={IconTrophy} title={`${won} won`}>
              Leads closed as won in this period.
            </SummaryDetail>
            <SummaryDetail icon={IconCircleX} title={`${lost} lost`}>
              Leads closed as lost in this period.
            </SummaryDetail>
            <SummaryDetail icon={IconCalculator} title="Won ÷ closed">
              {won} won ÷ {closed} closed leads in scope.
            </SummaryDetail>
          </ul>
        ) : (
          <Empty className="min-h-24 flex-1 border-0 p-0 sm:text-left">
            <EmptyHeader className="max-w-none items-start text-left">
              <EmptyTitle>No leads closed in this period</EmptyTitle>
              <EmptyDescription>
                Conversion shows — until a visible lead reaches Won or Lost with
                a closing date in {conversion.label}.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </SummaryCard>
  )
}

function FollowUpSnapshotCard({ link, onSessionEnded }) {
  const [version, setVersion] = useState(0)
  const result = useTeamData(loadDashboardFollowUps, {
    version,
    onSessionEnded,
  })
  if (result?.error?.status === 403) return null

  const snapshot = result?.data

  return (
    <SummaryCard
      link={{ ...link, path: `${link.path}?view=all` }}
      title="Follow-up snapshot"
      description="All follow-ups on leads you can access."
      action="View follow-ups"
    >
      <TeamListState
        result={result}
        retry={() => setVersion((value) => value + 1)}
      >
        {snapshot && (
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
              <SummaryDetail icon={IconCalendarDue} value={snapshot.total}>
                Total follow-ups
              </SummaryDetail>
              <SummaryDetail icon={IconClock} value={snapshot.upcoming}>
                Upcoming
              </SummaryDetail>
              <SummaryDetail icon={IconAlertCircle} value={snapshot.overdue}>
                Overdue
              </SummaryDetail>
              <SummaryDetail icon={IconListCheck} value={snapshot.completed}>
                Completed
              </SummaryDetail>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-muted-foreground">
              {snapshot.total === 0 && <p className="text-sm">No follow-ups yet.</p>}
              <p className="ml-auto text-xs">
                As of{" "}
                <time dateTime={snapshot.asOf}>
                  {formatDateTime(snapshot.asOf)}
                </time>
              </p>
            </div>
          </div>
        )}
      </TeamListState>
    </SummaryCard>
  )
}

function PipelineValueCard({ pipeline }) {
  return (
    <SummaryCard
      title="Current pipeline value"
      description="Open leads in your scope, independent of the reporting period."
    >
      <div className="min-w-0 flex-1 space-y-3">
        <Metric label="Total open value" value={<LeadAmount value={pipeline.total} />} />
        {pipeline.leadCount === 0 ? (
          <p className="text-sm text-muted-foreground">No open leads in scope.</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {pipeline.missingValueCount} of {pipeline.leadCount} open leads have no value.
            </p>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Object.entries(pipeline.byStage).map(([stage, metrics]) => (
                <div key={stage} className="rounded-lg bg-muted/50 p-3">
                  <dt className="text-sm text-muted-foreground">{STATUS_LABELS[stage]}</dt>
                  <dd className="break-all font-medium tabular-nums"><LeadAmount value={metrics.value} /></dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </SummaryCard>
  )
}

function PerformanceMetrics({ metrics }) {
  return (
    <>
      <TableCell>{metrics.won}</TableCell>
      <TableCell>{metrics.lost}</TableCell>
      <TableCell>{metrics.rate === null ? "—" : `${Math.round(metrics.rate * 100)}%`}</TableCell>
      <TableCell><LeadAmount value={metrics.closedValue} /></TableCell>
      <TableCell><LeadAmount value={metrics.openPipelineValue} /></TableCell>
    </>
  )
}

function PerformanceCard({ report, own, period }) {
  const overall = report?.overall
  const rows = report?.representatives ?? [own]
  const scopeLabel = {
    ORGANIZATION: "Organization scope",
    DEPARTMENT: "Department scope",
    OWN: "Own lead scope",
  }[report?.scope] ?? "Your assigned leads"

  return (
    <SummaryCard
      title={report ? "Business and representative performance" : "Your performance"}
      description={`${scopeLabel} · ${period}. Closed outcomes use the current assignee; open value is a current snapshot.`}
    >
      <div className="min-w-0 flex-1 space-y-3">
        {overall && (
          <p className="text-sm text-muted-foreground">
            Closed value by outcome: Won <LeadAmount value={overall.closedByStage.WON.value} />
            {" · "}Lost <LeadAmount value={overall.closedByStage.LOST.value} />
          </p>
        )}
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open leads or closed outcomes in scope for this report.</p>
        ) : (
          <div className="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-ring [&_[data-slot=table-container]]:min-w-max"
            role="region" aria-label="Performance table" tabIndex={0}>
            <Table aria-label="Performance by current assignee" className="tabular-nums">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Current assignee</TableHead>
                  <TableHead scope="col">Won</TableHead>
                  <TableHead scope="col">Lost</TableHead>
                  <TableHead scope="col">Conversion</TableHead>
                  <TableHead scope="col">Closed value</TableHead>
                  <TableHead scope="col">Current open value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overall && (
                  <TableRow className="bg-muted/50 font-medium">
                    <TableHead scope="row">Scope total</TableHead>
                    <PerformanceMetrics metrics={overall} />
                  </TableRow>
                )}
                {rows.map((row) => (
                  <TableRow key={row.assigneeId ?? "unassigned"}>
                    <TableHead scope="row">{report ? row.assigneeName ?? "Unassigned" : "You"}</TableHead>
                    <PerformanceMetrics metrics={row} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SummaryCard>
  )
}

export function DashboardOverview({ links, onSessionEnded }) {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const hasLoadedRef = useRef(false)

  const selectedFrom =
    from || summary?.conversion?.from || summary?.conversion?.period || ""
  const selectedTo =
    to || summary?.conversion?.to || summary?.conversion?.period || ""

  function handleFromChange(value) {
    const nextTo = selectedTo
    setFrom(value)
    setTo(nextTo)
    if (nextTo && value > nextTo) setTo(value)
  }

  function handleToChange(value) {
    const nextFrom = selectedFrom
    setTo(value)
    setFrom(nextFrom)
    if (nextFrom && value < nextFrom) setFrom(value)
  }

  useEffect(() => {
    const controller = new AbortController()
    const isInitialLoad = !hasLoadedRef.current

    async function load() {
      if (isInitialLoad) setLoading(true)
      else setRefreshing(true)
      setError(null)
      try {
        const data = await loadDashboardSummary(
          controller.signal,
          from && to ? { from, to } : {}
        )
        if (!controller.signal.aborted) {
          hasLoadedRef.current = true
          setSummary(data.summary ?? {})
        }
      } catch (err) {
        if (controller.signal.aborted) return
        if (err.status === 401) {
          onSessionEnded?.()
          return
        }
        setError(err.message || "Could not load dashboard summary.")
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }

    load()
    return () => controller.abort()
  }, [onSessionEnded, from, to])

  if (loading) {
    return (
      <div
        className="flex items-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <Spinner className="size-4" aria-hidden="true" />
        Loading summary…
      </div>
    )
  }

  const cards = []

  if (summary?.leads) {
    const leadsLink = links.find(({ path }) => path.endsWith("/leads"))
    cards.push(
      <SummaryCard
        key="leads"
        link={leadsLink}
        title="Leads"
        description="Pipeline overview for leads you can access."
        action="View leads"
        metric={<Metric label="Total leads" value={summary.leads.total} />}
      >
        <ul
          aria-label="Leads by stage"
          className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4"
        >
          {Object.entries(STATUS_LABELS).map(([status, label]) => {
            const count = summary.leads.byStatus?.[status] ?? 0
            return (
              <li key={status} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-medium tabular-nums">{count}</span>
                </div>
                <CountBar value={count} total={summary.leads.total} />
              </li>
            )
          })}
        </ul>
      </SummaryCard>
    )
  }

  if (summary?.pipelineValue) {
    cards.push(<PipelineValueCard key="pipeline-value" pipeline={summary.pipelineValue} />)
  }

  if (summary?.conversion) {
    cards.push(
      <ConversionCard
        key="conversion"
        conversion={summary.conversion}
        from={selectedFrom}
        to={selectedTo}
        refreshing={refreshing}
        onFromChange={handleFromChange}
        onToChange={handleToChange}
      />
    )
  }

  if (summary?.performance || summary?.ownPerformance) {
    cards.push(
      <PerformanceCard
        key="performance"
        report={summary.performance}
        own={summary.ownPerformance}
        period={summary.conversion.label}
      />
    )
  }

  const followUpsLink = links.find(({ path }) => path.endsWith("/followups"))
  if (followUpsLink) {
    cards.push(
      <FollowUpSnapshotCard
        key="follow-up-snapshot"
        link={followUpsLink}
        onSessionEnded={onSessionEnded}
      />
    )
  }

  if (summary?.team) {
    const teamLink = links.find(({ path }) => path.endsWith("/team"))
    cards.push(
      <SummaryCard
        key="team"
        compact
        link={teamLink}
        title="Team directory"
        description="People in your CRM workspace."
        action="View team"
        metric={<Metric label="Total members" value={summary.team.total} />}
      >
        <div className="flex flex-1 flex-col gap-2">
          <p className="text-sm tabular-nums">
            <strong>{summary.team.active}</strong> of {summary.team.total}{" "}
            members active
          </p>
          <CountBar value={summary.team.active} total={summary.team.total} />
        </div>
      </SummaryCard>
    )
  }

  if (summary?.invitations) {
    const invitationsLink = links.find(({ path }) =>
      path.endsWith("/invitations")
    )
    const { pending } = summary.invitations
    cards.push(
      <SummaryCard
        key="invitations"
        compact
        link={invitationsLink}
        title="Invitations"
        description="Track invitations sent to new teammates."
        action="View invitations"
        metric={<Metric label="Pending invitations" value={pending} />}
      >
        <SummaryDetail
          icon={pending > 0 ? IconMail : IconCircleCheck}
          title={pending > 0 ? "Awaiting acceptance" : "No pending invitations"}
        >
          {pending > 0
            ? "Invited teammates haven’t accepted these invitations yet."
            : "There are no outstanding invitations you can manage."}
        </SummaryDetail>
      </SummaryCard>
    )
  }

  if (summary?.departments) {
    const departmentsLink = links.find(({ path }) =>
      path.endsWith("/departments")
    )
    const { total } = summary.departments
    cards.push(
      <SummaryCard
        key="departments"
        compact
        link={departmentsLink}
        title="Departments"
        description="See how your workspace is organized."
        action="View departments"
        metric={<Metric label="Total departments" value={total} />}
      >
        <SummaryDetail
          icon={total > 0 ? IconSitemap : IconBuilding}
          title={total > 0 ? "Workspace structure" : "No departments yet"}
        >
          {total > 0
            ? "Departments group team members in the team directory."
            : "Departments will appear here once they’re set up."}
        </SummaryDetail>
      </SummaryCard>
    )
  }

  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      )}
      {cards.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 @min-[40rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
          {cards}
        </div>
      ) : (
        !error && (
          <p className="text-sm text-muted-foreground">
            No summary cards are available for your account.
          </p>
        )
      )}
    </div>
  )
}
