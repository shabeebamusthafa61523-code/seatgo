import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { UserBadge } from '@/components/admin/badges'
import { SearchField } from '@/components/admin/SearchField'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { useAdminUsers, useListParams } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate } from '@/lib/date'

const ROLES = [
  { value: '', label: 'Everyone' },
  { value: 'passenger', label: 'Passengers' },
  { value: 'driver', label: 'Drivers' },
  { value: 'admin', label: 'Admins' },
]

const STATUSES = [
  { value: '', label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
]

export function AdminUsersPage() {
  const params = useListParams()
  const [search, role, status] = ['search', 'role', 'status'].map(params.get)
  const query = useAdminUsers({ page: params.page, search, role, status })

  return (
    <PageContainer wide>
      <PageHeader title="Users" description="Newest first" />
      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <SearchField
          label="Search"
          placeholder="Name or phone number"
          value={search}
          onSearch={(value) => params.set({ search: value })}
        />
        <SelectField
          label="Role"
          options={ROLES}
          value={role ?? ''}
          onChange={(event) => params.set({ role: event.target.value })}
        />
        <SelectField
          label="Status"
          options={STATUSES}
          value={status ?? ''}
          onChange={(event) => params.set({ status: event.target.value })}
        />
      </div>
      <AdminList
        query={query}
        empty="Nobody matches this search."
        onPage={(page) => params.set({ page: String(page) })}
      >
        {(user) => (
          <AdminRow
            to={`/admin/users/${user.id}`}
            title={user.name}
            body={`${user.phone}, ${user.roles.join(' and ')}, joined ${formatFullDate(user.createdAt)}`}
            badge={<UserBadge status={user.status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}
