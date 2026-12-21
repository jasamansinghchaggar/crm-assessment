import { cn } from "cn"
import { useEffect, useState } from "react"
import { Link } from "react-router"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import {
  CardAction,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { loadDashboardSummary } from "@/features/dashboard/dashboard-api"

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
      <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="text-muted-foreground text-xs">{label}</p>
    </div>
  )
}

function SummaryCard({ link, title, description, action, metric, children }) {
  const Icon = link?.icon

  return (
    <Card
      className={cn(
        "justify-between",
        !children && "sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
      )}
    >
      <CardHeader>
        <h2 className="flex items-center gap-2 text-lg font-medium">
          {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />}
          {title}
        </h2>
        <CardDescription>{description}</CardDescription>
        {link && (
          <CardAction>
            <Link to={link.path} className={buttonVariants({ variant: "outline" })}>
              {action}
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent
        className={cn(
          "flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:gap-8",
          !children && "sm:border-t-0 sm:pt-0"
        )}
      >
        <div className="shrink-0 sm:w-32">{metric}</div>
        {children}
      </CardContent>
    </Card>
  )
}

function CountBar({ value, total }) {
  return (
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-chart-3"
        style={{ width: total > 0 ? `${(value / total) * 100}%` : "0%" }}
      />
    </div>
  )
}

export function DashboardOverview({ links, onSessionEnded }) {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const data = await loadDashboardSummary(controller.signal)
        if (!controller.signal.aborted) setSummary(data.summary ?? {})
      } catch (err) {
        if (controller.signal.aborted) return
        if (err.status === 401) {
          onSessionEnded?.()
          return
        }
        setError(err.message || "Could not load dashboard summary.")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    load()
    return () => controller.abort()
  }, [onSessionEnded])

  if (loading) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm" role="status">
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
        <ul aria-label="Leads by stage" className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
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

  if (summary?.team) {
    const teamLink = links.find(({ path }) => path.endsWith("/team"))
    cards.push(
      <SummaryCard
        key="team"
        link={teamLink}
        title="Team directory"
        description="People in your CRM workspace."
        action="View team"
        metric={<Metric label="Total members" value={summary.team.total} />}
      >
        <div className="flex flex-1 flex-col gap-2">
          <p className="text-sm tabular-nums">
            <strong>{summary.team.active}</strong> of {summary.team.total} members active
          </p>
          <CountBar value={summary.team.active} total={summary.team.total} />
        </div>
      </SummaryCard>
    )
  }

  if (summary?.invitations) {
    const invitationsLink = links.find(({ path }) => path.endsWith("/invitations"))
    cards.push(
      <SummaryCard
        key="invitations"
        link={invitationsLink}
        title="Invitations"
        description="Pending invitations you can manage."
        action="View invitations"
        metric={<Metric label="Pending invitations" value={summary.invitations.pending} />}
      />
    )
  }

  if (summary?.departments) {
    const departmentsLink = links.find(({ path }) => path.endsWith("/departments"))
    cards.push(
      <SummaryCard
        key="departments"
        link={departmentsLink}
        title="Departments"
        description="Departments configured in the workspace."
        action="View departments"
        metric={<Metric label="Total departments" value={summary.departments.total} />}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      )}
      {cards.length > 0 ? (
        <div className="grid gap-4">{cards}</div>
      ) : (
        !error && (
          <p className="text-muted-foreground text-sm">
            No summary cards are available for your account.
          </p>
        )
      )}
    </div>
  )
}
