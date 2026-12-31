import type { ClientSession, Types } from 'mongoose'
import {
  ASSISTANCE_AUDIT_ACTIONS,
  AuditLogModel,
  GOODS_AUDIT_ACTIONS,
  RENTAL_AUDIT_ACTIONS,
  type AuditAction,
} from '../models/AuditLog.js'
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

/** Goods, assistance and rental each have their own activity list. */
export async function listAudit({ page, limit }: PageQuery, scope: 'rides' | 'goods' = 'rides') {
  const filter = {
    action:
      scope === 'goods'
        ? { $in: GOODS_AUDIT_ACTIONS }
        : { $nin: [...GOODS_AUDIT_ACTIONS, ...ASSISTANCE_AUDIT_ACTIONS, ...RENTAL_AUDIT_ACTIONS] },
  }
  const [entries, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLogModel.countDocuments(filter),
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
