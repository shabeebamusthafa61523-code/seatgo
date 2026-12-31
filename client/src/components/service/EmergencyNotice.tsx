import { Phone } from 'lucide-react'

/** On every assistance screen for customers, also when the service is not open. */
export function EmergencyNotice() {
  return (
    <aside
      aria-label="Emergency"
      className="mb-5 flex flex-col gap-3 rounded-card bg-danger-soft p-4 text-danger sm:flex-row sm:items-center"
    >
      <p className="flex-1 text-sm font-semibold">
        Is anyone hurt, or is there fire or danger? Call 112 first. SeatGo is not an emergency service.
      </p>
      <a
        href="tel:112"
        className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-danger px-5 font-bold text-white"
      >
        <Phone className="size-5" aria-hidden />
        Call 112
      </a>
    </aside>
  )
}
