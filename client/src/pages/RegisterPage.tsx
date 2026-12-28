import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AuthRedirect } from '@/components/auth/AuthRedirect'
import type { Role } from '@/components/navItems'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TextField } from '@/components/ui/TextField'
import { useRegister } from '@/hooks/useAuth'
import { PageContainer } from '@/layouts/PageContainer'
import { getFieldErrors, getFormError } from '@/lib/formErrors'

const ROLES: { value: Role; label: string }[] = [
  { value: 'passenger', label: 'Travel' },
  { value: 'driver', label: 'Drive' },
]

export function RegisterPage() {
  const location = useLocation()
  const [role, setRole] = useState<Role>('passenger')
  const { mutate, isPending, error } = useRegister()
  const fields = getFieldErrors(error)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name)).trim()
    mutate({
      role,
      name: read('name'),
      email: read('email'),
      phone: read('phone'),
      password: String(form.get('password')),
    })
  }

  return (
    <AuthRedirect>
      <PageContainer>
        <PageHeader title="Create an account" />
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <SegmentedControl
                label="How will you use SeatGo?"
                options={ROLES}
                value={role}
                onChange={setRole}
              />
              <FieldMessage
                hint={
                  role === 'driver'
                    ? 'You can also travel with this account. SeatGo checks your documents before you can post rides.'
                    : 'You can start driving with the same account later.'
                }
              />
            </div>
            <TextField
              label="Name"
              name="name"
              required
              minLength={2}
              maxLength={80}
              pattern=".*\S.*"
              autoComplete="name"
              error={fields.name}
            />
            <TextField
              label="Email"
              name="email"
              type="email"
              required
              autoComplete="email"
              error={fields.email}
            />
            <TextField
              label="Phone"
              name="phone"
              type="tel"
              required
              pattern="(\+91[ ]?)?[6-9][0-9]{4}[ ]?[0-9]{5}"
              title="Enter a 10-digit Indian mobile number"
              autoComplete="tel"
              error={fields.phone}
            />
            <TextField
              label="Password"
              name="password"
              type="password"
              required
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
              hint="At least 10 characters"
              error={fields.password}
            />
            <FieldMessage error={getFormError(error)} />
            <Button type="submit" loading={isPending} className="w-full">
              Create account
            </Button>
          </form>
        </Card>
        <p className="mt-4 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link
            to="/login"
            state={location.state}
            className="inline-flex min-h-11 items-center font-bold text-primary-dark hover:underline"
          >
            Sign in
          </Link>
        </p>
      </PageContainer>
    </AuthRedirect>
  )
}
