import { Router } from "express"
import {
  createConversationHandler,
  listChatParticipantsHandler,
  listConversationsHandler,
  listMessagesHandler,
  markConversationReadHandler,
  sendMessageHandler,
} from "@/controllers/chat.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { chatSendRateLimiter } from "@/middleware/rate-limit.js"
import { validate } from "@/middleware/validate.js"
import {
  chatPaginationSchema,
  chatParticipantQuerySchema,
  conversationIdSchema,
  createConversationSchema,
  markConversationReadSchema,
  sendMessageSchema,
} from "@/validators/chat.validator.js"

const router = Router()
const conversations = "/conversations"
const messages = `${conversations}/:id/messages`

router.use(authenticate, authorize("chat:read"))
router.get(
  "/participants",
  authorize("chat:send"),
  validate({ query: chatParticipantQuerySchema }),
  listChatParticipantsHandler
)
router.get(
  conversations,
  validate({ query: chatPaginationSchema }),
  listConversationsHandler
)
router.post(
  conversations,
  csrfProtection,
  authorize("chat:send"),
  validate({ body: createConversationSchema }),
  createConversationHandler
)
router.get(
  messages,
  validate({ params: conversationIdSchema, query: chatPaginationSchema }),
  listMessagesHandler
)
router.post(
  messages,
  csrfProtection,
  authorize("chat:send"),
  chatSendRateLimiter,
  validate({ params: conversationIdSchema, body: sendMessageSchema }),
  sendMessageHandler
)
router.patch(
  `${conversations}/:id/read`,
  csrfProtection,
  validate({ params: conversationIdSchema, body: markConversationReadSchema }),
  markConversationReadHandler
)

export default router
