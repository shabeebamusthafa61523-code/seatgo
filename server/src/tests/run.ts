import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'

/** Runs every *.test.ts against a temporary local MongoDB. Never uses MONGODB_URI from .env. */
const cache = path.resolve('node_modules/.cache')
mkdirSync(cache, { recursive: true })
const dbPath = mkdtempSync(path.join(cache, 'test-db-'))

// Transactions need a replica set, even one with a single member.
const mongo = await MongoMemoryReplSet.create({
  // 7.0 also runs on Windows PCs with an older Visual C++ runtime.
  binary: { version: '7.0.28', downloadDir: path.join(cache, 'mongodb') },
  replSet: { count: 1, storageEngine: 'wiredTiger' },
  instanceOpts: [{ dbPath, args: ['--wiredTigerCacheSizeGB', '0.25'] }],
})

const files = readdirSync('src/tests').filter((name) => name.endsWith('.test.ts'))
const child = spawn(
  process.execPath,
  [
    '--import',
    'tsx',
    '--test',
    '--test-reporter=spec',
    '--test-concurrency=2',
    ...files.map((name) => `src/tests/${name}`),
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      MONGODB_URI: mongo.getUri(),
      JWT_ACCESS_SECRET: 'only-used-by-the-automated-tests-0123456789',
      ACCESS_TOKEN_MINUTES: '15',
      REFRESH_TOKEN_DAYS: '30',
      COOKIE_SAME_SITE: 'strict',
      TRUST_PROXY_HOPS: '1',
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key-12345',
      CLOUDINARY_API_SECRET: 'test-secret-never-exposed-to-client',
      DOCUMENT_RETENTION_DAYS: '365',
      DOCUMENT_URL_TTL_SECONDS: '300',
    },
  },
)

child.on('exit', (code) => {
  void mongo.stop().then(() => {
    rmSync(dbPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    process.exit(code ?? 1)
  })
})
