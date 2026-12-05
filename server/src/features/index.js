// Mounts the feature routes (itinerary, weather, recommendations, licence OCR, chat, tracking, SOS) and Socket.io.
// Features: itinerary, weather, recommendations, guide licence OCR, chat, tracking and SOS.
// Public files are served from /uploads. Licence photos are kept outside it (see paths.js)
// and are only sent through GET /api/guide/licence/:guideId/image, which checks access.

import fs from 'node:fs'
import express from 'express'
import itineraryRoutes from './itinerary/routes.js'
import weatherRoutes from './weather/routes.js'
import recommendationRoutes from './recommendations/routes.js'
import guideRoutes from './guides/routes.js'
import chatRoutes from './chat/routes.js'
import trackingRoutes from './tracking/routes.js'
import sosRoutes from './tracking/sosRoutes.js'
import { setupChatSocket } from './chat/socket.js'
import { startLicenceExpiryJob } from './guides/expiryJob.js'
import { UPLOADS_ROOT } from './paths.js'

export function setupFeatures(app, httpServer) {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true })
  app.use('/uploads', express.static(UPLOADS_ROOT, { dotfiles: 'deny', index: false }))

  app.use('/api', itineraryRoutes)
  app.use('/api', weatherRoutes)
  app.use('/api', recommendationRoutes)
  app.use('/api', guideRoutes)
  app.use('/api', chatRoutes)
  app.use('/api', trackingRoutes)
  app.use('/api', sosRoutes)

  setupChatSocket(httpServer)
  startLicenceExpiryJob()
}
