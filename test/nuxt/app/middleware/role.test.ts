import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

import roleMiddleware from '~/middleware/role'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  abortNavigation: vi.fn((error: unknown) => error),
  createError: vi.fn((error: unknown) => error),
  session: {
    user: { value: null as { role: UserRole } | null }
  }
}))

mockNuxtImport('abortNavigation', () => mocks.abortNavigation)
mockNuxtImport('createError', () => mocks.createError)
mockNuxtImport('useUserSession', () => () => mocks.session)

describe('role middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.session.user.value = null
  })

  it('allows access when the route has no required role', () => {
    expect(roleMiddleware({ meta: {} } as never, {} as never)).toBeUndefined()
    expect(mocks.createError).not.toHaveBeenCalled()
  })

  it('allows a user whose role matches a single required role', () => {
    mocks.session.user.value = { role: UserRole.Teacher }

    expect(
      roleMiddleware({ meta: { role: UserRole.Teacher } } as never, {} as never)
    ).toBeUndefined()
    expect(mocks.createError).not.toHaveBeenCalled()
  })

  it('allows a user whose role is included in the required roles', () => {
    mocks.session.user.value = { role: UserRole.Teacher }

    expect(
      roleMiddleware({
        meta: { role: [UserRole.Student, UserRole.Teacher] }
      } as never, {} as never)
    ).toBeUndefined()
    expect(mocks.createError).not.toHaveBeenCalled()
  })

  it.each([
    ['no authenticated user', null, UserRole.Student],
    ['a user with a different role', { role: UserRole.Student }, UserRole.Teacher],
    [
      'a user outside the allowed roles',
      { role: UserRole.Student },
      [UserRole.Teacher, UserRole.Secretary]
    ]
  ])('blocks access for %s', (_description, user, requiredRole) => {
    mocks.session.user.value = user

    expect(() => roleMiddleware({
      meta: { role: requiredRole }
    } as never, {} as never)).toThrow()
    expect(mocks.createError).toHaveBeenCalledWith({
      status: 403,
      statusText: 'Forbbiden',
      fatal: true
    })
    expect(mocks.abortNavigation).toHaveBeenCalledOnce()
  })
})
