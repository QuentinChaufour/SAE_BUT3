import { UAlert, UButton, UForm, UFormField, UInput, UModal, UTooltip } from '#components'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { FetchError } from 'ofetch'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import AddStudentModal from '~/components/students/AddStudentModal.vue'
import FormationInput from '~/components/departments/formations/FormationInput.vue'
import StudentInput from '~/components/students/StudentInput.vue'
import { mountWithUApp, resetNuxtMocks, type Wrapper } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  useFetch: vi.fn(),
  useLazyFetch: vi.fn(),
  toast: { add: vi.fn() },
  store: { getSelectedDepartment: { departement: { id: 42 } } }
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useLazyFetch', () => mocks.useLazyFetch)
mockNuxtImport('useToast', () => () => mocks.toast)
mockNuxtImport('useConnectedPersonnelStore', () => () => mocks.store)

let wrapper: Wrapper | undefined

async function mountModal(open = true) {
  wrapper = await mountWithUApp(AddStudentModal, { open })
  return {
    wrapper,
    modal: wrapper.findComponent(UModal)
  }
}

function selectStudent(
  wrapper: Wrapper,
  student: {
    numEtu: string
    nom: string
    prenom: string
    email: string | null
    existing: boolean
  } | null
) {
  wrapper.findComponent(StudentInput)
    .findComponent({ name: 'UInputMenu' })
    .vm.$emit('update:modelValue', student)
}

describe('AddStudentModal', () => {
  beforeEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
    resetNuxtMocks(mocks)
    mocks.useFetch.mockReset().mockReturnValue({
      data: ref([{ idFormation: 7, nomFormation: 'BUT3 Informatique' }])
    })
    mocks.useLazyFetch.mockReset().mockReturnValue({
      data: ref([]),
      execute: vi.fn()
    })
  })

  it('renders the student form and disables submission while invalid', async () => {
    const { wrapper, modal } = await mountModal()

    expect(modal.props('open')).toBe(true)
    expect(modal.props('title')).toBe('Ajout d\'un étudiant')
    expect(wrapper.findAllComponents(UFormField).map(field => field.props('label'))).toEqual([
      'Formation',
      'Numéro étudiant',
      'Nom',
      'Prénom',
      'Email'
    ])
    expect(wrapper.findComponent(FormationInput).props('departmentId')).toBe(42)

    const button = modal.findAllComponents(UButton).find(item => item.props('type') === 'submit')!
    expect(button.props('disabled')).toBe(true)
    expect(modal.findComponent(UTooltip).props('text')).toBeTruthy()
  })

  it('locks existing student information and restores editable fields for a new student', async () => {
    const { wrapper } = await mountModal()

    selectStudent(wrapper, {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: true
    })
    await nextTick()

    expect(wrapper.findComponent(UAlert).props('description')).toBe(
      'Cet étudiant existe déjà, ses informations ne peuvent pas être modifiées depuis ce formulaire.'
    )
    let inputs = wrapper.findAllComponents(UInput)
    expect(inputs.map(input => input.find('input').element.value)).toEqual(['Dupont', 'Jean', 'jean@example.test'])
    expect((inputs[0]!.find('input').element as HTMLInputElement).disabled).toBe(true)
    expect((inputs[1]!.find('input').element as HTMLInputElement).disabled).toBe(true)
    expect((inputs[2]!.find('input').element as HTMLInputElement).disabled).toBe(true)

    selectStudent(wrapper, {
      numEtu: 'o99999999',
      nom: '',
      prenom: '',
      email: null,
      existing: false
    })
    await nextTick()

    expect(wrapper.findComponent(UAlert).exists()).toBe(false)
    inputs = wrapper.findAllComponents(UInput)
    expect((inputs[0]!.find('input').element as HTMLInputElement).disabled).toBe(false)
    expect((inputs[1]!.find('input').element as HTMLInputElement).disabled).toBe(false)
    expect((inputs[2]!.find('input').element as HTMLInputElement).disabled).toBe(false)
  })

  it('clears student fields when selection is removed', async () => {
    const { wrapper } = await mountModal()
    selectStudent(wrapper, {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: true
    })
    await nextTick()

    selectStudent(wrapper, null)
    await nextTick()

    expect(wrapper.findComponent(UAlert).exists()).toBe(false)
    expect(wrapper.findAllComponents(UInput).map(input => input.find('input').element.value)).toEqual(['', '', ''])
  })

  it('updates the form state when the editable fields are changed', async () => {
    const { wrapper } = await mountModal()
    const inputs = wrapper.findAllComponents(UInput)

    await inputs[0]!.find('input').setValue('Martin')
    await inputs[1]!.find('input').setValue('Alice')
    await inputs[2]!.find('input').setValue('alice@example.test')
    await nextTick()

    expect(inputs.map(input => input.find('input').element.value)).toEqual([
      'Martin',
      'Alice',
      'alice@example.test'
    ])
  })

  it('resets the form when the modal is reopened', async () => {
    const { wrapper, modal } = await mountModal()
    selectStudent(wrapper, {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: true
    })
    await nextTick()

    modal.vm.$emit('update:open', false)
    await nextTick()
    modal.vm.$emit('update:open', true)
    await nextTick()

    expect(wrapper.findComponent(UAlert).exists()).toBe(false)
    expect(wrapper.findAllComponents(UInput).map(input => input.find('input').element.value)).toEqual(['', '', ''])
  })

  it('submits the student, emits created, shows a toast, and closes the modal', async () => {
    mocks.fetch.mockResolvedValueOnce(undefined)
    const { wrapper, modal } = await mountModal()
    wrapper.findComponent(FormationInput)
      .findComponent({ name: 'UInputMenu' })
      .vm.$emit('update:modelValue', 7)
    selectStudent(wrapper, {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test',
      existing: false
    })
    await nextTick()

    wrapper.findComponent(UForm).vm.$emit('submit', {
      data: {
        numEtu: 'o123456789',
        nom: 'Dupont',
        prenom: 'Jean',
        email: 'jean@example.test',
        idFormation: 7
      }
    })

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/students', {
        method: 'POST',
        body: {
          numEtu: 'o123456789',
          nom: 'Dupont',
          prenom: 'Jean',
          email: 'jean@example.test',
          idFormation: 7
        }
      })
      expect(modal.props('open')).toBe(false)
    })

    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Étudiant ajouté',
      description: 'Jean Dupont a été ajouté au département.\nLe mot de passe par défaut est son numéro étudiant.',
      color: 'success',
      duration: 10_000
    })
    expect(wrapper.findComponent(AddStudentModal).emitted('created')?.at(-1)).toEqual([{
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean@example.test'
    }])
  })

  it('sends an empty email as null', async () => {
    mocks.fetch.mockResolvedValueOnce(undefined)
    const { wrapper } = await mountModal()

    wrapper.findComponent(FormationInput)
      .findComponent({ name: 'UInputMenu' })
      .vm.$emit('update:modelValue', 7)
    selectStudent(wrapper, {
      numEtu: 'o123456789',
      nom: 'Dupont',
      prenom: 'Jean',
      email: null,
      existing: false
    })
    await nextTick()

    wrapper.findComponent(UForm).vm.$emit('submit', {
      data: { numEtu: 'o123456789', nom: 'Dupont', prenom: 'Jean', email: '', idFormation: 7 }
    })

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/students', {
        method: 'POST',
        body: { numEtu: 'o123456789', nom: 'Dupont', prenom: 'Jean', email: null, idFormation: 7 }
      })
    })
  })

  it('shows a conflict message when the student already exists', async () => {
    const conflictError = new FetchError('Conflict')
    conflictError.response = { status: 409 } as unknown as FetchError['response']
    mocks.fetch.mockRejectedValueOnce(conflictError)
    const { wrapper, modal } = await mountModal()
    wrapper.findComponent(UForm).vm.$emit('submit', {
      data: { numEtu: 'o123456789', nom: 'Dupont', prenom: 'Jean', email: '', idFormation: 7 }
    })

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Cet étudiant existe déjà dans la formation sélectionnée pour cette année.',
        color: 'error'
      })
    })

    expect(wrapper.findComponent(AddStudentModal).emitted('created')).toBeUndefined()
    expect(modal.props('open')).toBe(true)
    expect(modal.findAllComponents(UButton).find(item => item.props('type') === 'submit')!.props('loading')).toBe(false)
  })

  it('shows a generic error message when the request fails', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Network error'))

    const { wrapper } = await mountModal()
    wrapper.findComponent(UForm).vm.$emit('submit', {
      data: { numEtu: 'o123456789', nom: 'Dupont', prenom: 'Jean', email: '', idFormation: 7 }
    })

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Une erreur est survenue lors de l\'ajout de l\'étudiant.',
        color: 'error'
      })
    })
    expect(wrapper.findComponent(AddStudentModal).emitted('created')).toBeUndefined()
  })
})
