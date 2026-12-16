import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EtudiantDetails from '~/pages/students/[studentId]/index.vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  useFetch: vi.fn(),
  route: vi.fn(),
  personnelStore: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useRoute', () => mocks.route)
mockNuxtImport('useConnectedPersonnelStore', () => mocks.personnelStore)

async function mountPage() {
  const wrapper = mount({
    components: { EtudiantDetails },
    template: '<Suspense><EtudiantDetails /></Suspense>'
  }, {
    global: {
      stubs: {
        UDashboardPanel: { template: '<div><slot /></div>' },
        UDashboardNavbar: { template: '<div><slot /></div>' },
        UDashboardSidebarCollapse: { template: '<button />' },
        UAvatar: { template: '<div />' },
        UButton: { template: '<button><slot /></button>' },
        UTabs: { template: '<div><slot name="stage" /><slot name="soutenance" /></div>' },
        UFormField: { template: '<div><slot /></div>' },
        UInput: { props: ['modelValue'], template: '<input :value="modelValue" />' },
        StudentSearchTable: { template: '<div class="search-table" />' }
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
      data: { value: { numEtu: 'E001', idInscription: 1 } }
    })
  })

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
  })

  it('handles an empty stage response', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [] })
    const wrapper = await mountPage()
    expect(wrapper.find('.search-table').exists()).toBe(true)
    expect(mocks.fetch).toHaveBeenCalled()
  })
})
