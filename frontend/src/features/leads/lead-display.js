export const PIPELINE_STAGES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
]

export const INTERACTION_TYPES = ["CALL", "MEETING", "FOLLOW_UP", "NOTE"]

const INTERACTION_LABELS = {
  CALL: "Call",
  MEETING: "Meeting",
  FOLLOW_UP: "Follow-up",
  NOTE: "Note",
}

export function interactionLabel(type) {
  return INTERACTION_LABELS[type] ?? type ?? "Unknown"
}

export const interactionItems = INTERACTION_TYPES.map((type) => ({
  label: interactionLabel(type),
  value: type,
}))

export const LEAD_SOURCES = [
  "WEBSITE",
  "REFERRAL",
  "SOCIAL_MEDIA",
  "EMAIL_CAMPAIGN",
  "COLD_CALL",
  "OUTBOUND",
  "EVENT",
  "ADVERTISEMENT",
  "PARTNER",
  "OTHER",
]

const SOURCE_LABELS = {
  WEBSITE: "Website",
  REFERRAL: "Referral",
  SOCIAL_MEDIA: "Social media",
  EMAIL_CAMPAIGN: "Email campaign",
  COLD_CALL: "Cold call",
  OUTBOUND: "Outbound",
  EVENT: "Event",
  ADVERTISEMENT: "Advertisement",
  PARTNER: "Partner",
  OTHER: "Other",
}

export function sourceLabel(source) {
  return SOURCE_LABELS[source] ?? source ?? "—"
}

export const sourceItems = LEAD_SOURCES.map((source) => ({
  label: sourceLabel(source),
  value: source,
}))

const stages = new Map([
  [
    "NEW",
    {
      label: "New",
      className:
        "border-border bg-muted text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
    },
  ],
  [
    "CONTACTED",
    {
      label: "Contacted",
      className:
        "border-blue-500/30 bg-blue-500/10 text-blue-700 [a]:hover:bg-blue-500/20 dark:text-blue-400",
    },
  ],
  [
    "QUALIFIED",
    {
      label: "Qualified",
      className:
        "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 [a]:hover:bg-cyan-500/20 dark:text-cyan-400",
    },
  ],
  [
    "PROPOSAL",
    {
      label: "Proposal",
      className:
        "border-violet-500/30 bg-violet-500/10 text-violet-700 [a]:hover:bg-violet-500/20 dark:text-violet-400",
    },
  ],
  [
    "NEGOTIATION",
    {
      label: "Negotiation",
      className:
        "border-amber-500/30 bg-amber-500/10 text-amber-700 [a]:hover:bg-amber-500/20 dark:text-amber-400",
    },
  ],
  [
    "WON",
    {
      label: "Won",
      className:
        "border-green-500/30 bg-green-500/10 text-green-700 [a]:hover:bg-green-500/20 dark:text-green-400",
    },
  ],
  [
    "LOST",
    {
      label: "Lost",
      className:
        "border-red-500/30 bg-red-500/10 text-red-700 [a]:hover:bg-red-500/20 dark:text-red-400",
    },
  ],
])

export function stageBadge(stage) {
  return (
    stages.get(stage) ?? {
      label: stage ?? "Unknown",
      className:
        "border-border bg-muted text-muted-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
    }
  )
}

export const stageItems = PIPELINE_STAGES.map((stage) => ({
  label: stageBadge(stage).label,
  value: stage,
}))

export const leadSortItems = [
  { label: "Created date", value: "createdAt" },
  { label: "Updated date", value: "updatedAt" },
  { label: "Contact name", value: "contactName" },
  { label: "Value", value: "value" },
  { label: "Stage", value: "stage" },
]

const valueFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function leadValue(value) {
  if (value === null || value === undefined || value === "") return "—"
  const amount = Number(value)
  return Number.isFinite(amount) ? valueFormatter.format(value) : "—"
}

export function formatDate(value) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
}

export function formatDateTime(value) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
}

export function userLabel(user) {
  return user?.name || user?.email || "—"
}
