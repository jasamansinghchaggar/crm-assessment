import { z } from "zod"

import { authenticatedRequest } from "@/lib/auth"

export const MAX_CHAT_PARTICIPANTS = 19
export const MAX_CHAT_MESSAGE_LENGTH = 5000

const conversationSchema = z.object({
  participantIds: z.array(z.string().min(1)).min(1).max(MAX_CHAT_PARTICIPANTS),
})
const messageSchema = z.object({
  body: z.string().trim().min(1).max(MAX_CHAT_MESSAGE_LENGTH),
})

const conversations = "chat/conversations"

export function loadConversations(page, signal) {
  return authenticatedRequest(`${conversations}?page=${page}`, { signal })
}

export function loadMessages(conversationId, page, signal) {
  return authenticatedRequest(
    `${conversations}/${encodeURIComponent(conversationId)}/messages?page=${page}`,
    { signal }
  )
}

export function loadChatParticipants(query, page, signal) {
  const params = new URLSearchParams({ page: String(page), q: query })
  return authenticatedRequest(`chat/participants?${params}`, { signal })
}

export function createConversation(participantIds) {
  return authenticatedRequest(conversations, {
    method: "POST",
    csrf: true,
    body: conversationSchema.parse({ participantIds }),
  })
}

export function sendChatMessage(conversationId, body) {
  return authenticatedRequest(
    `${conversations}/${encodeURIComponent(conversationId)}/messages`,
    { method: "POST", csrf: true, body: messageSchema.parse({ body }) }
  )
}

export function markChatRead(conversationId, messageId) {
  return authenticatedRequest(
    `${conversations}/${encodeURIComponent(conversationId)}/read`,
    { method: "PATCH", csrf: true, body: { messageId } }
  )
}
