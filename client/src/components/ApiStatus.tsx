import { useHealth } from '@/hooks/useHealth'

export function ApiStatus() {
  const { data, isPending, isError } = useHealth()

  if (isPending) return <p>Checking API…</p>
  if (isError) return <p className="text-red-700">API is unreachable.</p>

  return (
    <p className="text-green-700">
      API is {data.status}. Database: {data.database.replace('_', ' ')}.
    </p>
  )
}
