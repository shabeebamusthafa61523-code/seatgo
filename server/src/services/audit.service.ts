import type { ClientSession, Types } from 'mongoose'
import { AuditLogModel, type AuditAction } from '../models/AuditLog.js'
import { UserModel } from '../models/User.js'
import type { PageQuery } from '../validators/common.js'

interface AuditEntry {
  admin: string
  action: AuditAction
  target: string | Types.ObjectId
  summary: string
  reason?: string
}

/** Part of the same transaction as the action, so neither can happen without the other. */
export async function recordAudit(entry: AuditEntry, session: ClientSession): Promise<void> {
  await AuditLogModel.create([entry], { session })
}

export async function listAudit({ page, limit }: PageQuery) {
  const [entries, total] = await Promise.all([
    AuditLogModel.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLogModel.countDocuments(),
  ])
  const admins = await UserModel.find({ _id: { $in: entries.map(({ admin }) => admin) } }).select(
    'name',
  )
  return {
    items: entries.map((entry) => ({
      id: entry.id as string,
      adminName: admins.find(({ _id }) => _id.equals(entry.admin))?.name ?? 'Former admin',
      action: entry.action,
      targetId: entry.target.toString(),
      summary: entry.summary,
      reason: entry.reason,
      createdAt: entry.createdAt.getTime(),
    })),
    total,
    page,
    limit,
  }
}
