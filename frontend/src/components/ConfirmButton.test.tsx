import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ConfirmButton } from './ConfirmButton'

it('keeps the focus on the buttons as they swap, and starts on the safe one', () => {
  const onConfirm = vi.fn()
  render(<ConfirmButton label="Delete" question="Delete it?" confirmLabel="Yes" onConfirm={onConfirm} />)

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(screen.getByRole('group', { name: 'Delete it?' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

  fireEvent.keyDown(screen.getByRole('button', { name: 'Cancel' }), { key: 'Escape' })
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()
  expect(onConfirm).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})
