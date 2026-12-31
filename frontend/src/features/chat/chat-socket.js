import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { io } from "socket.io-client"

import { chatKeys } from "@/features/chat/chat-queries"
import { restoreSession } from "@/lib/auth"

function socketOrigin() {
  const configured = import.meta.env.VITE_SOCKET_URL?.trim()
  if (configured) return configured

  const api = import.meta.env.VITE_API_URL
  return URL.canParse(api) ? new URL(api).origin : null
}

export function useChatSocket(userId, onSessionEnded) {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const origin = socketOrigin()
    if (!origin) return

    const socket = io(origin, { autoConnect: false, withCredentials: true })
    let active = true
    let triedRecovery = false

    async function recoverSession() {
      if (triedRecovery) return
      triedRecovery = true
      try {
        const user = await restoreSession()
        if (!active) return
        if (user?.id === userId) socket.connect()
        else if (!user) onSessionEnded?.()
      } catch {
        // The REST queries continue refreshing while realtime is unavailable.
      }
    }

    socket.on("connect", () => {
      triedRecovery = false
      setConnected(true)
      void queryClient.invalidateQueries({ queryKey: chatKeys.all })
    })
    socket.on("disconnect", (reason) => {
      setConnected(false)
      if (reason === "io server disconnect") void recoverSession()
    })
    socket.on("connect_error", (error) => {
      setConnected(false)
      if (error.data?.code === "UNAUTHENTICATED") void recoverSession()
    })
    socket.on("conversation:updated", () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations })
    })
    socket.on("message:new", ({ message }) => {
      void queryClient.invalidateQueries({
        queryKey: chatKeys.messages(message.conversationId),
      })
    })
    socket.on("message:read", () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.conversations })
    })

    socket.connect()
    return () => {
      active = false
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [onSessionEnded, queryClient, userId])

  return connected
}
