import { useId, useState } from "react"
import { IconCalendar } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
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
import {
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" })
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export function FollowUpForm({
  followup,
  assignee,
  pending,
  onSave,
  onCancel,
}) {
  const id = useId()
  const [title, setTitle] = useState("")
  const [responsible, setResponsible] = useState("self")
  const [date, setDate] = useState(() =>
    followup ? new Date(followup.dueAt) : new Date()
  )
  const [time, setTime] = useState(() =>
    followup ? timeFormat.format(date) : "09:00"
  )
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [timeError, setTimeError] = useState("")
  const [error, setError] = useState(null)
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function submit(event) {
    event.preventDefault()
    const [hour, minute] = time.trim().split(":").map(Number)
    const due = new Date(date)
    due.setHours(hour, minute, 0, 0)
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim()) ||
      due.getHours() !== hour ||
      due.getMinutes() !== minute
    ) {
      setTimeError("Enter a valid local time in HH:MM format.")
      return
    }
    setError(null)
    try {
      await onSave({
        dueAt: due.toISOString(),
        title: title.trim(),
        responsibleUserId:
          responsible === "assignee" ? assignee?.id : undefined,
      })
    } catch (error) {
      setError(error)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 px-4 pb-4">
      <AuthFormError error={error} />
      <FieldGroup>
        {!followup && (
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>Follow-up title</FieldLabel>
            <Input
              id={`${id}-title`}
              value={title}
              maxLength={200}
              required
              onChange={(event) => setTitle(event.target.value)}
              disabled={pending}
            />
          </Field>
        )}
        {assignee && (
          <Field>
            <FieldLabel htmlFor={`${id}-responsible`}>
              Responsible user
            </FieldLabel>
            <Select
              value={responsible}
              onValueChange={setResponsible}
              disabled={pending}
              items={[
                { value: "self", label: "Me" },
                { value: "assignee", label: assignee.name || assignee.email },
              ]}
            >
              <SelectTrigger id={`${id}-responsible`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectGroup>
                  <SelectItem value="self">Me</SelectItem>
                  <SelectItem value="assignee">
                    {assignee.name || assignee.email}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor={`${id}-date`}>Due date</FieldLabel>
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
              <IconCalendar data-icon="inline-start" />
              {dateFormat.format(date)}
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-auto p-1"
              aria-label="Choose due date"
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
        <Field data-invalid={!!timeError}>
          <FieldLabel htmlFor={`${id}-time`}>Due time</FieldLabel>
          <Input
            id={`${id}-time`}
            required
            maxLength={5}
            value={time}
            disabled={pending}
            aria-invalid={!!timeError}
            aria-describedby={`${id}-timezone${timeError ? ` ${id}-error` : ""}`}
            onChange={(event) => {
              setTime(event.target.value)
              setTimeError("")
            }}
          />
          <FieldDescription id={`${id}-timezone`}>
            24-hour time (HH:MM) · {timezone}
          </FieldDescription>
          <FieldError id={`${id}-error`}>{timeError}</FieldError>
        </Field>
      </FieldGroup>
      <div className="flex flex-wrap justify-end gap-2">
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
          disabled={!followup && !title.trim()}
          pendingLabel="Saving…"
        >
          {followup ? "Save new due date" : "Schedule follow-up"}
        </AuthSubmitButton>
      </div>
    </form>
  )
}
