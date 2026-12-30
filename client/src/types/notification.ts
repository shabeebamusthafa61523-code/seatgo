export interface AppNotification {
  id: string
  kind: 'ride' | 'goods' | 'account' | 'tip'
  title: string
  body: string
  /** Epoch milliseconds. */
  createdAt: number
  to: string
  read: boolean
}
