import type { ReactNode } from 'react'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { formatDateTime } from '@/lib/goods'
import { CHECKLIST } from '@/lib/rental'
import type { ConditionReport } from '@/types/rental'

interface ConditionCardProps {
  title: string
  report: ConditionReport
  getUrl: (fileId: string) => Promise<string>
  /** Buttons for the customer. */
  children?: ReactNode
}

export function ConditionCard({ title, report, getUrl, children }: ConditionCardProps) {
  const { odometerKm, fuelPercent, marks, checklist, photoIds, recordedAt, customerAnswer } = report
  return (
    <Card title={title}>
      <DetailList
        items={[
          ['Recorded', formatDateTime(recordedAt)],
          ['Odometer', `${odometerKm.toLocaleString('en-IN')} km`],
          ['Fuel or charge', `${fuelPercent}%`],
          ['Visible damage', marks ?? 'None noted'],
          ['Checked', CHECKLIST.filter(({ value }) => checklist.includes(value)).map(({ label }) => label).join(', ') || 'Nothing ticked'],
          [
            'Customer',
            !customerAnswer ? 'Has not answered' : customerAnswer.isAgreed ? 'Agrees' : `Does not agree: ${customerAnswer.comment ?? ''}`,
          ],
        ]}
      />
      <div className="mt-2 flex flex-wrap gap-x-5">
        {photoIds.map((id, index) => (
          <OpenFileButton key={id} label={`Photo ${index + 1}`} getUrl={() => getUrl(id)} />
        ))}
      </div>
      {children}
    </Card>
  )
}
