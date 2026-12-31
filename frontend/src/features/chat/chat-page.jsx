import { IconMessages } from "@tabler/icons-react"
import {
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useEffect, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Item, ItemGroup } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { loadConversations } from "@/features/chat/chat-api"
import { conversationTitle, isUnread } from "@/features/chat/chat-display"
import { ChatError, ChatLoading } from "@/features/chat/chat-feedback"
import {
  chatKeys,
  paginatedChatQuery,
  uniqueChatRows,
} from "@/features/chat/chat-queries"
import { useChatSocket } from "@/features/chat/chat-socket"
import { ChatThread } from "@/features/chat/chat-thread"
import { NewConversation } from "@/features/chat/new-conversation"
import { cn } from "@/lib/utils"

function ChatWorkspace({ currentUserId, permissions, onSessionEnded }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState(null)
  const connected = useChatSocket(currentUserId, onSessionEnded)
  const pollInterval = connected ? false : 15_000
  const inbox = useInfiniteQuery({
    ...paginatedChatQuery(chatKeys.conversations, loadConversations),
    refetchInterval: pollInterval,
  })
  const error = inbox.error

  useEffect(() => {
    if (error?.status === 401) onSessionEnded?.()
  }, [error, onSessionEnded])

  const accessDenied = [401, 403].includes(error?.status)
  const canSend = permissions.includes("chat:send") && !accessDenied
  const conversations = accessDenied
    ? []
    : uniqueChatRows(inbox.data?.pages, "conversations")
  const active = accessDenied
    ? null
    : (conversations.find(({ id }) => id === selected?.id) ?? selected)

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Card
        className={cn(
          "h-[min(42rem,70dvh)] min-h-96 min-w-0",
          active && "hidden lg:flex"
        )}
      >
        <CardHeader>
          <CardTitle>Inbox</CardTitle>
          <CardDescription>
            <Badge variant={connected ? "secondary" : "outline"} role="status">
              {connected ? "Live updates" : "Checking periodically"}
            </Badge>
          </CardDescription>
          {canSend && (
            <CardAction>
              <NewConversation
                onSessionEnded={onSessionEnded}
                onCreated={(conversation) => {
                  setSelected(conversation)
                  void queryClient.invalidateQueries({
                    queryKey: chatKeys.conversations,
                  })
                }}
              />
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          {inbox.isPending && <ChatLoading>Loading conversations…</ChatLoading>}
          {error && (
            <ChatError
              title="Could not load conversations"
              error={error}
              onRetry={() => inbox.refetch()}
            />
          )}
          {!inbox.isPending && !error && !conversations.length && (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconMessages />
                </EmptyMedia>
                <EmptyTitle>No conversations yet</EmptyTitle>
                <EmptyDescription>
                  {canSend
                    ? "Start a chat with a teammate."
                    : "Conversations you join will appear here."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          <ItemGroup aria-label="Conversations">
            {conversations.map((conversation) => {
              const isActive = conversation.id === active?.id
              const latest = conversation.latestMessage
              return (
                <Item
                  key={conversation.id}
                  role="listitem"
                  size="sm"
                  variant={isActive ? "muted" : "outline"}
                  className="p-0"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    aria-pressed={isActive}
                    onClick={() => setSelected(conversation)}
                    className="h-auto w-full min-w-0 justify-start p-2 text-left"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate">
                        {conversationTitle(conversation, currentUserId)}
                      </span>
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {latest?.body ?? "No messages yet"}
                      </span>
                    </span>
                    {isUnread(
                      latest,
                      conversation.lastReadAt,
                      currentUserId
                    ) && <Badge variant="secondary">Unread</Badge>}
                  </Button>
                </Item>
              )
            })}
          </ItemGroup>
          {inbox.hasNextPage && !accessDenied && (
            <Button
              variant="outline"
              size="sm"
              disabled={inbox.isFetching}
              onClick={() => inbox.fetchNextPage()}
            >
              {inbox.isFetchingNextPage && <Spinner data-icon="inline-start" />}
              More conversations
            </Button>
          )}
        </CardContent>
      </Card>

      {active ? (
        <ChatThread
          key={active.id}
          conversation={active}
          userId={currentUserId}
          canSend={canSend}
          pollInterval={pollInterval}
          onBack={() => setSelected(null)}
          onSessionEnded={onSessionEnded}
        />
      ) : (
        <Card className="hidden min-w-0 justify-center lg:flex">
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconMessages />
                </EmptyMedia>
                <EmptyTitle>No conversation selected</EmptyTitle>
                <EmptyDescription>
                  Choose a conversation from your inbox.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function ChatPage(props) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 5_000 } },
      })
  )

  return (
    <QueryClientProvider client={client}>
      <ChatWorkspace {...props} />
    </QueryClientProvider>
  )
}
