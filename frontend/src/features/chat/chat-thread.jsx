import { IconArrowLeft, IconCheck, IconSend } from "@tabler/icons-react"
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query"
import { useEffect, useId, useRef, useState } from "react"

import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  Message,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScrollerVisibility,
} from "@/components/ui/message-scroller"
import { Spinner } from "@/components/ui/spinner"
import {
  loadMessages,
  markChatRead,
  MAX_CHAT_MESSAGE_LENGTH,
  sendChatMessage,
} from "@/features/chat/chat-api"
import { conversationTitle, isUnread } from "@/features/chat/chat-display"
import { ChatError, ChatLoading } from "@/features/chat/chat-feedback"
import {
  chatKeys,
  paginatedChatQuery,
  uniqueChatRows,
} from "@/features/chat/chat-queries"

const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

function MarkVisibleMessage({ messageId, enabled, markRead }) {
  const { visibleMessageIds } = useMessageScrollerVisibility()
  const visible = visibleMessageIds.includes(messageId)
  const attempted = useRef(null)

  useEffect(() => {
    if (!messageId || !enabled || !visible) return

    function updateMarker() {
      if (
        attempted.current === messageId ||
        document.hidden ||
        !document.hasFocus()
      )
        return
      attempted.current = messageId
      markRead(messageId)
    }

    updateMarker()
    window.addEventListener("focus", updateMarker)
    document.addEventListener("visibilitychange", updateMarker)
    return () => {
      window.removeEventListener("focus", updateMarker)
      document.removeEventListener("visibilitychange", updateMarker)
    }
  }, [enabled, markRead, messageId, visible])

  return null
}

export function ChatThread({
  conversation,
  userId,
  canSend,
  pollInterval,
  onBack,
  onSessionEnded,
}) {
  const conversationId = conversation.id
  const queryClient = useQueryClient()
  const composerId = useId()
  const [draft, setDraft] = useState("")
  const messageQuery = useInfiniteQuery({
    ...paginatedChatQuery(chatKeys.messages(conversationId), (page, signal) =>
      loadMessages(conversationId, page, signal)
    ),
    refetchInterval: pollInterval,
  })
  const {
    mutate: markRead,
    data: savedMarker,
    isPending: marking,
    error: readError,
  } = useMutation({
    mutationFn: (messageId) => markChatRead(conversationId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations })
    },
    onError: (error) => {
      if (error.status === 401) onSessionEnded?.()
    },
  })
  const send = useMutation({
    mutationFn: (body) => sendChatMessage(conversationId, body),
    onSuccess: () => {
      setDraft("")
      void queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      })
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations })
    },
    onError: (error) => {
      if (error.status === 401) onSessionEnded?.()
    },
  })
  const { error } = messageQuery
  useEffect(() => {
    if (error?.status === 401) onSessionEnded?.()
  }, [error, onSessionEnded])

  const unavailable = [401, 403, 404].includes(error?.status)
  const messages = unavailable
    ? []
    : uniqueChatRows(messageQuery.data?.pages, "messages").reverse()
  const latest = messages.at(-1)
  const lastReadAt =
    savedMarker?.lastReadAt > (conversation.lastReadAt ?? "")
      ? savedMarker.lastReadAt
      : conversation.lastReadAt
  const unread = isUnread(latest, lastReadAt, userId)
  const title = conversationTitle(conversation, userId)
  const participantNames = new Map(
    conversation.participants.map(({ id, name }) => [id, name])
  )
  const canSubmit = !send.isPending && Boolean(draft.trim())

  function handleSubmit(event) {
    event.preventDefault()
    if (canSubmit) send.mutate(draft)
  }

  return (
    <Card
      aria-label="Active conversation"
      className="h-[min(42rem,70dvh)] min-h-96 min-w-0"
    >
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="self-start lg:hidden"
            onClick={onBack}
          >
            <IconArrowLeft data-icon="inline-start" />
            Inbox
          </Button>
          <CardTitle className="wrap-anywhere">{title}</CardTitle>
          <CardDescription>
            {conversation.participants.length} participants
          </CardDescription>
        </div>
        {unread && (
          <CardAction>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={marking}
              onClick={() => markRead(latest.id)}
            >
              {marking ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <IconCheck data-icon="inline-start" />
              )}
              Mark read
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-2">
        {error && (
          <ChatError
            title="Could not load messages"
            error={error}
            onRetry={() => messageQuery.refetch()}
          />
        )}
        {readError && (
          <ChatError title="Could not mark as read" error={readError} />
        )}
        {messageQuery.isPending ? (
          <ChatLoading>Loading messages…</ChatLoading>
        ) : (
          !unavailable && (
            <MessageScrollerProvider autoScroll defaultScrollPosition="end">
              <MarkVisibleMessage
                messageId={latest?.id}
                enabled={unread && !marking}
                markRead={markRead}
              />
              <MessageScroller>
                <MessageScrollerViewport
                  aria-label={`Messages in ${title}`}
                  className="px-1"
                >
                  <MessageScrollerContent>
                    {messageQuery.hasNextPage && (
                      <MessageScrollerItem className="self-center">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={messageQuery.isFetching}
                          onClick={() => messageQuery.fetchNextPage()}
                        >
                          {messageQuery.isFetchingNextPage && (
                            <Spinner data-icon="inline-start" />
                          )}
                          Load earlier messages
                        </Button>
                      </MessageScrollerItem>
                    )}
                    {!messages.length && !error && (
                      <MessageScrollerItem>
                        <Empty>
                          <EmptyHeader>
                            <EmptyTitle>No messages yet</EmptyTitle>
                            <EmptyDescription>
                              New messages will appear here.
                            </EmptyDescription>
                          </EmptyHeader>
                        </Empty>
                      </MessageScrollerItem>
                    )}
                    {messages.map((message) => {
                      const yours = message.senderId === userId
                      const align = yours ? "end" : "start"
                      const author = yours
                        ? "You"
                        : participantNames.get(message.senderId)?.trim() ||
                          "Teammate"
                      return (
                        <MessageScrollerItem
                          key={message.id}
                          messageId={message.id}
                        >
                          <Message align={align}>
                            <MessageContent>
                              <MessageHeader>{author}</MessageHeader>
                              <Bubble
                                align={align}
                                variant={yours ? "default" : "muted"}
                              >
                                <BubbleContent className="wrap-anywhere whitespace-pre-wrap">
                                  {message.body}
                                </BubbleContent>
                              </Bubble>
                              <MessageFooter>
                                <time dateTime={message.createdAt}>
                                  {timestamp.format(
                                    new Date(message.createdAt)
                                  )}
                                </time>
                              </MessageFooter>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      )
                    })}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          )
        )}
      </CardContent>
      {!unavailable && (
        <CardFooter className="flex-col items-stretch gap-2">
          {send.isError && (
            <ChatError title="Could not send message" error={send.error} />
          )}
          {canSend ? (
            <form onSubmit={handleSubmit}>
              <FieldGroup>
                <Field data-disabled={send.isPending}>
                  <FieldLabel htmlFor={composerId} className="sr-only">
                    Message
                  </FieldLabel>
                  <InputGroup className="items-end" showFocusRing={false}>
                    <InputGroupTextarea
                      id={composerId}
                      value={draft}
                      rows={1}
                      required
                      className="max-h-[calc(4lh+1rem)] min-h-[calc(1lh+1rem)] min-w-0 overflow-y-auto leading-5"
                      maxLength={MAX_CHAT_MESSAGE_LENGTH}
                      disabled={send.isPending}
                      placeholder="Write a message…"
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="submit"
                        variant="default"
                        disabled={send.isPending}
                      >
                        {send.isPending ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <IconSend data-icon="inline-start" />
                        )}
                        Send
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>
              </FieldGroup>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              You have read-only access.
            </p>
          )}
        </CardFooter>
      )}
    </Card>
  )
}
