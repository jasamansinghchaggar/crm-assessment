import { useEffect, useState } from "react"
import { Link } from "react-router"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { loadDashboardSummary } from "@/features/dashboard/dashboard-api"

const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
]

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
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-muted-foreground text-xs">{label}</p>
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
      <Card key="leads" className={"justify-between"}>
        <CardHeader>
          {leadsLink?.icon && (
            <leadsLink.icon aria-hidden="true" className="text-muted-foreground size-5" />
          )}
          <h2 className="text-lg leading-7 font-medium">Leads</h2>
          <CardDescription>Pipeline overview for leads you can access.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Metric label="Total leads" value={summary.leads.total} />
          <div className="flex flex-wrap gap-2">
            {LEAD_STATUSES.map((status) => (
              <Badge key={status} variant="outline">
                {STATUS_LABELS[status]}: {summary.leads.byStatus?.[status] ?? 0}
              </Badge>
            ))}
          </div>
        </CardContent>
        {leadsLink && (
          <CardFooter>
            <Link to={leadsLink.path} className={buttonVariants({ variant: "outline" })}>
              View leads
            </Link>
          </CardFooter>
        )}
      </Card>
    )
  }

  if (summary?.team) {
    const teamLink = links.find(({ path }) => path.endsWith("/team"))
    cards.push(
      <Card key="team" className={"justify-between"}>
        <CardHeader>
          {teamLink?.icon && (
            <teamLink.icon aria-hidden="true" className="text-muted-foreground size-5" />
          )}
          <h2 className="text-lg leading-7 font-medium">Team directory</h2>
          <CardDescription>People in your CRM workspace.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <Metric label="Total members" value={summary.team.total} />
          <Metric label="Active members" value={summary.team.active} />
        </CardContent>
        {teamLink && (
          <CardFooter>
            <Link to={teamLink.path} className={buttonVariants({ variant: "outline" })}>
              View team
            </Link>
          </CardFooter>
        )}
      </Card>
    )
  }

  if (summary?.invitations) {
    const invitationsLink = links.find(({ path }) => path.endsWith("/invitations"))
    cards.push(
      <Card key="invitations" className={"justify-between"}>
        <CardHeader>
          {invitationsLink?.icon && (
            <invitationsLink.icon aria-hidden="true" className="text-muted-foreground size-5" />
          )}
          <h2 className="text-lg leading-7 font-medium">Invitations</h2>
          <CardDescription>Pending invitations you can manage.</CardDescription>
        </CardHeader>
        <CardContent>
          <Metric label="Pending invitations" value={summary.invitations.pending} />
        </CardContent>
        {invitationsLink && (
          <CardFooter>
            <Link to={invitationsLink.path} className={buttonVariants({ variant: "outline" })}>
              View invitations
            </Link>
          </CardFooter>
        )}
      </Card>
    )
  }

  if (summary?.departments) {
    const departmentsLink = links.find(({ path }) => path.endsWith("/departments"))
    cards.push(
      <Card key="departments" className={"justify-between"}>
        <CardHeader>
          {departmentsLink?.icon && (
            <departmentsLink.icon aria-hidden="true" className="text-muted-foreground size-5" />
          )}
          <h2 className="text-lg leading-7 font-medium">Departments</h2>
          <CardDescription>Departments configured in the workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <Metric label="Total departments" value={summary.departments.total} />
        </CardContent>
        {departmentsLink && (
          <CardFooter>
            <Link to={departmentsLink.path} className={buttonVariants({ variant: "outline" })}>
              View departments
            </Link>
          </CardFooter>
        )}
      </Card>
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards}</div>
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
