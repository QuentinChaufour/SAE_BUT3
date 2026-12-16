import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InternshipPage from '~/pages/students/[studentId]/internship.vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  personnelStore: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useConnectedPersonnelStore', () => mocks.personnelStore)

const EtuListStub = {
  name: 'EtuList',
  props: ['numEtu', 'annee', 'tuteur', 'etu', 'entreprise', 'item'],
  template: '<div class="etu-list" />'
}

const UPaginationStub = {
  name: 'UPagination',
  props: ['page', 'itemsPerPage', 'total', 'showEdges', 'siblingCount'],
  emits: ['update:page', 'click'],
  template: '<button class="change-page" @click="$emit(\'update:page\', 2); $emit(\'click\')">Page 2</button>'
}

async function mountPage() {
  const wrapper = mount({
    components: { InternshipPage },
    template: '<Suspense><InternshipPage /></Suspense>'
  }, {
    global: {
      stubs: {
        EtuList: EtuListStub,
        UPagination: UPaginationStub,
        UDashboardPanel: { template: '<div><slot /></div>' },
        UDashboardNavbar: { template: '<div><slot /></div>' },
        UDashboardSidebarCollapse: { template: '<button />' },
        USeparator: { template: '<hr />' }
      }
    }
  })
  await flushPromises()
  return wrapper
}

describe('pages/students/[studentId]/internship.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.personnelStore.mockReturnValue({
      getCurrentYear: '2025-2026',
      getSelectedDepartment: { departement: { id: 7 } }
    })
  })

  it('loads the first internship page', async () => {
    mocks.fetch.mockResolvedValue({
      listStage: [{
        idStage: 1,
        Inscription: {
          annee: '2025-2026',
          Etudiant: { numEtu: 'E001', nom: 'Martin', prenom: 'Alice' }
        },
        Enseignant: { nom: 'Durand', prenom: 'Paul' },
        TuteurEntreprise: { Entreprise: { nom: 'Acme' } }
      }],
      total: 21
    })

    const wrapper = await mountPage()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/students/stages', {
      query: { page: 1, year: '2025-2026', idDepartement: 7 }
    })
    expect(wrapper.findAllComponents({ name: 'EtuList' })).toHaveLength(1)
    expect(wrapper.findComponent({ name: 'UPagination' }).props('total')).toBe(21)
  })

  it('keeps an empty page usable', async () => {
    mocks.fetch.mockResolvedValue({ listStage: [], total: 0 })
    const wrapper = await mountPage()
    expect(wrapper.findAllComponents({ name: 'EtuList' })).toHaveLength(0)
  })
})
