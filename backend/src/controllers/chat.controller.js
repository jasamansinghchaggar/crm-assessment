import { publishChatEvents } from "@/realtime/emit.js"
import {
  createConversation,
  listChatParticipants,
  listConversations,
  listMessages,
  markConversationRead,
  sendMessage,
} from "@/services/chat.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listChatParticipantsHandler(req, res) {
  const data = await listChatParticipants(req.auth.user, req.validatedQuery)
  sendSuccess(res, { message: "Chat participants retrieved", data })
}

export async function listConversationsHandler(req, res) {
  const data = await listConversations(req.auth.user, req.validatedQuery)
  sendSuccess(res, { message: "Conversations retrieved", data })
}

export async function createConversationHandler(req, res) {
  const conversation = await createConversation(req.auth.user, req.body)
  await publishChatEvents(conversation.id, {
    "conversation:updated": { conversationId: conversation.id },
  })
  sendSuccess(res, {
    status: 201,
    message: "Conversation created",
    data: { conversation },
  })
}

export async function listMessagesHandler(req, res) {
  const data = await listMessages(
    req.auth.user,
    req.params.id,
    req.validatedQuery
  )
  sendSuccess(res, { message: "Messages retrieved", data })
}

export async function sendMessageHandler(req, res) {
  const message = await sendMessage(req.auth.user, req.params.id, req.body)
  await publishChatEvents(message.conversationId, {
    "message:new": { message },
    "conversation:updated": { conversationId: message.conversationId },
  })
  sendSuccess(res, { status: 201, message: "Message sent", data: { message } })
}

export async function markConversationReadHandler(req, res) {
  const data = await markConversationRead(
    req.auth.user,
    req.params.id,
    req.body
  )
  await publishChatEvents(
    data.conversationId,
    { "message:read": data },
    req.auth.user.id
  )
  sendSuccess(res, { message: "Conversation marked read", data })
}
