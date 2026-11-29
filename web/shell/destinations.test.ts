import { visibleDestinations } from '@/shell/destinations'

describe('visibleDestinations', () => {
  it('gives a member the main places alone', () => {
    const paths = visibleDestinations('member').map(({ path }) => path)

    expect(paths).toEqual(['/', '/trips', '/calendar'])
  })

  it('gives the admin the admin group of Accounts, Rates, and Assistant', () => {
    const admin = visibleDestinations('admin')
      .filter(({ group }) => group === 'admin')
      .map(({ path }) => path)

    expect(admin).toEqual([
      '/admin/accounts',
      '/admin/rates',
      '/admin/assistant',
    ])
  })

  it('keeps the main places first for the admin', () => {
    const groups = visibleDestinations('admin').map(({ group }) => group)

    expect(groups.slice(0, 3)).toEqual(['main', 'main', 'main'])
  })
})
