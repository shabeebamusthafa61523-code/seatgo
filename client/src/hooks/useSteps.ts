import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * The current step of a long form. It is in the address, so the browser's back button goes one
 * step back. A step can be opened only when the ones before it are filled in.
 */
export function useSteps(count: number, reached: number) {
  const [params, setParams] = useSearchParams()
  const wanted = Number(params.get('step') ?? 1) - 1
  const step = Number.isInteger(wanted) && wanted > 0 ? Math.min(wanted, reached, count - 1) : 0

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  return {
    step,
    goTo: (next: number) => {
      const changed = new URLSearchParams(params)
      changed.set('step', String(next + 1))
      setParams(changed)
    },
  }
}
