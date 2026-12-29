import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AuthRedirect } from '@/components/auth/AuthRedirect'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { useLogin } from '@/hooks/useAuth'
import { PageContainer } from '@/layouts/PageContainer'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { PHONE_PATTERN, PHONE_TITLE } from '@/lib/phone'

export function LoginPage() {
  const location = useLocation()
  const { mutate, isPending, error } = useLogin()
  const fields = getFieldErrors(error)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutate({
      identifier: String(form.get('identifier')).trim(),
      password: String(form.get('password')),
    })
  }

  return (
    <AuthRedirect>
      <PageContainer>
        <PageHeader title="Sign in" description="Use your phone number and password" />
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <TextField
              label="Phone"
              name="identifier"
              type="tel"
              required
              pattern={PHONE_PATTERN}
              title={PHONE_TITLE}
              autoComplete="username"
              error={fields.identifier}
            />
            <TextField
              label="Password"
              name="password"
              type="password"
              required
              maxLength={128}
              autoComplete="current-password"
              error={fields.password}
            />
            <FieldMessage error={getFormError(error)} />
            <Button type="submit" loading={isPending} className="w-full">
              Sign in
            </Button>
          </form>
        </Card>
        <p className="mt-4 text-center text-sm text-muted">
          New to SeatGo?{' '}
          <Link
            to="/register"
            state={location.state}
            className="inline-flex min-h-11 items-center font-bold text-primary-dark hover:underline"
          >
            Create an account
          </Link>
        </p>
      </PageContainer>
    </AuthRedirect>
  )
}
