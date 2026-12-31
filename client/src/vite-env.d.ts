interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_ASSISTANCE_API?: string
  readonly VITE_RENTAL_API?: string
  readonly VITE_SERVICE_SAMPLES?: string
  readonly VITE_SUPPORT_EMAIL?: string
  readonly VITE_SUPPORT_PHONE?: string
  readonly VITE_MAP_TILES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
