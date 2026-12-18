import { describe, expect, it } from 'vitest'

import { redirectAfterLogin } from '../redirect'

describe('redirectAfterLogin', () => {
  it('goes back to the page saved by the guard', () => {
    expect(redirectAfterLogin({ redirect: '/checkout' })).toBe('/checkout')
  })

  it('goes to the catalog by default', () => {
    expect(redirectAfterLogin({})).toEqual({ name: 'catalog' })
  })

  it('refuses links to other sites', () => {
    expect(redirectAfterLogin({ redirect: 'https://evil.example' })).toEqual({ name: 'catalog' })
    expect(redirectAfterLogin({ redirect: '//evil.example' })).toEqual({ name: 'catalog' })
  })
})
