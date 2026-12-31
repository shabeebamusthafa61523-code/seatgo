import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JobModel } from '../models/Job.js'
import {
  cancelJobByKey,
  registerJobHandler,
  runDueJobs,
  scheduleJob,
} from '../services/job.service.js'
import { useDatabase } from './helpers.js'

useDatabase()

test('persistent job scheduler runs due jobs, deduplicates keys, retries failures and cancels pending jobs', async () => {
  const executed: string[] = []
  let failOnce = true

  registerJobHandler('test.notify', async (payload) => {
    const id = String(payload.id)
    if (id === 'retry-me' && failOnce) {
      failOnce = false
      throw new Error('transient error')
    }
    executed.push(id)
  })

  // Deduplication by uniqueKey
  const first = await scheduleJob({
    type: 'test.notify',
    payload: { id: 'job-1' },
    runAt: new Date(Date.now() - 1000),
    uniqueKey: 'dedup:job-1',
  })
  const duplicate = await scheduleJob({
    type: 'test.notify',
    payload: { id: 'job-1-dup' },
    runAt: new Date(Date.now() - 1000),
    uniqueKey: 'dedup:job-1',
  })
  assert.equal(first.id, duplicate.id)

  // Future job must not run yet
  await scheduleJob({
    type: 'test.notify',
    payload: { id: 'future' },
    runAt: new Date(Date.now() + 60_000),
    uniqueKey: 'future:1',
  })

  // Cancelled job must not run
  await scheduleJob({
    type: 'test.notify',
    payload: { id: 'cancelled' },
    runAt: new Date(Date.now() - 1000),
    uniqueKey: 'cancel:1',
  })
  await cancelJobByKey('cancel:1')

  // Retryable failing job
  await scheduleJob({
    type: 'test.notify',
    payload: { id: 'retry-me' },
    runAt: new Date(Date.now() - 500),
    uniqueKey: 'retry:1',
    maxAttempts: 2,
  })

  const firstRun = await runDueJobs()
  assert.equal(firstRun.processed, 1)
  assert.equal(firstRun.failed, 1)
  assert.deepEqual(executed, ['job-1'])

  const retriedDoc = await JobModel.findOne({ uniqueKey: 'retry:1' }).lean()
  assert.equal(retriedDoc?.status, 'pending')
  assert.equal(retriedDoc?.attempts, 1)

  // Move retry runAt into past and run again -> succeeds
  await JobModel.updateOne({ uniqueKey: 'retry:1' }, { $set: { runAt: new Date(Date.now() - 100) } })
  const secondRun = await runDueJobs()
  assert.equal(secondRun.processed, 1)
  assert.equal(secondRun.failed, 0)
  assert.deepEqual(executed, ['job-1', 'retry-me'])
})
