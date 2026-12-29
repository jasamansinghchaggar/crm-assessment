import { useId, useMemo, useState } from "react"
import { IconCalendar, IconPlus } from "@tabler/icons-react"
import { z } from "zod"

import { notify } from "@/components/ui/toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardAction,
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import {
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { createInteraction, loadInteractions } from "@/features/leads/leads-api"
import {
  INTERACTION_TYPES,
  formatDateTime,
  interactionItems,
  interactionLabel,
  userLabel,
} from "@/features/leads/lead-display"
import { LeadPagination } from "@/features/leads/leads-list-controls"
import { useLeadData } from "@/features/leads/use-lead-data"

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

const interactionFormSchema = z.strictObject({
  type: z.enum(INTERACTION_TYPES, "Select a valid interaction type."),
  description: z
    .string()
    .trim()
    .min(1, "Description is required.")
    .max(5000, "Description must be at most 5000 characters."),
  occurredAt: z.iso.datetime({ offset: true }),
})

function InteractionForm({ leadId, onSaved, onCancel, onSessionEnded }) {
  const id = useId()
  const [now] = useState(() => new Date())
  const [type, setType] = useState("CALL")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState(now)
  const [time, setTime] = useState(() => timeFormat.format(now))
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [timeError, setTimeError] = useState("")
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function submit(event) {
    event.preventDefault()
    const [hour, minute] = time.trim().split(":").map(Number)
    const occurredAt = new Date(date)
    occurredAt.setHours(hour, minute, 0, 0)
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim()) ||
      occurredAt.getHours() !== hour ||
      occurredAt.getMinutes() !== minute
    ) {
      setTimeError("Enter a valid local time in HH:MM format.")
      return
    }

    const parsed = interactionFormSchema.safeParse({
      type,
      description,
      occurredAt: occurredAt.toISOString(),
    })
    if (!parsed.success) {
      setError({ message: parsed.error.issues[0].message })
      return
    }

    setError(null)
    setPending(true)
    try {
      await createInteraction(leadId, parsed.data)
      notify(`${interactionLabel(type)} recorded.`)
      onSaved()
    } catch (submitError) {
      if (submitError.status === 401) onSessionEnded()
      else setError(submitError)
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      noValidate
      aria-label="Record interaction"
      onSubmit={submit}
      className="rounded-lg border border-border bg-muted/25 p-4"
    >
      <AuthFormError error={error} />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${id}-type`}>Interaction type</FieldLabel>
          <Select
            items={interactionItems}
            value={type}
            onValueChange={setType}
            disabled={pending}
          >
            <SelectTrigger id={`${id}-type`} className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {interactionItems.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
          <Textarea
            id={`${id}-description`}
            required
            rows={3}
            maxLength={5000}
            value={description}
            disabled={pending}
            placeholder="What happened, and what was discussed?"
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-start gap-4">
          <Field className="w-auto gap-2">
            <FieldLabel htmlFor={`${id}-date`}>Date</FieldLabel>
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger
                render={
                  <Button
                    id={`${id}-date`}
                    type="button"
                    variant="outline"
                    disabled={pending}
                    className="justify-start"
                  />
                }
              >
                <IconCalendar data-icon="inline-start" aria-hidden="true" />
                {dateFormat.format(date)}
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-auto p-1"
                aria-label="Choose interaction date"
              >
                <Calendar
                  mode="single"
                  required
                  selected={date}
                  defaultMonth={date}
                  autoFocus
                  onSelect={(value) => {
                    setDate(value)
                    setCalendarOpen(false)
                  }}
                />
              </PopoverContent>
            </Popover>
          </Field>
          <Field data-invalid={!!timeError} className="w-auto gap-2">
            <FieldLabel htmlFor={`${id}-time`}>Time</FieldLabel>
            <Input
              id={`${id}-time`}
              required
              maxLength={5}
              className="w-24"
              value={time}
              disabled={pending}
              aria-invalid={!!timeError}
              aria-describedby={`${id}-timezone${timeError ? ` ${id}-time-error` : ""}`}
              onChange={(event) => {
                setTime(event.target.value)
                setTimeError("")
              }}
            />
            <FieldDescription id={`${id}-timezone`}>
              24-hour (HH:MM) · {timezone}
            </FieldDescription>
            <FieldError id={`${id}-time-error`}>{timeError}</FieldError>
          </Field>
        </div>
      </FieldGroup>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
        <AuthSubmitButton
          className="w-auto"
          pending={pending}
          disabled={!description.trim()}
          pendingLabel="Saving…"
        >
          Save interaction
        </AuthSubmitButton>
      </div>
    </form>
  )
}

export function InteractionTimeline({ leadId, permissions, onSessionEnded }) {
  const canCreate = permissions.includes("leads:update")
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [editorOpen, setEditorOpen] = useState(false)

  const input = useMemo(() => ({ id: leadId, page }), [leadId, page])
  const result = useLeadData(loadInteractions, {
    input,
    version,
    onSessionEnded,
  })
  const rows = result?.data?.interactions

  function refresh() {
    setVersion((value) => value + 1)
  }

  function handleSaved() {
    setPage(1)
    setEditorOpen(false)
    refresh()
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-xl leading-7">Interaction history</h2>
        <CardDescription>
          Calls, meetings, follow-ups and notes for this lead, newest first.
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button
              variant="outline"
              onClick={() => setEditorOpen((open) => !open)}
            >
              <IconPlus data-icon="inline-start" aria-hidden="true" />
              {editorOpen ? "Close form" : "Record interaction"}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {editorOpen && canCreate && (
          <InteractionForm
            leadId={leadId}
            onSaved={handleSaved}
            onCancel={() => setEditorOpen(false)}
            onSessionEnded={onSessionEnded}
          />
        )}
        {!result ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner aria-hidden="true" /> Loading interactions…
          </p>
        ) : result.error ? (
          <div className="flex flex-col items-start gap-2">
            <AuthFormError error={result.error} />
            <Button variant="outline" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <Empty className="border bg-muted/25 py-8">
            <EmptyHeader>
              <EmptyTitle className="font-sans">
                No interactions recorded yet
              </EmptyTitle>
              <EmptyDescription>
                {canCreate
                  ? "Record a call, meeting, follow-up or note to build this lead’s history."
                  : "No interactions have been recorded for this lead."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul aria-label="Interactions" className="flex flex-col gap-2">
            {rows.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1.5 rounded-lg border border-border px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      entry.type === "FOLLOW_UP" ? "secondary" : "outline"
                    }
                  >
                    {interactionLabel(entry.type)}
                  </Badge>
                  <time
                    dateTime={entry.occurredAt}
                    className="text-xs text-muted-foreground"
                  >
                    {formatDateTime(entry.occurredAt)}
                  </time>
                </div>
                <p className="text-sm wrap-anywhere whitespace-pre-wrap">
                  {entry.description}
                </p>
                <p className="text-xs text-muted-foreground">
                  Recorded by {userLabel(entry.author)}
                </p>
              </li>
            ))}
          </ul>
        )}
        <LeadPagination
          label="Interaction pages"
          page={page}
          setPage={setPage}
          hasMore={result?.data?.hasMore}
        />
      </CardContent>
    </Card>
  )
}
