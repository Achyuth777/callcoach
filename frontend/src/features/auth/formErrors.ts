import { ApiError } from '../../api/client'

export type FormErrors = { message: string | null; fields: Record<string, string> }

export const NO_ERRORS: FormErrors = { message: null, fields: {} }

/** Splits a failed request into a summary message and per-field messages for the form. */
export function toFormErrors(error: unknown): FormErrors {
  if (error instanceof ApiError) {
    const hasFields = Object.keys(error.fieldErrors).length > 0
    return { message: hasFields ? 'Please fix the fields below.' : error.message, fields: error.fieldErrors }
  }
  return { message: 'Something went wrong. Please try again.', fields: {} }
}
