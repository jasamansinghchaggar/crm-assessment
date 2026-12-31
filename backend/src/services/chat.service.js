import { prisma } from "@/config/prisma.js"
import { AppError } from "@/utils/app-error.js"

const newestMessageFirst = [{ createdAt: "desc" }, { id: "desc" }]

const chatReadPermission = { permission: { name: "chat:read" } }
const eligibleRecipient = {
  status: "ACTIVE",
  deletedAt: null,
  OR: [
    { permissionOverrides: { some: { ...chatReadPermission, allowed: true } } },
    {
      permissionOverrides: { none: chatReadPermission },
      role: { rolePermissions: { some: chatReadPermission } },
    },
  ],
}

const conversationInclude = {
  participants: {
    orderBy: { userId: "asc" },
    select: { user: { select: { id: true, name: true } } },
  },
  messages: { orderBy: newestMessageFirst, take: 1 },
}

function presentConversation(
  { participants, messages, ...conversation },
  lastReadAt
) {
  return {
    ...conversation,
    participants: participants.map(({ user }) => user),
    latestMessage: messages[0] ?? null,
    lastReadAt,
  }
}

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

export async function listConversations(actor, { page, limit }) {
  const memberships = await prisma.conversationParticipant.findMany({
    where: { userId: actor.id },
    orderBy: [
      { conversation: { updatedAt: "desc" } },
      { conversationId: "desc" },
    ],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: {
      lastReadAt: true,
      conversation: { include: conversationInclude },
    },
  })

  return {
    conversations: memberships
      .slice(0, limit)
      .map(({ conversation, lastReadAt }) =>
        presentConversation(conversation, lastReadAt)
      ),
    hasMore: memberships.length > limit,
  }
}

export async function listChatParticipants(actor, { page, limit, q }) {
  const users = await prisma.user.findMany({
    where: {
      ...eligibleRecipient,
      id: { not: actor.id },
      ...(q && {
        AND: [
          {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      }),
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: { id: true, name: true, email: true },
  })

  return { participants: users.slice(0, limit), hasMore: users.length > limit }
}

export async function createConversation(actor, { participantIds }) {
  if (participantIds.includes(actor.id)) {
    throw new AppError("The creator is added automatically", {
      status: 422,
      code: "VALIDATION_ERROR",
      details: [
        { field: "participantIds", message: "Do not include yourself" },
      ],
    })
  }

  return prisma.$transaction(async (tx) => {
    const eligibleCount = await tx.user.count({
      where: { ...eligibleRecipient, id: { in: participantIds } },
    })
    if (eligibleCount !== participantIds.length) {
      throw new AppError("One or more chat participants are unavailable", {
        status: 422,
        code: "CHAT_PARTICIPANT_UNAVAILABLE",
      })
    }

    const conversation = await tx.conversation.create({
      data: {
        participants: {
          createMany: {
            data: [actor.id, ...participantIds].map((userId) => ({ userId })),
          },
        },
      },
      include: conversationInclude,
    })
    return presentConversation(conversation, null)
  })
}

export async function listMessages(actor, conversationId, { page, limit }) {
  await requireConversationParticipant(actor, conversationId)
  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: newestMessageFirst,
    skip: (page - 1) * limit,
    take: limit + 1,
  })

  return {
    messages: messages.slice(0, limit),
    hasMore: messages.length > limit,
  }
}

export async function sendMessage(actor, conversationId, { body }) {
  return prisma.$transaction(async (tx) => {
    await requireConversationParticipant(actor, conversationId, tx)
    const message = await tx.message.create({
      data: { conversationId, senderId: actor.id, body },
    })
    await tx.conversation.updateMany({
      where: { id: conversationId, updatedAt: { lt: message.createdAt } },
      data: { updatedAt: message.createdAt },
    })
    return message
  })
}

export async function markConversationRead(
  actor,
  conversationId,
  { messageId }
) {
  return prisma.$transaction(async (tx) => {
    await requireConversationParticipant(actor, conversationId, tx)
    const message = await tx.message.findUnique({
      where: { id: messageId, conversationId },
      select: { createdAt: true },
    })
    if (!message) {
      throw new AppError("Message not found in this conversation", {
        status: 404,
        code: "MESSAGE_NOT_FOUND",
      })
    }

    await tx.conversationParticipant.updateMany({
      where: {
        conversationId,
        userId: actor.id,
        OR: [{ lastReadAt: null }, { lastReadAt: { lt: message.createdAt } }],
      },
      data: { lastReadAt: message.createdAt },
    })
    const { lastReadAt } = await requireConversationParticipant(
      actor,
      conversationId,
      tx
    )
    return { conversationId, lastReadAt }
  })
}
