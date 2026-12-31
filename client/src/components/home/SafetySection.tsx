import { FileCheck2, KeyRound, LockKeyhole, MapPinned, type LucideIcon } from 'lucide-react'

/** Only what SeatGo already does for rides and goods. */
const FACTS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileCheck2,
    title: 'Drivers are checked first',
    body: 'Licence and vehicle papers are reviewed before a driver can take work.',
  },
  {
    icon: LockKeyhole,
    title: 'Your number stays private',
    body: 'A driver sees it only after your booking is accepted.',
  },
  {
    icon: MapPinned,
    title: 'Follow your ride',
    body: 'See where your taxi is when your driver shares their location.',
  },
  {
    icon: KeyRound,
    title: 'Proof that goods arrived',
    body: 'Deliveries are confirmed with a photo, or a code that only you have.',
  },
]

export function SafetySection() {
  return (
    <section aria-labelledby="safety-title" className="bg-primary-deep text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
        <h2 id="safety-title" className="max-w-lg text-2xl font-bold tracking-tight text-balance lg:text-3xl">
          Know who you travel with, and who carries your goods
        </h2>
        <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon className="size-6 text-accent" strokeWidth={1.75} aria-hidden />
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1 text-white/80">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
