import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { ResizeGrip } from '@/shell/resize-grip'

// Holds the committed width the way the shell does, so each test reads the
// grip's announced value rather than a callback.
interface PanelProps {
  edge: 'start' | 'end'
  start: number
  /** What the page's floor leaves, 240 when it leaves the whole range. */
  reach?: number
}

function Panel({ edge, start, reach = 240 }: PanelProps) {
  const [width, setWidth] = useState(start)
  return (
    <ResizeGrip
      label="Resize panel"
      edge={edge}
      width={width}
      min={72}
      max={reach}
      rangeMax={240}
      initial={188}
      controls="panel"
      onPreview={() => {}}
      onCommit={setWidth}
    />
  )
}

// The simulated DOM has no pointer capture, which a real browser gives the
// grip on every press.
beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = () => {}
  HTMLElement.prototype.releasePointerCapture = () => {}
})

function grip() {
  return screen.getByRole('separator', { name: 'Resize panel' })
}

describe('the grip by keyboard', () => {
  it('announces its width and range', () => {
    render(<Panel edge="end" start={188} />)

    expect(grip()).toHaveAttribute('aria-valuenow', '188')
    expect(grip()).toHaveAttribute('aria-valuemin', '72')
    expect(grip()).toHaveAttribute('aria-valuemax', '240')
    expect(grip()).toHaveAttribute('aria-orientation', 'vertical')
  })

  it('widens a right-edge panel 16px on the right arrow', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={188} />)

    grip().focus()
    await user.keyboard('{ArrowRight}')

    expect(grip()).toHaveAttribute('aria-valuenow', '204')
  })

  it('narrows a right-edge panel 16px on the left arrow', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={188} />)

    grip().focus()
    await user.keyboard('{ArrowLeft}')

    expect(grip()).toHaveAttribute('aria-valuenow', '172')
  })

  it('widens a left-edge panel on the left arrow', async () => {
    const user = userEvent.setup()
    render(<Panel edge="start" start={188} />)

    grip().focus()
    await user.keyboard('{ArrowLeft}')

    expect(grip()).toHaveAttribute('aria-valuenow', '204')
  })

  it('stops at the end of its range', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={232} />)

    grip().focus()
    await user.keyboard('{ArrowRight}')

    expect(grip()).toHaveAttribute('aria-valuenow', '240')
  })

  it('jumps to the least on Home', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={188} />)

    grip().focus()
    await user.keyboard('{Home}')

    expect(grip()).toHaveAttribute('aria-valuenow', '72')
  })

  it('jumps to the most on End', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={188} />)

    grip().focus()
    await user.keyboard('{End}')

    expect(grip()).toHaveAttribute('aria-valuenow', '240')
  })

  it('keeps the range end on End when the floor caps the reach', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={150} reach={200} />)

    grip().focus()
    await user.keyboard('{End}')

    expect(grip()).toHaveAttribute('aria-valuenow', '240')
  })

  it('resets to the default on Enter when the floor caps the reach', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={100} reach={150} />)

    grip().focus()
    await user.keyboard('{Enter}')

    expect(grip()).toHaveAttribute('aria-valuenow', '188')
  })

  it('stops an arrow at the reach the floor leaves', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={190} reach={200} />)

    grip().focus()
    await user.keyboard('{ArrowRight}')

    expect(grip()).toHaveAttribute('aria-valuenow', '200')
  })

  it('resets to the default on Enter and keeps focus', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={100} />)

    grip().focus()
    await user.keyboard('{Enter}')

    expect(grip()).toHaveAttribute('aria-valuenow', '188')
    expect(grip()).toHaveFocus()
  })
})

describe('the grip by pointer', () => {
  it('resets to the default on a double-click', async () => {
    const user = userEvent.setup()
    render(<Panel edge="end" start={100} />)

    await user.dblClick(grip())

    expect(grip()).toHaveAttribute('aria-valuenow', '188')
  })

  it('commits the dragged width when capture ends', () => {
    render(<Panel edge="end" start={188} />)
    const element = grip()

    fireEvent.pointerDown(element, { pointerId: 1, clientX: 300, button: 0 })
    fireEvent.pointerMove(element, { pointerId: 1, clientX: 330 })
    fireEvent.lostPointerCapture(element, { pointerId: 1 })

    expect(element).toHaveAttribute('aria-valuenow', '218')
  })
})
