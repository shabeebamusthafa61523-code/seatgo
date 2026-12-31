import type { ReactNode } from 'react'

export function PageContainer({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className={`mx-auto w-full min-w-0 px-4 pt-4 sm:px-6 md:pt-8 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
      {children}
    </div>
  )
}
