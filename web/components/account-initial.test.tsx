import '@/i18n/setup'

import { render } from '@testing-library/react'

import { AccountInitial } from '@/components/account-initial'
import { applyLanguage } from '@/i18n/setup'

beforeEach(async () => {
  await applyLanguage('vi')
})

afterEach(async () => {
  await applyLanguage('en')
})

describe('AccountInitial', () => {
  it('shows the first letter in upper case', () => {
    const { container } = render(<AccountInitial name="du khách" />)

    expect(container).toHaveTextContent(/^D$/)
  })

  // A decomposed Vietnamese letter is two code points, so cutting at the
  // first code point would drop its mark.
  it('keeps a combining mark with its letter', () => {
    const { container } = render(<AccountInitial name={'ừ Invented'} />)

    expect(container.textContent).toBe('Ừ')
  })

  it('hides the initial from assistive tech, since a name sits beside it', () => {
    const { container } = render(<AccountInitial name="Admin" />)

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})
