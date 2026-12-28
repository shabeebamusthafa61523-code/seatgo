import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { apiLimiter } from './middleware/rateLimit.js'
import { apiRouter } from './routes/index.js'

export const app = express()

// Number of proxies in front of the server, so that rate limits see the real client address.
app.set('trust proxy', env.TRUST_PROXY_HOPS)

app.use(helmet())
app.use(cors({ origin: env.CLIENT_URL, credentials: true }))
app.use('/api', apiLimiter)
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

app.use('/api', apiRouter)

app.use(notFound)
app.use(errorHandler)
