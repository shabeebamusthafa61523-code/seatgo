import type { ReactNode } from 'react'
import { ClipboardCheck } from 'lucide-react'
import { QueryStates } from '@/components/service/QueryStates'
import { ButtonLink } from '@/components/ui/Button'
import { StateMessage } from '@/components/ui/StateMessage'
import { ApiError } from '@/lib/apiError'

interface ProfileGateProps<Profile> {
  query: { data?: Profile; error: Error | null; refetch: () => unknown }
  registerPath: string
  title: string
  body: string
  children: (profile: Profile) => ReactNode
}

/** Invites people who have not registered as a provider. The API decides who has. */
export function ProfileGate<Profile>({ query, registerPath, title, body, children }: ProfileGateProps<Profile>) {
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <StateMessage icon={ClipboardCheck} title={title} body={body}>
        <ButtonLink to={registerPath}>Register</ButtonLink>
      </StateMessage>
    )
  }
  return <QueryStates query={query}>{children}</QueryStates>
}
