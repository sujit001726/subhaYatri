// Mounts the core API routes: catalogue, companies, bookings, payments, reviews, admin and notifications.
// Each router is mounted under /api in registerCoreRoutes. The last handler turns errors
// that carry a status (for example a refused payment move) into friendly JSON replies.

import catalogueRoutes from './catalogueRoutes.js'
import companyRoutes from './companyRoutes.js'
import bookingRoutes from './bookingRoutes.js'
import paymentRoutes from './paymentRoutes.js'
import reviewRoutes from './reviewRoutes.js'
import adminRoutes from './adminRoutes.js'
import notificationRoutes from './notificationRoutes.js'

// Errors thrown with error.status (400-499 or 502) are expected; anything else goes to the main handler
function handleKnownErrors(error, request, response, next) {
  if (error && error.status && error.status !== 500) {
    return response.status(error.status).json({ error: error.message })
  }
  next(error)
}

export function registerCoreRoutes(app) {
  app.use('/api/company', companyRoutes)
  app.use('/api/bookings', bookingRoutes)
  app.use('/api/payments', paymentRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/notifications', notificationRoutes)
  // Treks, packages, hotels, search, reviews and trust sit directly under /api
  app.use('/api', catalogueRoutes)
  app.use('/api', reviewRoutes)
  app.use('/api', handleKnownErrors)
}
