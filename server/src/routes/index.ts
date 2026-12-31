import { Router } from 'express'
import { adminRouter } from './admin.routes.js'
import {
  assistanceAdminRouter,
  assistanceProviderRouter,
  assistanceRouter,
} from './assistance.routes.js'
import { authRouter } from './auth.routes.js'
import { bookingRouter } from './booking.routes.js'
import { driverRouter } from './driver.routes.js'
import { goodsAdminRouter, goodsDriverRouter, goodsRouter } from './goods.routes.js'
import { healthRouter } from './health.routes.js'
import { notificationRouter } from './notification.routes.js'
import { getCachedPlatformStatus } from '../services/platformSettings.service.js'
import {
  rentalAdminRouter,
  rentalOperatorRouter,
  rentalRouter,
} from './rental.routes.js'
import { publicDriverRouter, rideRouter } from './ride.routes.js'
import { uploadRouter } from './upload.routes.js'
import { userRouter } from './user.routes.js'

export const apiRouter = Router()

apiRouter.use('/health', healthRouter)
apiRouter.get('/platform/status', async (_req, res, next) => {
  try {
    res.json(await getCachedPlatformStatus())
  } catch (error) {
    next(error)
  }
})
apiRouter.use('/auth', authRouter)
apiRouter.use('/users', userRouter)
apiRouter.use('/goods', goodsRouter)
// Before the general routers, which would otherwise check the account a second time.
apiRouter.use('/driver/goods', goodsDriverRouter)
apiRouter.use('/admin/goods', goodsAdminRouter)
apiRouter.use('/assistance', assistanceRouter)
apiRouter.use('/provider/assistance', assistanceProviderRouter)
apiRouter.use('/admin/assistance', assistanceAdminRouter)
apiRouter.use('/rentals', rentalRouter)
apiRouter.use('/provider/rentals', rentalOperatorRouter)
apiRouter.use('/admin/rentals', rentalAdminRouter)
apiRouter.use('/driver', driverRouter)
apiRouter.use('/drivers', publicDriverRouter)
apiRouter.use('/rides', rideRouter)
apiRouter.use('/bookings', bookingRouter)
apiRouter.use('/notifications', notificationRouter)
apiRouter.use('/uploads', uploadRouter)
apiRouter.use('/admin', adminRouter)
