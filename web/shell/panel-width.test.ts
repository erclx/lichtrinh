import {
  chatPanel,
  clampWidth,
  fitPanels,
  navPanel,
  readWidth,
  storeWidth,
} from '@/shell/panel-width'

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('clampWidth', () => {
  it.each([
    [40, 72],
    [72, 72],
    [150, 150],
    [240, 240],
    [600, 240],
  ])('reads a sidebar width of %i as %i', (width, expected) => {
    expect(clampWidth(navPanel, width)).toBe(expected)
  })

  it.each([
    [100, 260],
    [320, 320],
    [460, 460],
    [900, 460],
  ])('reads a chat width of %i as %i', (width, expected) => {
    expect(clampWidth(chatPanel, width)).toBe(expected)
  })

  it('rounds a fractional drag to a whole pixel', () => {
    expect(clampWidth(navPanel, 150.6)).toBe(151)
  })

  it('reads a width that is not a number as the default', () => {
    expect(clampWidth(chatPanel, Number.NaN)).toBe(320)
  })
})

describe('fitPanels', () => {
  it('keeps both widths when the page has room', () => {
    expect(fitPanels({ nav: 240, chat: 460, viewport: 1440 })).toEqual({
      nav: 240,
      chat: 460,
    })
  })

  it('gives the page its 480px floor at 1024 by narrowing the chat first', () => {
    expect(fitPanels({ nav: 240, chat: 460, viewport: 1024 })).toEqual({
      nav: 240,
      chat: 304,
    })
  })

  it('narrows the sidebar once the chat sits at its least', () => {
    expect(fitPanels({ nav: 240, chat: 460, viewport: 960 })).toEqual({
      nav: 220,
      chat: 260,
    })
  })

  it('never narrows a panel past its least', () => {
    expect(fitPanels({ nav: 240, chat: 460, viewport: 600 })).toEqual({
      nav: 72,
      chat: 260,
    })
  })

  it('gives the whole room to the sidebar when the chat is closed', () => {
    expect(fitPanels({ nav: 240, chat: null, viewport: 1024 })).toEqual({
      nav: 240,
      chat: null,
    })
  })

  it('gives the whole room to the chat when the sidebar is hidden', () => {
    expect(fitPanels({ nav: null, chat: 460, viewport: 900 })).toEqual({
      nav: null,
      chat: 420,
    })
  })
})

describe('the stored width', () => {
  it('opens at the default with nothing stored', () => {
    expect(readWidth(navPanel)).toBe(200)
  })

  it('reads back a stored width', () => {
    storeWidth(chatPanel, 400)

    expect(readWidth(chatPanel)).toBe(400)
  })

  it('reads a stored width outside the range as its nearest end', () => {
    localStorage.setItem('lichtrinh.navWidth', '9000')

    expect(readWidth(navPanel)).toBe(240)
  })

  it('reads a garbled stored width as the default', () => {
    localStorage.setItem('lichtrinh.chatWidth', 'wide')

    expect(readWidth(chatPanel)).toBe(320)
  })

  it('opens at the default when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(readWidth(chatPanel)).toBe(320)
  })

  it('keeps going when a write throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(() => storeWidth(navPanel, 200)).not.toThrow()
  })
})
