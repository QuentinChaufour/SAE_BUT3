import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mountWithUApp, resetNuxtMocks, type Wrapper } from '../../../../utils/utils'
import FormationInput from '~/components/departments/formations/FormationInput.vue'

const mocks = vi.hoisted(() => ({ useFetch: vi.fn() }))
mockNuxtImport('useFetch', () => mocks.useFetch)

const formations = [
  { idFormation: 1, nomFormation: 'BUT Informatique 1' },
  { idFormation: 2, nomFormation: 'BUT Informatique 2' }
]

describe('FormationInput', () => {
  let wrapper: Wrapper

  beforeEach(() => {
    wrapper?.unmount()
    resetNuxtMocks({})
    mocks.useFetch.mockReset()
    mocks.useFetch.mockReturnValue({ data: ref(formations) })
  })

  it('fetches formations for the given department', async () => {
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })

    expect(mocks.useFetch).toHaveBeenCalledOnce()
    expect(mocks.useFetch.mock.calls[0]?.slice(0, 2)).toEqual([
      '/api/departments/42/formations',
      { method: 'GET' }
    ])
  })

  it('shows formation names in the menu options', async () => {
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    await input.get('button[aria-label="Show options"]').trigger('click')
    await nextTick()

    expect(document.body.textContent).toContain('BUT Informatique 1')
    expect(document.body.textContent).toContain('BUT Informatique 2')
  })

  it('shows a message when there are no formations', async () => {
    mocks.useFetch.mockReturnValue({ data: ref([]) })
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    await input.get('button[aria-label="Show options"]').trigger('click')
    await nextTick()

    expect(document.body.textContent).toContain('Aucune formation trouvée.')
  })

  it('emits the selected formation when its id is selected', async () => {
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(FormationInput)

    input.vm.$emit('update:modelValue', formations[0]!.idFormation)
    await nextTick()

    expect(component.emitted('update:modelValue')?.at(-1)).toEqual([1])
    expect(component.emitted('select')?.at(-1)).toEqual([formations[0]])
  })

  it('emits null when the selected id is unknown', async () => {
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(FormationInput)

    input.vm.$emit('update:modelValue', 999)
    await nextTick()

    expect(component.emitted('select')?.at(-1)).toEqual([null])
  })

  it('emits null when the selection is cleared', async () => {
    wrapper = await mountWithUApp(FormationInput, { departmentId: 42 })
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(FormationInput)

    input.vm.$emit('update:modelValue', undefined)
    await nextTick()

    expect(component.emitted('select')?.at(-1)).toEqual([null])
  })
})
