export interface AppNotification {
  id: string
  kind: 'ride' | 'tip'
  title: string
  body: string
  /** Epoch milliseconds. */
  createdAt: number
  to: string
  read: boolean
}
