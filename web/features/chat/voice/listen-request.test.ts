import {
  requestListen,
  takeListenRequest,
} from '@/features/chat/voice/listen-request'

afterEach(() => {
  takeListenRequest()
})

describe('takeListenRequest', () => {
  it('takes a request made moments ago', () => {
    requestListen(1_000)

    expect(takeListenRequest(3_000)).toBe(true)
  })

  it('takes a request once', () => {
    requestListen(1_000)
    takeListenRequest(1_500)

    expect(takeListenRequest(2_000)).toBe(false)
  })

  it('drops a request older than ten seconds', () => {
    requestListen(1_000)

    expect(takeListenRequest(11_001)).toBe(false)
  })

  it('reads no request as none', () => {
    expect(takeListenRequest(1_000)).toBe(false)
  })
})
