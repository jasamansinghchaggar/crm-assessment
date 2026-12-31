import { IconPlus, IconX } from "@tabler/icons-react"
import { useInfiniteQuery, useMutation } from "@tanstack/react-query"
import { useDeferredValue, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import {
  createConversation,
  loadChatParticipants,
  MAX_CHAT_PARTICIPANTS,
} from "@/features/chat/chat-api"
import { ChatError, ChatLoading } from "@/features/chat/chat-feedback"
import {
  chatKeys,
  paginatedChatQuery,
  uniqueChatRows,
} from "@/features/chat/chat-queries"

function ConversationForm({ onCreated, onSessionEnded, pending, setPending }) {
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState([])
  const q = useDeferredValue(search.trim())
  const directory = useInfiniteQuery(
    paginatedChatQuery(chatKeys.participants(q), (page, signal) =>
      loadChatParticipants(q, page, signal)
    )
  )
  const create = useMutation({
    mutationFn: createConversation,
    onMutate: () => setPending(true),
    onSuccess: ({ conversation }) => onCreated(conversation),
    onError: (error) => {
      if (error.status === 401) onSessionEnded?.()
    },
    onSettled: () => setPending(false),
  })
  const people = uniqueChatRows(directory.data?.pages, "participants")

  function toggle(person, checked) {
    setSelected((current) =>
      checked
        ? [...current, person]
        : current.filter(({ id }) => id !== person.id)
    )
  }

  return (
    <form
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (selected.length && !create.isPending)
          create.mutate(selected.map(({ id }) => id))
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="chat-participant-search">
            Find teammates
          </FieldLabel>
          <Input
            id="chat-participant-search"
            type="search"
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            disabled={pending}
          />
        </Field>
        {selected.length > 0 && (
          <div
            className="flex flex-wrap gap-1.5"
            aria-label="Selected teammates"
          >
            {selected.map((person) => (
              <Badge key={person.id} variant="secondary" className="max-w-full">
                <span className="truncate">
                  {person.name?.trim() || person.email}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={pending}
                  aria-label={`Remove ${person.name?.trim() || person.email}`}
                  onClick={() => toggle(person, false)}
                >
                  <IconX aria-hidden="true" />
                </Button>
              </Badge>
            ))}
          </div>
        )}
        <FieldSet>
          <FieldLegend variant="label">Teammates</FieldLegend>
          {directory.isError && (
            <ChatError
              title="Could not load teammates"
              error={directory.error}
              onRetry={() => directory.refetch()}
            />
          )}
          {directory.isPending && <ChatLoading>Loading teammates…</ChatLoading>}
          {!directory.isPending &&
            !directory.isError &&
            people.length === 0 && (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No teammates found</EmptyTitle>
                  <EmptyDescription>
                    {q
                      ? "Try another name or email."
                      : "No eligible teammates are available."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          <FieldGroup className="max-h-52 overflow-y-auto px-1 pb-1">
            {people.map((person) => {
              const id = `chat-participant-${person.id}`
              const checked = selected.some(({ id }) => id === person.id)
              const disabled =
                pending ||
                (!checked && selected.length >= MAX_CHAT_PARTICIPANTS)
              return (
                <Field
                  key={person.id}
                  orientation="horizontal"
                  data-disabled={disabled}
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(next) => toggle(person, next)}
                  />
                  <FieldContent className="min-w-0">
                    <FieldLabel htmlFor={id} className="wrap-anywhere">
                      {person.name?.trim() || person.email}
                    </FieldLabel>
                    {person.name?.trim() && (
                      <FieldDescription className="wrap-anywhere">
                        {person.email}
                      </FieldDescription>
                    )}
                  </FieldContent>
                </Field>
              )
            })}
          </FieldGroup>
          {directory.hasNextPage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={directory.isFetching || pending}
              onClick={() => directory.fetchNextPage()}
            >
              {directory.isFetchingNextPage && (
                <Spinner data-icon="inline-start" />
              )}
              More teammates
            </Button>
          )}
        </FieldSet>
      </FieldGroup>
      {create.isError && (
        <ChatError
          title="Could not start the conversation"
          error={create.error}
        />
      )}
      <DialogFooter>
        <DialogClose
          render={<Button type="button" variant="outline" disabled={pending} />}
        >
          Cancel
        </DialogClose>
        <Button type="submit" disabled={!selected.length || pending}>
          {pending && <Spinner data-icon="inline-start" />}
          Start conversation
        </Button>
      </DialogFooter>
    </form>
  )
}

export function NewConversation({ onCreated, onSessionEnded }) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) setOpen(next)
      }}
    >
      <DialogTrigger render={<Button size="sm" />}>
        <IconPlus data-icon="inline-start" />
        New chat
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New conversation</DialogTitle>
          <DialogDescription>
            Choose one or more teammates to start a chat.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ConversationForm
            pending={pending}
            setPending={setPending}
            onSessionEnded={onSessionEnded}
            onCreated={(conversation) => {
              setOpen(false)
              onCreated(conversation)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
