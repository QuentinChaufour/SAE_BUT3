import { UButton, UCheckbox, UForm, UFormField, UInput, UModal, UTextarea } from '#components'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SelectCompanyInput from '~/components/companies/SelectCompanyInput.vue'
import CreateSearchModal from '~/components/student/search/CreateSearchModal.vue'
import { mockUserSession, mountWithUApp, resetNuxtMocks, type Wrapper } from '../../../../utils/utils'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  userSession: vi.fn(),
  toast: { add: vi.fn() },
  getSelectedPromotion: vi.fn(() => ({
    idInscription: 1,
    annee: '2026-2027',
    formation: {
      nom: 'BUT2 Informatique',
      departement: 'Informatique',
      idDepartement: 7
    }
  }))
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useUserSession', () => mocks.userSession)
mockNuxtImport('useToast', () => () => mocks.toast)
mockNuxtImport('useConnectedStudentStore', () => () => ({
  getSelectedPromotion: mocks.getSelectedPromotion()
}))

const createdSearch = { idRecherche: 1, titre: 'Stage développeur', numEtu: 'o123456789' }

async function mountAndOpen() {
  const wrapper = await mountWithUApp(CreateSearchModal)
  const modal = wrapper.findComponent(UModal)

  await wrapper.findComponent({ name: 'UButton' }).trigger('click')
  await vi.waitFor(() => {
    expect(modal.props('open')).toBe(true)
    expect(wrapper.findAllComponents(UFormField).length).toBeGreaterThan(0)
  })

  return { wrapper, modal }
}

async function fillForm(wrapper: Wrapper) {
  wrapper.findComponent(SelectCompanyInput).vm.$emit('update:idEntreprise', 42)

  await wrapper.findComponent(UInput).find('input').setValue('Stage développeur')
  await wrapper.findComponent(UTextarea).find('textarea').setValue('Une description')
  wrapper.findComponent(UCheckbox).vm.$emit('update:modelValue', true)

  await nextTick()
}

describe('CreateSearchModal', () => {
  beforeEach(() => {
    resetNuxtMocks(mocks)
    mocks.fetch.mockImplementation((url: string) => {
      if (url.startsWith('/api/departments/')) {
        return Promise.resolve({ statusCode: 200, data: [] })
      }
      return Promise.resolve(createdSearch)
    })
    mockUserSession(mocks.userSession, {
      numId: 'o123456789',
      role: UserRole.Student,
      nom: 'Nom',
      prenom: 'Prénom'
    })
  })

  it('check content', async () => {
    const wrapper = await mountWithUApp(CreateSearchModal)

    const button = wrapper.findComponent({ name: 'UButton' })
    expect(button.exists()).toBe(true)
    expect(button.text()).toBe('Ajouter')

    const modal = wrapper.findComponent({ name: 'UModal' })
    expect(modal.exists()).toBe(true)
    expect(modal.props('open')).toBe(false)

    await button.trigger('click')
    await vi.waitFor(() => {
      expect(modal.props('open')).toBe(true)
      expect(wrapper.findAllComponents(UFormField).length).toBeGreaterThan(0)
    })

    const forms = wrapper.findAllComponents(UFormField)
    const nomLabels = ['Entreprise', 'Mission', 'Description', 'Domaines', 'Alternance']

    expect(forms.length).toBe(nomLabels.length)
    for (let i = 0; i < forms.length; i++) {
      expect(forms[i]!.props('label')).toBe(nomLabels[i])
    }

    const createButton = modal.findAllComponents(UButton).find(button => button.text() === 'Créer')
    expect(createButton).toBeDefined()
  })

  it('check body request', async () => {
    const { wrapper } = await mountAndOpen()

    await fillForm(wrapper)
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/students/o123456789/search', {
        method: 'POST',
        body: {
          titre: 'Stage développeur',
          description: 'Une description',
          alternance: true,
          idEntreprise: 42,
          idInscription: 1,
          tags: []
        }
      })
    })
  })

  it('check loading state', async () => {
    let resolveRequest!: (value: unknown) => void
    mocks.fetch.mockImplementation((url: string) => {
      if (url.startsWith('/api/departments/')) {
        return Promise.resolve({ statusCode: 200, data: [] })
      }
      return new Promise((resolve) => {
        resolveRequest = resolve
      })
    })
    const { wrapper, modal } = await mountAndOpen()

    const getCreateButton = () => modal.findAllComponents(UButton).find(b => b.text() === 'Créer')!
    expect(getCreateButton().props('loading')).toBe(false)

    wrapper.findComponent(UForm).vm.$emit('submit')
    await nextTick()
    expect(getCreateButton().props('loading')).toBe(true)

    resolveRequest(createdSearch)
    await vi.waitFor(() => expect(mocks.toast.add).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(modal.props('open')).toBe(false))

    await wrapper.findComponent({ name: 'UButton' }).trigger('click')
    await vi.waitFor(() => {
      expect(wrapper.findAllComponents(UFormField).length).toBe(5)
    })

    expect(getCreateButton().props('loading')).toBe(false)
  })

  it('show toast on success', async () => {
    const { wrapper, modal } = await mountAndOpen()

    await fillForm(wrapper)
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Recherche créée',
        description: 'Votre recherche a été créée avec succès.',
        color: 'success'
      })
    })
    expect(mocks.toast.add).toHaveBeenCalledTimes(1)

    const emitted = wrapper.findComponent(CreateSearchModal).emitted('created')
    expect(emitted).toHaveLength(1)
    expect(emitted![0]).toEqual([createdSearch])

    await vi.waitFor(() => expect(modal.props('open')).toBe(false))

    await wrapper.findComponent({ name: 'UButton' }).trigger('click')
    await vi.waitFor(() => {
      expect(wrapper.findAllComponents(UFormField).length).toBe(5)
    })

    expect(wrapper.findComponent(UInput).find('input').element.value).toBe('')
    expect(wrapper.findComponent(UTextarea).find('textarea').element.value).toBe('')
    expect(wrapper.findComponent(UCheckbox).find('button').attributes('aria-checked')).toBe('false')
    expect(wrapper.findComponent(SelectCompanyInput).props('idEntreprise')).toBeUndefined()
  })

  it('show error toast on failure', async () => {
    mocks.fetch.mockImplementation((url: string) => {
      if (url.startsWith('/api/departments/')) {
        return Promise.resolve({ statusCode: 200, data: [] })
      }
      return Promise.reject(new Error('Network error'))
    })

    const { wrapper, modal } = await mountAndOpen()

    await fillForm(wrapper)
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Impossible de créer votre recherche.',
        color: 'error'
      })
    })

    expect(mocks.toast.add).toHaveBeenCalledTimes(1)
    expect(wrapper.findComponent(CreateSearchModal).emitted('created')).toBeUndefined()

    expect(modal.props('open')).toBe(true)
    expect(wrapper.findComponent(UInput).find('input').element.value).toBe('Stage développeur')
    expect(wrapper.findComponent(UTextarea).find('textarea').element.value).toBe('Une description')
    expect(wrapper.findComponent(UCheckbox).find('button').attributes('aria-checked')).toBe('true')

    const createButton = modal.findAllComponents(UButton).find(b => b.text() === 'Créer')!
    expect(createButton.props('loading')).toBe(false)
  })
})
