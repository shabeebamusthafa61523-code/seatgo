import { useState } from 'react'
import { AvailabilityCalendar } from '@/components/rental/AvailabilityCalendar'
import { ActionForm } from '@/components/service/ActionForm'
import { QueryStates } from '@/components/service/QueryStates'
import { Card } from '@/components/ui/Card'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { toIstDate } from '@/lib/dateTime'
import { formatDateTime } from '@/lib/goods'
import { BLOCK_KINDS, findConflict } from '@/lib/rental'
import { getMonthRange } from '@/lib/rentalCalendar'
import { BLOCK_FIELDS, blockSchema } from '@/lib/rentalSchemas'
import { callEndpoint } from '@/services/contract'
import { operatorApi } from '@/services/rental.api'

/** Bookings, holds and blocked times of one vehicle. */
export function VehicleCalendar({ vehicleId }: { vehicleId: string }) {
  const id = vehicleId
  const [month, setMonth] = useState(() => toIstDate(Date.now()).slice(0, 7))
  const query = useServiceQuery(operatorApi.blocks, { id }, getMonthRange(month))
  const add = useServiceAction(operatorApi.addBlock)
  const remove = useServiceAction(operatorApi.removeBlock)

  return (
    <Card title="Availability">
      <QueryStates query={query}>
        {(blocks) => (
          <>
            <AvailabilityCalendar month={month} blocks={blocks} onMonth={setMonth} />
            <ActionForm
              variant="secondary"
              className="mt-4 w-full"
              label="Block a time"
              title="Block a time"
              body="Nobody can book the vehicle then."
              confirmLabel="Block"
              doneMessage="Time blocked"
              fields={BLOCK_FIELDS}
              schema={blockSchema}
              onSubmit={async (values) => {
                // The chosen time may be in a month that is not on screen. The API checks again.
                const { startsAt, endsAt } = values
                const others = await callEndpoint(operatorApi.blocks, { id }, { from: startsAt, to: endsAt })
                const conflict = findConflict(others, values)
                if (conflict) {
                  throw new Error(
                    `This overlaps with: ${BLOCK_KINDS[conflict.kind]}, ${formatDateTime(conflict.startsAt)} to ${formatDateTime(conflict.endsAt)}.`,
                  )
                }
                await add({ id }, values)
              }}
            />
            <ul className="mt-3 divide-y divide-line">
              {blocks
                .filter(({ kind }) => kind === 'maintenance' || kind === 'manual')
                .map((block) => (
                  <li key={block.id} className="flex items-center justify-between gap-3 py-2">
                    <p className="text-[15px]">
                      <span className="font-semibold">{BLOCK_KINDS[block.kind]}</span>
                      <span className="block text-sm text-muted">
                        {formatDateTime(block.startsAt)} to {formatDateTime(block.endsAt)}
                      </span>
                    </p>
                    <ActionForm
                      variant="danger"
                      label="Unblock"
                      title="Free this time?"
                      confirmLabel="Unblock"
                      doneMessage="Time is free again"
                      onSubmit={() => remove({ id, blockId: block.id })}
                    />
                  </li>
                ))}
            </ul>
          </>
        )}
      </QueryStates>
    </Card>
  )
}
