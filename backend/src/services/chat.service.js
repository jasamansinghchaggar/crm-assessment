import { prisma } from "@/config/prisma.js"
import { AppError } from "@/utils/app-error.js"

export async function requireConversationParticipant(
  actor,
  conversationId,
  db = prisma
) {
  const participant = await db.conversationParticipant.findUnique({
    where: {
      conversationId_userId: { conversationId, userId: actor.id },
    },
  })

  if (!participant) {
    throw new AppError("Conversation not found", {
      status: 404,
      code: "CONVERSATION_NOT_FOUND",
    })
  }

  return participant
}
