import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

import auth from '~/middleware/auth'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  navigateTo: vi.fn(),
  session: {
    fetch: vi.fn(),
    loggedIn: { value: false },
    user: { value: null as { role: UserRole } | null }
  },
  studentStore: {
    fetchPromotions: vi.fn()
  },
  personnelStore: {
    fetchPromotions: vi.fn()
  }
}))

mockNuxtImport('navigateTo', () => mocks.navigateTo)
mockNuxtImport('useUserSession', () => () => mocks.session)
mockNuxtImport('useConnectedStudentStore', () => () => mocks.studentStore)
mockNuxtImport('useConnectedPersonnelStore', () => () => mocks.personnelStore)

describe('auth middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.session.loggedIn.value = false
    mocks.session.user.value = null
  })

  it('redirects unauthenticated users to login with the requested path', async () => {
    await auth({} as never, { fullPath: '/student/search' } as never)

    expect(mocks.session.fetch).toHaveBeenCalledOnce()
    expect(mocks.navigateTo).toHaveBeenCalledWith({
      path: '/auth/login',
      query: { redirect: '/student/search' }
    })
  })

  it('does not include the home path as a redirect', async () => {
    await auth({} as never, { fullPath: '/' } as never)

    expect(mocks.navigateTo).toHaveBeenCalledWith({
      path: '/auth/login',
      query: { redirect: undefined }
    })
  })

  it('loads promotions for authenticated students', async () => {
    mocks.session.loggedIn.value = true
    mocks.session.user.value = { role: UserRole.Student }

    await auth({} as never, {} as never)

    expect(mocks.studentStore.fetchPromotions).toHaveBeenCalledOnce()
    expect(mocks.personnelStore.fetchPromotions).not.toHaveBeenCalled()
    expect(mocks.navigateTo).not.toHaveBeenCalled()
  })

  it.each([UserRole.Secretary, UserRole.Teacher])(
    'loads promotions for authenticated %s users',
    async (role) => {
      mocks.session.loggedIn.value = true
      mocks.session.user.value = { role }

      await auth({} as never, {} as never)

      expect(mocks.personnelStore.fetchPromotions).toHaveBeenCalledOnce()
      expect(mocks.studentStore.fetchPromotions).not.toHaveBeenCalled()
    }
  )

  it('does not load promotions for other roles', async () => {
    mocks.session.loggedIn.value = true
    mocks.session.user.value = { role: UserRole.Admin }

    await auth({} as never, {} as never)

    expect(mocks.studentStore.fetchPromotions).not.toHaveBeenCalled()
    expect(mocks.personnelStore.fetchPromotions).not.toHaveBeenCalled()
  })
})
