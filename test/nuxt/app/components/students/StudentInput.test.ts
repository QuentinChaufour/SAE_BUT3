import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mountWithUApp, resetNuxtMocks, type Wrapper } from '../../../utils/utils'
import StudentInput from '~/components/students/StudentInput.vue'

const mocks = vi.hoisted(() => ({
  lazyFetch: vi.fn(),
  execute: vi.fn()
}))
mockNuxtImport('useLazyFetch', () => mocks.lazyFetch)

const students = ref<{ numEtu: string, nom: string, prenom: string, email: string | null, existing: boolean }[] | undefined>([])

describe('StudentInput', () => {
  let wrapper: Wrapper

  beforeEach(() => {
    wrapper?.unmount()
    resetNuxtMocks({})
    vi.useRealTimers()

    students.value = []

    mocks.lazyFetch.mockReset()
    mocks.execute.mockReset()
    mocks.lazyFetch.mockReturnValue({
      data: students,
      execute: mocks.execute
    })
  })

  it('maps API records to existing student options', async () => {
    wrapper = await mountWithUApp(StudentInput)
    const transform = mocks.lazyFetch.mock.calls[0]?.[1].transform

    expect(transform([{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null
    }])).toEqual([{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null,
      existing: true
    }])
  })

  it('uses an empty list when the lazy fetch has no data', async () => {
    students.value = undefined
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    input.vm.$emit('update:searchTerm', 'o123')
    await nextTick()

    expect(input.props('items')).toEqual([])
  })

  it('debounces non-empty searches and maps results to menu items', async () => {
    students.value = [{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: true
    }]

    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    vi.useFakeTimers()
    input.vm.$emit('update:searchTerm', 'o12345678')
    await nextTick()
    expect(mocks.execute).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    expect(mocks.execute).toHaveBeenCalledOnce()
    expect(input.props('items')).toEqual(students.value)
  })

  it('does not execute a search containing only whitespace', async () => {
    students.value = [{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null,
      existing: true
    }]

    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    vi.useFakeTimers()
    input.vm.$emit('update:searchTerm', '   ')
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()

    expect(mocks.execute).not.toHaveBeenCalled()
    expect(input.props('items')).toEqual([])
  })

  it('renders student numbers and names in search results', async () => {
    students.value = [{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null,
      existing: true
    }]
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })

    await input.get('button[aria-label="Show options"]').trigger('click')
    input.vm.$emit('update:searchTerm', 'E')
    await nextTick()

    expect(document.body.textContent).toContain('o123456789')
    expect(document.body.textContent).toContain('Jean Dupont')
  })

  it('updates the model and emits the selected existing student', async () => {
    const student = {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: true
    }
    students.value = [student]
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(StudentInput)

    input.vm.$emit('update:modelValue', student)
    await nextTick()

    expect(component.emitted('update:modelValue')?.at(-1)).toEqual(['o123456789'])
    expect(component.emitted('select')?.at(-1)).toEqual([student])
  })

  it('creates a new student from a trimmed number and closes the menu', async () => {
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(StudentInput)

    input.vm.$emit('update:open', true)
    input.vm.$emit('create', '  E999  ')
    await nextTick()

    const createdStudent = {
      numEtu: 'E999',
      nom: '',
      prenom: '',
      email: null,
      existing: false
    }
    expect(component.emitted('update:modelValue')?.at(-1)).toEqual(['E999'])
    expect(component.emitted('select')?.at(-1)).toEqual([createdStudent])
    expect(input.props('open')).toBe(false)
    expect(input.props('items')).toEqual([createdStudent])
  })

  it('does not create a student from an empty number', async () => {
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(StudentInput)

    input.vm.$emit('create', '   ')
    await nextTick()

    expect(component.emitted('update:modelValue')).toBeUndefined()
    expect(component.emitted('select')).toBeUndefined()
  })

  it('clears the model and emits null when the selection is cleared', async () => {
    const student = {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null,
      existing: true
    }
    students.value = [student]
    wrapper = await mountWithUApp(StudentInput)
    const input = wrapper.findComponent({ name: 'UInputMenu' })
    const component = wrapper.findComponent(StudentInput)

    input.vm.$emit('update:modelValue', student)
    await nextTick()
    input.vm.$emit('update:modelValue', null)
    await nextTick()

    expect(component.emitted('update:modelValue')?.at(-1)).toEqual([''])
    expect(component.emitted('select')?.at(-1)).toEqual([null])
  })
})
