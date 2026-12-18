import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'

import PasswordForceReset from '~/components/forms/PasswordForceReset.vue'
import ResetPassword from '~/pages/auth/reset-password.vue'

const mocks = vi.hoisted(() => ({
  definePageMeta: vi.fn()
}))
mockNuxtImport('definePageMeta', () => mocks.definePageMeta)

describe('/auth/reset-password page', () => {
  it('uses the empty layout and auth middleware and renders the reset form', async () => {
    const wrapper = await mountSuspended(ResetPassword)

    expect(mocks.definePageMeta).toHaveBeenCalledWith({
      layout: 'empty',
      middleware: ['auth']
    })
    expect(wrapper.findComponent(PasswordForceReset).exists()).toBe(true)
  })
})
