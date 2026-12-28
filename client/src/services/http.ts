import axios, { type AxiosInstance } from 'axios'
import { env } from '@/config/env'

const TIMEOUT_MS = 15_000

export function createHttpClient(): AxiosInstance {
  return axios.create({
    baseURL: env.apiUrl,
    timeout: TIMEOUT_MS,
    // Sends the HTTP-only refresh cookie, which JavaScript cannot read.
    withCredentials: true,
  })
}
