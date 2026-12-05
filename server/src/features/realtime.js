// Keeps a reference to the Socket.io server so any feature can push a live event.
// Rooms used: 'user:<id>' (one person), 'admin' (all admins), 'conversation:<id>' (a chat).

let socketServer = null

export function setSocketServer(server) {
  socketServer = server
}

export function getSocketServer() {
  return socketServer
}

// Sends an event to a room. Does nothing when Socket.io is not running.
export function emitToRoom(room, eventName, payload) {
  if (!socketServer) {
    return
  }
  socketServer.to(room).emit(eventName, payload)
}
