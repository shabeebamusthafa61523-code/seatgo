import { MapPinOff } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { StateMessage } from '@/components/ui/StateMessage'
import { PageContainer } from '@/layouts/PageContainer'

export function NotFoundPage({ homePath = '/' }: { homePath?: string }) {
  return (
    <PageContainer>
      <h1 className="sr-only">Page not found</h1>
      <StateMessage
        icon={MapPinOff}
        title="This road ends here"
        body="The page you are looking for does not exist."
      >
        <ButtonLink to={homePath}>Back to home</ButtonLink>
      </StateMessage>
    </PageContainer>
  )
}
