import '@/i18n/setup'

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { applyLanguage } from '@/i18n/setup'

import { TimeWheel } from './time-wheel'

function Wheel({ start }: { start: string }) {
  const [time, setTime] = useState(start)
  return (
    <>
      <TimeWheel value={time} onChange={setTime} />
      <output>{time}</output>
    </>
  )
}

function column(name: string) {
  return screen.getByRole('listbox', { name })
}

function selected(name: string) {
  return within(column(name)).getByRole('option', { selected: true })
}

beforeEach(async () => {
  await applyLanguage('en')
})

describe('TimeWheel', () => {
  it('sets the start from the hour and minute picked', async () => {
    const user = userEvent.setup()
    render(<Wheel start="09:00" />)

    await user.click(within(column('Hour')).getByRole('option', { name: '08' }))
    await user.click(
      within(column('Minute')).getByRole('option', { name: '15' }),
    )

    expect(screen.getByRole('status')).toHaveTextContent('08:15')
  })

  it('offers the minutes in 5-minute steps', () => {
    render(<Wheel start="09:00" />)

    const minutes = within(column('Minute')).getAllByRole('option')
    expect(minutes.map((option) => option.textContent)).toEqual([
      '00',
      '05',
      '10',
      '15',
      '20',
      '25',
      '30',
      '35',
      '40',
      '45',
      '50',
      '55',
    ])
  })

  it('moves each column by the arrow keys, without a scroll', async () => {
    const user = userEvent.setup()
    render(<Wheel start="08:15" />)

    column('Minute').focus()
    await user.keyboard('{ArrowDown}')
    column('Hour').focus()
    await user.keyboard('{ArrowUp}{ArrowUp}')

    expect(screen.getByRole('status')).toHaveTextContent('06:20')
  })

  it('jumps to the first and last value on Home and End', async () => {
    const user = userEvent.setup()
    render(<Wheel start="08:15" />)

    column('Hour').focus()
    await user.keyboard('{End}')
    column('Minute').focus()
    await user.keyboard('{Home}')

    expect(screen.getByRole('status')).toHaveTextContent('23:00')
  })

  it('stops at the ends of a column', async () => {
    const user = userEvent.setup()
    render(<Wheel start="00:55" />)

    column('Hour').focus()
    await user.keyboard('{ArrowUp}')
    column('Minute').focus()
    await user.keyboard('{ArrowDown}')

    expect(screen.getByRole('status')).toHaveTextContent('00:55')
  })

  it('shows a start minute off the step in order and keeps it', () => {
    render(<Wheel start="09:07" />)

    const minutes = within(column('Minute')).getAllByRole('option')
    expect(minutes.slice(0, 4).map((option) => option.textContent)).toEqual([
      '00',
      '05',
      '07',
      '10',
    ])
    expect(selected('Minute')).toHaveTextContent('07')
    expect(selected('Hour')).toHaveTextContent('09')
  })

  it('names the active value to a screen reader', () => {
    render(<Wheel start="08:15" />)

    expect(column('Hour')).toHaveAttribute(
      'aria-activedescendant',
      selected('Hour').id,
    )
  })
})
