import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useLogout } from '@/hooks/useAuth'
import { useUiStore } from '@/stores/ui.store'

export function SignOutButton() {
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending } = useLogout()

  return (
    <Button
      variant="secondary"
      loading={isPending}
      onClick={() => mutate(undefined, { onError: (error) => showToast(error.message) })}
      className="w-full"
    >
      {!isPending && <LogOut className="size-5" aria-hidden />}
      Sign out
    </Button>
  )
}
