import { render, screen } from '@testing-library/react'

import { ReplyText } from '@/features/chat/reply-text'

describe('ReplyText', () => {
  it('renders bold text as bold, without its asterisks', () => {
    render(<ReplyText text="Ghé **Cà phê Bến Mây** lúc 15:00" />)

    expect(screen.getByText('Cà phê Bến Mây').tagName).toBe('STRONG')
    expect(screen.queryByText(/\*\*/)).toBeNull()
  })

  it('renders a dash list as a list', () => {
    render(<ReplyText text={'- Tàu lên đồi\n- Chợ đêm'} />)

    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['Tàu lên đồi', 'Chợ đêm'])
  })

  it('keeps a single line break the model wrote', () => {
    const { container } = render(<ReplyText text={'Dòng một\nDòng hai'} />)

    expect(container.querySelectorAll('br')).toHaveLength(1)
  })

  it('shows a script tag as inert text', () => {
    const { container } = render(<ReplyText text="<script>alert(1)</script>" />)

    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument()
  })

  it('shows an image tag with a handler as text, drawing no image', () => {
    const { container } = render(
      <ReplyText text={'<img src="x" onerror="alert(1)">'} />,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(
      screen.getByText('<img src="x" onerror="alert(1)">'),
    ).toBeInTheDocument()
  })

  it('keeps a link as plain text, never a live link', () => {
    render(<ReplyText text="[Bấm vào đây](javascript:alert(1))" />)

    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('Bấm vào đây')).toBeInTheDocument()
  })
})
