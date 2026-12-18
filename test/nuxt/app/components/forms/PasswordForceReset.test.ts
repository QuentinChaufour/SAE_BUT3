import { UAuthForm, UButton } from '#components'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ZodType } from 'zod/v4'

import PasswordForceReset from '~/components/forms/PasswordForceReset.vue'
import UserRole from '~~/shared/types/role'
import { resetNuxtMocks } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  navigateTo: vi.fn(),
  getRoleRedirectPath: vi.fn(),
  toast: {
    add: vi.fn()
  },
  session: {
    user: { value: { role: 'teacher' } }
  }
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('navigateTo', () => mocks.navigateTo)
mockNuxtImport('useToast', () => () => mocks.toast)
mockNuxtImport('useUserSession', () => () => mocks.session)

vi.mock('~~/shared/const/redirect', () => ({
  getRoleRedirectPath: mocks.getRoleRedirectPath
}))

describe('PasswordForceReset', () => {
  beforeEach(() => {
    resetNuxtMocks(mocks)
    mocks.getRoleRedirectPath.mockReturnValue('/teacher')
    mocks.session.user.value = { role: 'teacher' }
  })

  async function mountForm() {
    return mountSuspended(PasswordForceReset)
  }

  it('submits the new password, not its confirmation, and redirects on success', async () => {
    mocks.fetch.mockResolvedValue(undefined)
    const wrapper = await mountForm()

    await wrapper.findComponent(UAuthForm).vm.$emit('submit', {
      data: {
        password: 'newPassword123',
        password2: 'newPassword123'
      }
    })
    await flushPromises()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/auth/reset-password', {
      method: 'POST',
      body: { password: 'newPassword123' }
    })
    expect(mocks.toast.add).toHaveBeenCalledWith({
      color: 'success',
      title: 'Mot de passe modifié avec succès !'
    })
    expect(wrapper.emitted('passwordUpdated')).toEqual([[]])
    expect(mocks.navigateTo).toHaveBeenCalledWith('/')
  })

  it('shows an error and does not emit success when the request fails', async () => {
    mocks.fetch.mockRejectedValue(new Error('Unauthorized'))
    const wrapper = await mountForm()

    await wrapper.findComponent(UAuthForm).vm.$emit('submit', {
      data: {
        password: 'newPassword123',
        password2: 'newPassword123'
      }
    })
    await flushPromises()

    expect(mocks.toast.add).toHaveBeenCalledWith({
      color: 'error',
      title: 'Échec du changement de mot de passe.'
    })
    expect(wrapper.emitted('passwordUpdated')).toBeUndefined()
    expect(mocks.navigateTo).not.toHaveBeenCalled()
  })

  it('requires matching passwords with at least eight characters', async () => {
    const wrapper = await mountForm()
    const schema = (wrapper.findComponent(UAuthForm).props() as {
      schema: ZodType<{ password: string, password2: string }>
    }).schema

    expect(schema.safeParse({
      password: 'password123',
      password2: 'password123'
    }).success).toBe(true)
    expect(schema.safeParse({
      password: 'short',
      password2: 'short'
    }).success).toBe(false)

    const mismatch = schema.safeParse({
      password: 'password123',
      password2: 'password'
    })
    expect(mismatch.success).toBe(false)
    if (!mismatch.success) {
      expect(mismatch.error.issues).toContainEqual(expect.objectContaining({
        path: ['password2'],
        message: 'Les mots de passe ne correspondent pas'
      }))
    }
  })

  it('redirects to the user role path when the user defers the reset', async () => {
    const wrapper = await mountForm()

    await wrapper.findAllComponents(UButton)
      .find(button => button.text() === 'Me le rappeler plus tard')!
      .trigger('click')

    expect(mocks.getRoleRedirectPath).toHaveBeenCalledWith(UserRole.Teacher)
    expect(mocks.navigateTo).toHaveBeenCalledWith('/teacher')
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
})
