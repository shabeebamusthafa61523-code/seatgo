import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as fileService from '../services/file.service.js'
import { currentUserId } from '../utils/currentUser.js'
import {
  listUploadsQuery,
  type FinalizeUploadInput,
  type SignUploadInput,
} from '../validators/upload.validators.js'

type WithId = Request<{ id: string }>

export async function signUpload(req: Request, res: Response): Promise<void> {
  const result = await fileService.signUpload(currentUserId(req), req.body as SignUploadInput)
  res.json(result)
}

export async function finalizeUpload(req: Request, res: Response): Promise<void> {
  const result = await fileService.finalizeUpload(
    currentUserId(req),
    req.body as FinalizeUploadInput,
  )
  res.status(201).json(result)
}

export async function listFiles(req: Request, res: Response): Promise<void> {
  const { purpose } = parseQuery(listUploadsQuery, req.query)
  res.json(await fileService.listOwnFiles(currentUserId(req), purpose))
}

export async function getDownloadUrl(req: WithId, res: Response): Promise<void> {
  res.json(await fileService.getOwnFileDownloadUrl(currentUserId(req as Request), req.params.id))
}

export async function deleteFile(req: WithId, res: Response): Promise<void> {
  await fileService.deleteOwnFile(currentUserId(req as Request), req.params.id)
  res.status(204).end()
}
