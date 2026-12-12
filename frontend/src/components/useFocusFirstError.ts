import { useEffect, useRef } from 'react'
import type { FormErrors } from '../features/auth/formErrors'

/** After a refused form, moves the focus to the first field with an error, whose message is then read with it. */
export function useFocusFirstError(errors: FormErrors) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])
  return form
}
