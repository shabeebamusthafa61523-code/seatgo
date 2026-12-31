export const env = {
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || undefined,
  supportPhone: import.meta.env.VITE_SUPPORT_PHONE || undefined,
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
  mapTiles: import.meta.env.VITE_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}
