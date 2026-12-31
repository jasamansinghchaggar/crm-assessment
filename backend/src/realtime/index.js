import cookieParser from "cookie-parser"
import { Server } from "socket.io"
import { env } from "@/config/env.js"
import { authenticateSocket } from "@/realtime/auth.js"
import { sessionRoom, setRealtimeServer } from "@/realtime/rooms.js"

export function initRealtime(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.FRONTEND_ORIGIN, credentials: true },
    allowRequest(req, callback) {
      callback(null, req.headers.origin === env.FRONTEND_ORIGIN)
    },
    maxHttpBufferSize: 4096,
  })

  io.engine.use(cookieParser())
  io.use(authenticateSocket)
  io.on("connection", (socket) => {
    const { sessionId, expiresAt } = socket.data
    socket.join(sessionRoom(sessionId))
    const expiry = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, expiresAt - Date.now())
    )
    socket.once("disconnect", () => clearTimeout(expiry))
  })

  setRealtimeServer(io)
  return io
}
