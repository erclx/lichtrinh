import '@/i18n/setup'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { applyLanguage } from '@/i18n/setup'

import { LengthPicker } from './length-picker'

function Picker({ start }: { start: number }) {
  const [minutes, setMinutes] = useState(start)
  return (
    <>
      <LengthPicker label="How long" value={minutes} onChange={setMinutes} />
      <output>{minutes}</output>
    </>
  )
}

function chip(name: string) {
  return screen.getByRole('button', { name })
}

beforeEach(async () => {
  await applyLanguage('en')
})

describe('LengthPicker', () => {
  it('sets the length from a quick chip', async () => {
    const user = userEvent.setup()
    render(<Picker start={60} />)

    await user.click(chip('3 hr'))

    expect(screen.getByRole('status')).toHaveTextContent('180')
    expect(chip('3 hr')).toHaveAttribute('aria-pressed', 'true')
    expect(chip('1 hr')).toHaveAttribute('aria-pressed', 'false')
  })

  it('keeps a pressed chip pressed when it is tapped again', async () => {
    const user = userEvent.setup()
    render(<Picker start={60} />)

    await user.click(chip('1 hr'))

    expect(chip('1 hr')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('60')
  })

  it('hides the steppers until Custom is pressed', () => {
    render(<Picker start={60} />)

    expect(
      screen.queryByRole('button', { name: 'Add an hour' }),
    ).not.toBeInTheDocument()
  })

  it('opens the steppers on the current length from Custom', async () => {
    const user = userEvent.setup()
    render(<Picker start={120} />)

    await user.click(chip('Custom'))

    expect(chip('Custom')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('group', { name: 'Hours' })).toHaveTextContent(
      '2 hr',
    )
    expect(screen.getByRole('group', { name: 'Minutes' })).toHaveTextContent(
      '0 min',
    )
  })

  it('reaches 4 hr 15 min through the steppers', async () => {
    const user = userEvent.setup()
    render(<Picker start={180} />)

    await user.click(chip('Custom'))
    await user.click(chip('Add an hour'))
    await user.click(chip('Add 5 minutes'))
    await user.click(chip('Add 5 minutes'))
    await user.click(chip('Add 5 minutes'))

    expect(screen.getByRole('status')).toHaveTextContent('255')
  })

  it('stops the steppers at the 5-minute floor', async () => {
    const user = userEvent.setup()
    render(<Picker start={150} />)

    await user.click(chip('Remove an hour'))
    await user.click(chip('Remove an hour'))
    expect(chip('Remove an hour')).toHaveAttribute('aria-disabled', 'true')
    await user.click(chip('Remove 5 minutes'))
    expect(screen.getByRole('status')).toHaveTextContent('25')
    await user.click(chip('Remove 5 minutes'))
    await user.click(chip('Remove 5 minutes'))
    await user.click(chip('Remove 5 minutes'))
    await user.click(chip('Remove 5 minutes'))
    await user.click(chip('Remove 5 minutes'))

    expect(screen.getByRole('status')).toHaveTextContent(/^5$/)
    expect(chip('Remove 5 minutes')).toHaveAttribute('aria-disabled', 'true')
    expect(chip('Remove 5 minutes')).toHaveFocus()
  })

  it('takes 5 minutes off a whole hour', async () => {
    const user = userEvent.setup()
    render(<Picker start={60} />)

    await user.click(chip('Custom'))
    await user.click(chip('Remove 5 minutes'))

    expect(screen.getByRole('status')).toHaveTextContent('55')
  })

  it('stops the hours at 23 and the minutes at 55', async () => {
    const user = userEvent.setup()
    render(<Picker start={23 * 60 + 55} />)

    expect(chip('Add an hour')).toHaveAttribute('aria-disabled', 'true')
    expect(chip('Add 5 minutes')).toHaveAttribute('aria-disabled', 'true')
    await user.click(chip('Remove an hour'))
    expect(screen.getByRole('status')).toHaveTextContent(String(22 * 60 + 55))
  })

  it('opens a length none of the chips offer on Custom, as stored', () => {
    render(<Picker start={150} />)

    expect(chip('Custom')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('group', { name: 'Hours' })).toHaveTextContent(
      '2 hr',
    )
    expect(screen.getByRole('group', { name: 'Minutes' })).toHaveTextContent(
      '30 min',
    )
  })
})
