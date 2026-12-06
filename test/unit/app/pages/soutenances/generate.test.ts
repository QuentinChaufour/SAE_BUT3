import { mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import UserRole from '~~/shared/types/role'
import Generate from '~/pages/soutenances/generate.vue'

const mocks = vi.hoisted(() => ({
  definePageMeta: vi.fn()
}))

mockNuxtImport('definePageMeta', () => mocks.definePageMeta)

const stubs = {
  UDashboardPanel: { template: '<main><slot /></main>' },
  UDashboardNavbar: {
    props: ['title'],
    template: '<header><slot name="leading" /><h1>{{ title }}</h1></header>'
  },
  UDashboardSidebarCollapse: { template: '<button type="button" />' },
  UCard: { template: '<section><slot /></section>' },
  UTabs: {
    props: ['items'],
    data() {
      return { activeSlot: this.items[0]?.slot }
    },
    template: `
      <div data-testid="tabs">
        <button
          v-for="item in items"
          :key="item.slot"
          type="button"
          @click="activeSlot = item.slot"
        >
          {{ item.label }}
        </button>
        <slot :name="activeSlot" />
      </div>
    `
  },
  UFormField: {
    props: ['label', 'name'],
    template: `
      <div :data-field="name">
        <label>{{ label }}</label>
        <slot />
      </div>
    `
  },
  UInput: {
    props: ['modelValue', 'type', 'min', 'step'],
    emits: ['update:modelValue'],
    template: `
      <input
        :type="type"
        :value="modelValue"
        :min="min"
        :step="step"
        @input="$emit('update:modelValue', $event.target.value)"
      >
    `
  }
}

describe('generate.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function mountGenerate() {
    return mount(Generate, {
      global: { stubs }
    })
  }

  it('sets secretary access metadata and shows the period form by default', () => {
    const wrapper = mountGenerate()

    expect(mocks.definePageMeta).toHaveBeenCalledWith({
      middleware: ['auth', 'role'],
      role: UserRole.Secretary
    })
    expect(wrapper.get('h1').text()).toBe('Création des soutenances')
    expect(wrapper.get('[data-testid="tabs"] button:nth-of-type(1)').text()).toBe('Sur une période')
    expect(wrapper.get('[data-field="start"] label').text()).toBe('Date de début')
    expect(wrapper.get('[data-field="end"] label').text()).toBe('Date de fin')
    expect(wrapper.get('[data-field="start"] input').attributes('type')).toBe('date')
    expect(wrapper.get('[data-field="duree_creneau"] input').element.value).toBe('30')
    expect(wrapper.get('[data-field="duree_soutenance"] input').element.value).toBe('20')
    expect(wrapper.find('[data-field="day"]').exists()).toBe(false)
  })

  it('keeps dates independent and shares duration values between tabs', async () => {
    const wrapper = mountGenerate()

    await wrapper.get('[data-field="start"] input').setValue('2026-12-01')
    await wrapper.get('[data-field="end"] input').setValue('2026-12-03')
    await wrapper.get('[data-field="duree_creneau"] input').setValue('60')
    await wrapper.get('[data-field="duree_soutenance"] input').setValue('40')

    await wrapper.get('[data-testid="tabs"] button:nth-of-type(2)').trigger('click')

    const dayInput = wrapper.get('[data-field="day"] input')
    const slotDurationInput = wrapper.get('[data-field="duree_creneau"] input')
    const presentationDurationInput = wrapper.get('[data-field="duree_soutenance"] input')

    expect(slotDurationInput.element.value).toBe('60')
    expect(presentationDurationInput.element.value).toBe('40')

    await dayInput.setValue('2026-12-02')
    await slotDurationInput.setValue('45')
    await presentationDurationInput.setValue('30')

    expect(dayInput.element.value).toBe('2026-12-02')
    expect(slotDurationInput.element.value).toBe('45')
    expect(presentationDurationInput.element.value).toBe('30')

    await wrapper.get('[data-testid="tabs"] button:nth-of-type(1)').trigger('click')

    expect(wrapper.get('[data-field="start"] input').element.value).toBe('2026-12-01')
    expect(wrapper.get('[data-field="end"] input').element.value).toBe('2026-12-03')
    expect(wrapper.get('[data-field="duree_creneau"] input').element.value).toBe('45')
    expect(wrapper.get('[data-field="duree_soutenance"] input').element.value).toBe('30')

    await wrapper.get('[data-testid="tabs"] button:nth-of-type(2)').trigger('click')
    expect(wrapper.get('[data-field="day"] input').element.value).toBe('2026-12-02')
  })
})
