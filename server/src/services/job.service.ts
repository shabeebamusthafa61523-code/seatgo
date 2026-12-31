import { JobModel, type JobDocument } from '../models/Job.js'

export type JobHandler = (payload: Record<string, unknown>, job: JobDocument) => Promise<void>

const handlers = new Map<string, JobHandler>()
const LOCK_DURATION_MS = 2 * 60_000
const DEFAULT_POLL_MS = 15_000

let timer: NodeJS.Timeout | undefined
let running = false

/** Registers an idempotent handler for a job type. */
export function registerJobHandler(type: string, handler: JobHandler): void {
  handlers.set(type, handler)
}

/** Schedules a persistent job. If `uniqueKey` already exists, leaves the existing job intact. */
export async function scheduleJob(input: {
  type: string
  payload: Record<string, unknown>
  runAt: Date
  uniqueKey?: string
  maxAttempts?: number
}): Promise<JobDocument> {
  if (input.uniqueKey) {
    return JobModel.findOneAndUpdate(
      { uniqueKey: input.uniqueKey },
      {
        $setOnInsert: {
          type: input.type,
          payload: input.payload,
          runAt: input.runAt,
          maxAttempts: input.maxAttempts ?? 3,
          status: 'pending',
          attempts: 0,
        },
      },
      { upsert: true, returnDocument: 'after' },
    )
  }
  return JobModel.create({
    type: input.type,
    payload: input.payload,
    runAt: input.runAt,
    maxAttempts: input.maxAttempts ?? 3,
  })
}

/** Cancels a pending job by its unique key (e.g. when a booking is cancelled before a timer fires). */
export async function cancelJobByKey(uniqueKey: string): Promise<void> {
  await JobModel.deleteOne({ uniqueKey, status: 'pending' })
}

/** Atomically claims and executes due jobs up to `batchSize`. Safe to call directly in tests. */
export async function runDueJobs(batchSize = 20): Promise<{ processed: number; failed: number }> {
  let processed = 0
  let failed = 0

  for (let i = 0; i < batchSize; i++) {
    const now = new Date()
    const job = await JobModel.findOneAndUpdate(
      {
        $or: [
          { status: 'pending', runAt: { $lte: now } },
          { status: 'running', lockedUntil: { $lte: now } },
        ],
      },
      {
        $set: { status: 'running', lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS) },
        $inc: { attempts: 1 },
      },
      { sort: { runAt: 1 }, returnDocument: 'after' },
    )
    if (!job) break

    const handler = handlers.get(job.type)
    if (!handler) {
      await JobModel.updateOne(
        { _id: job._id },
        {
          $set: {
            status: 'failed',
            lastError: `No handler registered for job type "${job.type}"`,
          },
          $unset: { lockedUntil: 1 },
        },
      )
      failed += 1
      continue
    }

    try {
      await handler(job.payload, job)
      await JobModel.updateOne(
        { _id: job._id },
        {
          $set: { status: 'done', completedAt: new Date() },
          $unset: { lockedUntil: 1, lastError: 1 },
        },
      )
      processed += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const exhausted = job.attempts >= job.maxAttempts
      await JobModel.updateOne(
        { _id: job._id },
        {
          $set: {
            status: exhausted ? 'failed' : 'pending',
            lastError: message.slice(0, 1000),
            // Exponential backoff for retries.
            ...(exhausted ? {} : { runAt: new Date(Date.now() + job.attempts * 30_000) }),
          },
          $unset: { lockedUntil: 1 },
        },
      )
      failed += 1
    }
  }

  return { processed, failed }
}

/** Starts the background polling timer (no-op if already running). */
export function startJobScheduler(intervalMs = DEFAULT_POLL_MS): void {
  if (timer) return
  timer = setInterval(() => {
    if (running) return
    running = true
    void runDueJobs()
      .catch((error) => {
        console.error('Job runner error:', error instanceof Error ? error.message : error)
      })
      .finally(() => {
        running = false
      })
  }, intervalMs)
  timer.unref()
}

export function stopJobScheduler(): void {
  if (!timer) return
  clearInterval(timer)
  timer = undefined
}
