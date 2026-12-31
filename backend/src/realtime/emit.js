import { prisma } from "@/config/prisma.js"
import { getRealtimeServer } from "@/realtime/rooms.js"
import {
  getUserPermissions,
  userWithAccessInclude,
} from "@/services/user.service.js"

export async function publishChatEvents(conversationId, events, recipientId) {
  const io = getRealtimeServer()
  if (!io?.sockets.sockets.size) return

  try {
    const now = Date.now()
    const sockets = [...io.sockets.sockets.values()].filter(
      (socket) => socket.data.expiresAt > now
    )
    const connectedSessionIds = new Set(
      sockets.map((socket) => socket.data.sessionId)
    )
    if (!connectedSessionIds.size) return

    // Check recipients at delivery time so a persistent socket cannot retain access.
    const sessions = await prisma.session.findMany({
      where: {
        id: { in: [...connectedSessionIds] },
        revokedAt: null,
        expiresAt: { gt: new Date(now) },
        user: {
          ...(recipientId && { id: recipientId }),
          status: "ACTIVE",
          deletedAt: null,
          conversationParticipants: { some: { conversationId } },
        },
      },
      select: {
        id: true,
        user: {
          select: {
            role: userWithAccessInclude.role,
            permissionOverrides: userWithAccessInclude.permissionOverrides,
          },
        },
      },
    })

    const allowedSessions = new Set(
      sessions
        .filter(({ user }) => getUserPermissions(user).includes("chat:read"))
        .map(({ id }) => id)
    )
    const deliveryTime = Date.now()
    const recipients = sockets
      .filter(
        ({ connected, data }) =>
          connected &&
          data.expiresAt > deliveryTime &&
          allowedSessions.has(data.sessionId)
      )
      .map(({ id }) => id)
    if (!recipients.length) return

    const audience = io.to(recipients)
    for (const [event, payload] of Object.entries(events)) {
      audience.emit(event, payload)
    }
  } catch (error) {
    // The REST write has already committed; clients can catch up over HTTP.
    console.error("Could not publish chat events", error)
  }
}
