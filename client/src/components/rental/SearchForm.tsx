import { SchemaForm } from '@/components/service/SchemaForm'
import { useServiceQuery } from '@/hooks/useService'
import { SEARCH_FIELDS, searchSchema } from '@/lib/rentalSchemas'
import { renterApi } from '@/services/rental.api'

interface RentalSearchFormProps {
  defaults?: object
  onSearch: (values: Record<string, unknown>) => void
}

export function RentalSearchForm({ defaults = { passengers: 4 }, onSearch }: RentalSearchFormProps) {
  const { data = [] } = useServiceQuery(renterApi.categories)
  return (
    <SchemaForm
      fields={[
        ...SEARCH_FIELDS,
        {
          name: 'category',
          label: 'Vehicle (optional)',
          type: 'select',
          options: data.map(({ key, name }) => ({ value: key, label: name })),
          isHalf: true,
        },
      ]}
      schema={searchSchema}
      defaults={defaults}
      submitLabel="Search vehicles"
      onSubmit={onSearch}
    />
  )
}
