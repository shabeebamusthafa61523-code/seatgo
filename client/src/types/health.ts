export interface Health {
  status: 'ok'
  database: 'connected' | 'disconnected' | 'not_configured'
  uptime: number
}
