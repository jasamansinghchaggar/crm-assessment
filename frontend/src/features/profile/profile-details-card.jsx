import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { roleLabel, teamStatus } from "@/features/team/team-display"

const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

function format(value, formatter) {
  if (!value) return "—"
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? "—" : formatter.format(parsed)
}

function Detail({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere text-sm">{value}</dd>
    </div>
  )
}

export function ProfileDetailsCard({ user }) {
  const status = teamStatus(user.status)

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Account</h2>
        <CardDescription>
          Read-only details tied to your CRM membership.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Detail label="Role" value={user.role ? roleLabel(user.role) : "—"} />
          <Detail
            label="Department"
            value={user.department?.name ?? "Not assigned"}
          />
          <Detail
            label="Status"
            value={<Badge variant={status.variant}>{status.label}</Badge>}
          />
          <Detail label="Member since" value={format(user.createdAt, date)} />
          <Detail
            label="Last sign-in"
            value={format(user.lastLoginAt, dateTime)}
          />
        </dl>
      </CardContent>
    </Card>
  )
}
