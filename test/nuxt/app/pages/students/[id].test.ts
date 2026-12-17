import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import EtudiantDetails from '~/pages/students/[studentId]/index.vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  useFetch: vi.fn(),
  route: vi.fn(),
  personnelStore: vi.fn(),
  navigateTo: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useRoute', () => mocks.route)
mockNuxtImport('useConnectedPersonnelStore', () => mocks.personnelStore)
mockNuxtImport('navigateTo', () => mocks.navigateTo)

async function mountPage(errorHandler?: (error: unknown) => void) {
  const wrapper = mount({
    components: { EtudiantDetails },
    template: '<Suspense><EtudiantDetails /></Suspense>'
  }, {
    global: {
      config: errorHandler
        ? {
            errorHandler: error => errorHandler(error)
          }
        : {},
      stubs: {
        UDashboardPanel: { template: '<div><slot /></div>' },
        UDashboardNavbar: { template: '<div><slot /></div>' },
        UDashboardSidebarCollapse: { template: '<button />' },
        UAvatar: { template: '<div />' },
        UButton: { template: '<button><slot /></button>' },
        UTabs: { template: '<div><slot name="stage" /><slot name="soutenance" /></div>' },
        UFormField: { template: '<div><slot /></div>' },
        UInput: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />'
        },
        StudentSearchTable: {
          emits: ['selected'],
          template: '<button class="search-table" @click="$emit(\'selected\', { idRecherche: 9 })" />'
        }
      }
    }
  })
  await flushPromises()
  return wrapper
}

describe('pages/students/[studentId]/index.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.route.mockReturnValue({ params: { studentId: 'E001' } })
    mocks.personnelStore.mockReturnValue({
      getSelectedDepartment: { departement: { id: 1 } },
      getCurrentYear: '2025-2026'
    })
    mocks.useFetch.mockReturnValue({
      data: ref({ numEtu: 'E001', idInscription: 1 })
    })
  })

  afterEach(() => vi.restoreAllMocks())

  it('loads the requested student stage and search page', async () => {
    mocks.fetch.mockResolvedValue({
      leStage: [{
        titre: 'Stage développeur',
        description: 'Description du stage',
        Etudiant: { prenom: 'Alice', nom: 'Martin' },
        TuteurEntreprise: { nom: 'Dupont', prenom: 'Jean' }
      }]
    })

    const wrapper = await mountPage()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/students/E001/stage', {
      query: { idDepartement: 1, currentYear: '2025-2026' }
    })
    expect(wrapper.find('.search-table').exists()).toBe(true)
    expect(wrapper.text()).toContain('Tuteur universitaire non défini')

    const table = wrapper.find('.search-table')
    await table.trigger('click')
    expect(mocks.navigateTo).toHaveBeenCalledWith('/students/E001/search/9')

    const inputs = wrapper.findAll('input')
    await inputs[0]!.setValue('Titre modifié')
    await inputs[1]!.setValue('Description modifiée')
    await inputs[2]!.setValue('12 semaines')
    await inputs[3]!.setValue('Mme Martin')
    expect(inputs.map(input => (input.element as HTMLInputElement).value)).toEqual([
      'Titre modifié',
      'Description modifiée',
      '12 semaines',
      'Mme Martin'
    ])
  })

  it('handles an empty stage response', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [] })
    const wrapper = await mountPage()
    expect(wrapper.find('.search-table').exists()).toBe(true)
    expect(mocks.fetch).toHaveBeenCalled()
  })

  it.each([
    { studentId: ['E002'], expectedNumEtu: 'E002' },
    { studentId: [], expectedNumEtu: '' },
    { studentId: undefined, expectedNumEtu: '' }
  ])('normalizes route parameter %#', async ({ studentId, expectedNumEtu }) => {
    mocks.route.mockReturnValue({ params: { studentId } })
    mocks.fetch.mockResolvedValue({ leStage: [] })

    await mountPage()

    expect(mocks.fetch).toHaveBeenCalledWith(`/api/students/${expectedNumEtu}/stage`, {
      query: { idDepartement: 1, currentYear: '2025-2026' }
    })
  })

  it('logs a failed stage request and still renders the page', async () => {
    const fetchError = new Error('Stage request failed')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.fetch.mockRejectedValue(fetchError)
    mocks.useFetch.mockReturnValue({
      data: ref({ numEtu: 'E001', idInscription: 1 })
    })

    const wrapper = await mountPage()

    expect(consoleError).toHaveBeenCalledWith(fetchError)
    expect(wrapper.find('.search-table').exists()).toBe(true)
  })

  it('raises not found when the student response is empty', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [] })
    mocks.useFetch.mockReturnValue({ data: ref(null) })
    const errorHandler = vi.fn()

    await mountPage(errorHandler)

    expect(errorHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        statusMessage: 'Student not found'
      })
    )
  })

  it('shows the assigned university tutor', async () => {
    mocks.fetch.mockResolvedValue({
      leStage: [{
        numEnseignant: 'T001',
        Etudiant: { prenom: 'Alice', nom: 'Martin' },
        TuteurEntreprise: { nom: 'Dupont', prenom: 'Jean' },
        Enseignant: { prenom: 'Paul', nom: 'Durand' }
      }]
    })

    const wrapper = await mountPage()

    expect(wrapper.text()).toContain('Tuteur universitaire')
    expect(wrapper.text()).toContain('P. Durand')
    expect(wrapper.text()).not.toContain('Tuteur universitaire non défini')
  })
})
