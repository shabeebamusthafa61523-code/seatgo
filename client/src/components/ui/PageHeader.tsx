import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

interface PageHeaderProps {
  title: string
  description?: string
  /** Shows a back button. This path is used when there is no earlier page to return to. */
  backTo?: string
  action?: ReactNode
}

export function PageHeader({ title, description, backTo, action }: PageHeaderProps) {
  const navigate = useNavigate()
  const location = useLocation()

  function goBack() {
    // React Router gives the first page of a visit the key "default".
    if (location.key === 'default') void navigate(backTo!, { replace: true })
    else void navigate(-1)
  }

  return (
    <header className="mb-5 flex flex-wrap items-center gap-3">
      {backTo && (
        <button
          type="button"
          onClick={goBack}
          aria-label="Go back"
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-white shadow-card transition hover:bg-mint"
        >
          <ArrowLeft className="size-5" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[22px] leading-tight font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </header>
  )
}
