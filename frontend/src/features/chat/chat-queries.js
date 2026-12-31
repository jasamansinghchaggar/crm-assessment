export const chatKeys = {
  all: ["chat"],
  conversations: ["chat", "conversations"],
  messages: (id) => ["chat", "messages", id],
  participants: (q) => ["chat", "participants", q],
}

export function paginatedChatQuery(queryKey, load) {
  return {
    queryKey,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => load(pageParam, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + 1 : undefined,
  }
}

export function uniqueChatRows(pages, key) {
  const byId = new Map()
  for (const page of pages ?? []) {
    for (const row of page[key]) {
      if (!byId.has(row.id)) byId.set(row.id, row)
    }
  }
  return [...byId.values()]
}
