import { FileCheck2, KeyRound, LockKeyhole, MapPinned, type LucideIcon } from 'lucide-react'

/** Only what SeatGo already does for rides and goods. */
const FACTS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileCheck2,
    title: 'Drivers are checked first',
    body: 'SeatGo reviews a driver’s licence and vehicle papers before they can offer rides or carry goods.',
  },
  {
    icon: LockKeyhole,
    title: 'Your number stays private',
    body: 'A driver sees your phone number only after your booking is accepted.',
  },
  {
    icon: MapPinned,
    title: 'Follow your ride',
    body: 'When your driver shares their location, you can see where your taxi is.',
  },
  {
    icon: KeyRound,
    title: 'Proof that goods arrived',
    body: 'Drivers confirm a delivery with a photo, or with a code that only you have.',
  },
]

export function SafetySection() {
  return (
    <section aria-labelledby="safety-title" className="bg-primary-deep text-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <h2 id="safety-title" className="max-w-xl text-3xl font-extrabold tracking-tight text-balance lg:text-4xl">
          Know who you travel with, and who carries your goods
        </h2>
        <ul className="mt-9 grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {FACTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
              <Icon className="mt-0.5 size-7 shrink-0 text-accent" aria-hidden />
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 text-white/85">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
