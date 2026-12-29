import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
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
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import {
  AuthField,
  AuthFormError,
  AuthSubmitButton,
} from "@/features/auth/auth-form-fields"
import { showSubmitError } from "@/features/auth/auth-validation"
import {
  createLead,
  loadAssignees,
  updateLead,
} from "@/features/leads/leads-api"
import { LEAD_SOURCES, sourceItems } from "@/features/leads/lead-display"
import { useLeadData } from "@/features/leads/use-lead-data"

const NONE = "none"

const leadSchema = z
  .object({
    contactName: z
      .string()
      .max(120, "Use 120 characters or fewer.")
      .refine((value) => value.trim().length >= 1, {
        message: "Contact name is required.",
      }),
    email: z
      .string()
      .max(254, "Use 254 characters or fewer.")
      .refine(
        (value) =>
          value.trim() === "" || z.email().safeParse(value.trim()).success,
        { message: "Enter a valid email address." }
      ),
    phone: z
      .string()
      .max(30, "Use 30 characters or fewer.")
      .refine(
        (value) => {
          const phone = value.trim()
          return (
            phone === "" ||
            (phone.length >= 5 && /^[+0-9().\-\s]+$/.test(phone))
          )
        },
        { message: "Enter a valid phone number with at least 5 digits." }
      ),
    company: z.string().max(160, "Use 160 characters or fewer."),
    jobTitle: z.string().max(120, "Use 120 characters or fewer."),
    source: z.enum(LEAD_SOURCES).nullable().optional(),
    value: z
      .string()
      .refine(
        (value) =>
          value.trim() === "" || /^\d{1,12}(\.\d{1,2})?$/.test(value.trim()),
        { message: "Enter an amount like 12500.50." }
      ),
    notes: z.string().max(5000, "Use 5000 characters or fewer."),
    assignedToId: z
      .string()
      .trim()
      .min(1, "Select an assignee or leave the lead unassigned."),
  })
  .refine((values) => Boolean(values.email.trim() || values.phone.trim()), {
    message: "Add an email address or phone number.",
    path: ["email"],
  })

const FIELD_NAMES = [
  "contactName",
  "email",
  "phone",
  "company",
  "jobTitle",
  "source",
  "value",
  "notes",
  "assignedToId",
]

function AssigneeField({ control, error, onSessionEnded }) {
  const input = useMemo(() => ({}), [])
  const result = useLeadData(loadAssignees, {
    input,
    version: 0,
    onSessionEnded,
  })

  if (result?.error) {
    return (
      <Field data-invalid>
        <FieldError id="lead-assignee-error">{result.error.message}</FieldError>
      </Field>
    )
  }

  if (!result) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner aria-hidden="true" /> Loading assignees…
      </p>
    )
  }

  const items = [
    { label: "Unassigned", value: NONE },
    ...result.data.assignees.map((assignee) => ({
      label: assignee.name || assignee.email,
      value: assignee.id,
    })),
  ]

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="lead-assignee">Assign to</FieldLabel>
      <Controller
        name="assignedToId"
        control={control}
        render={({ field }) => (
          <Select
            name={field.name}
            items={items}
            value={field.value}
            onValueChange={(value) => field.onChange(value)}
          >
            <SelectTrigger
              id="lead-assignee"
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={!!error}
              aria-describedby={error ? "lead-assignee-error" : undefined}
            >
              <SelectValue placeholder="Select an assignee" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {items.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      />
      <FieldError id="lead-assignee-error">{error?.message}</FieldError>
    </Field>
  )
}

function LeadFormContent({
  lead,
  canAssign,
  onClose,
  onSaved,
  onSessionEnded,
}) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      contactName: lead?.contactName ?? "",
      email: lead?.email ?? "",
      phone: lead?.phone ?? "",
      company: lead?.company ?? "",
      jobTitle: lead?.jobTitle ?? "",
      source: lead?.source ?? null,
      value: lead?.value ?? "",
      notes: lead?.notes ?? "",
      assignedToId: NONE,
    },
  })

  async function submit(values) {
    const payload = {
      contactName: values.contactName.trim(),
      email: values.email.trim() || null,
      phone: values.phone.trim() || null,
      company: values.company.trim() || null,
      jobTitle: values.jobTitle.trim() || null,
      source: values.source || null,
      value: values.value.trim() || null,
      notes: values.notes.trim() || null,
    }

    try {
      const { lead: saved } = lead
        ? await updateLead(lead.id, payload)
        : await createLead({
            ...payload,
            ...(canAssign &&
              values.assignedToId &&
              values.assignedToId !== NONE && {
                assignedToId: values.assignedToId,
              }),
          })
      onSaved(saved)
    } catch (error) {
      if (error.status === 401) {
        onSessionEnded()
        return
      }
      showSubmitError(error, {
        fields: FIELD_NAMES,
        setError,
        setFocus,
      })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
      className="flex flex-col gap-4"
    >
      <div className="px-4">
        <FieldGroup className="gap-4">
          <AuthFormError error={errors.root} />
          <AuthField
            {...register("contactName")}
            id="lead-contact-name"
            label="Contact name"
            autoComplete="off"
            error={errors.contactName}
          />
          <AuthField
            {...register("email")}
            id="lead-email"
            label="Email"
            type="email"
            autoComplete="off"
            description="Provide an email address or a phone number."
            error={errors.email}
          />
          <AuthField
            {...register("phone")}
            id="lead-phone"
            label="Phone"
            type="tel"
            autoComplete="off"
            error={errors.phone}
          />
          <AuthField
            {...register("company")}
            id="lead-company"
            label="Company"
            autoComplete="off"
            error={errors.company}
          />
          <AuthField
            {...register("jobTitle")}
            id="lead-job-title"
            label="Job title"
            autoComplete="off"
            error={errors.jobTitle}
          />
          <Field data-invalid={!!errors.source}>
            <FieldLabel htmlFor="lead-source">Source</FieldLabel>
            <Controller
              name="source"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value ?? "__none__"}
                  onValueChange={(value) =>
                    field.onChange(value === "__none__" ? null : value)
                  }
                >
                  <SelectTrigger
                    id="lead-source"
                    aria-invalid={!!errors.source}
                    aria-describedby={
                      errors.source ? "lead-source-error" : undefined
                    }
                  >
                    <SelectValue placeholder="Select a source" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No source</SelectItem>
                    {sourceItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError id="lead-source-error">
              {errors.source?.message}
            </FieldError>
          </Field>
          <AuthField
            {...register("value")}
            id="lead-value"
            label="Value (₹)"
            inputMode="decimal"
            autoComplete="off"
            description="Enter the deal amount in rupees, for example 12500.50."
            error={errors.value}
          />
          <Field data-invalid={!!errors.notes}>
            <FieldLabel htmlFor="lead-notes">Notes</FieldLabel>
            <Textarea
              id="lead-notes"
              rows={4}
              aria-invalid={!!errors.notes}
              aria-describedby={errors.notes ? "lead-notes-error" : undefined}
              {...register("notes")}
            />
            <FieldError id="lead-notes-error">
              {errors.notes?.message}
            </FieldError>
          </Field>
          {!lead && canAssign && (
            <AssigneeField
              control={control}
              error={errors.assignedToId}
              onSessionEnded={onSessionEnded}
            />
          )}
          {!canAssign && !lead && (
            <p className="text-sm text-muted-foreground">
              New leads are assigned to you automatically.
            </p>
          )}
        </FieldGroup>
      </div>
      <SheetFooter>
        <AuthSubmitButton pending={isSubmitting} pendingLabel="Saving…">
          {lead ? "Save changes" : "Create lead"}
        </AuthSubmitButton>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
      </SheetFooter>
    </form>
  )
}

export function LeadFormSheet({
  open,
  lead,
  canAssign,
  onClose,
  onSaved,
  onSessionEnded,
}) {
  if (!open) return null

  return (
    <Sheet
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
    >
      <SheetContent side="right" className="gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{lead ? "Edit lead" : "New lead"}</SheetTitle>
          <SheetDescription>
            {lead
              ? `Update ${lead.contactName}. Stage and assignment changes happen on the lead page.`
              : "Add a contact to the pipeline. An email address or phone number is required."}
          </SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-4 py-4">
          <LeadFormContent
            key={lead?.id ?? "new"}
            lead={lead}
            canAssign={canAssign}
            onClose={onClose}
            onSaved={onSaved}
            onSessionEnded={onSessionEnded}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
