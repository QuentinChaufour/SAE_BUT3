import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Dashboard from '~/pages/dashboard.vue'

type ApiClassData = {
  name: string | null
  etudiants: number
  stages: number
  alternance: boolean
}

type ApiSoutenanceData = {
  name: string | null
  alternance: boolean
  stages: number
  soutenances: number
}

const mocks = vi.hoisted(() => ({
  lazyFetch: vi.fn(),
  store: {
    getSelectedDepartment: { departement: { id: 1 } },
    getCurrentYear: '2025-2026'
  }
}))

mockNuxtImport('useLazyFetch', () => mocks.lazyFetch)
mockNuxtImport('useConnectedPersonnelStore', () => () => mocks.store)

const ClassCardStub = {
  name: 'ClassCard',
  props: ['className', 'alternance', 'nbEtudiants', 'nbStages'],
  template: '<div />'
}

const SoutenanceCardStub = {
  name: 'SoutenanceCard',
  props: ['className', 'alternance', 'stages', 'soutenances'],
  template: '<div />'
}

const TableSoutenancesStub = {
  name: 'TableSoutenances',
  props: ['departementId', 'currentYear'],
  template: '<div />'
}

const stubs = {
  ClassCard: ClassCardStub,
  SoutenanceCard: SoutenanceCardStub,
  TableSoutenances: TableSoutenancesStub,
  UDashboardPanel: { template: '<div><slot name="body" /><slot name="header" /></div>' },
  UDashboardNavbar: { template: '<div><slot name="leading" /></div>' },
  UDashboardSidebarCollapse: { template: '<button />' },
  UCard: { template: '<div><slot /></div>' }
}

function mountDashboard() {
  return mountSuspended(Dashboard, {
    global: { stubs }
  })
}

describe('secretariat/dashboard.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.lazyFetch.mockImplementation((url: string) => {
      if (url === '/api/classes/summary/stages') {
        return {
          data: ref([
            {
              name: 'Informatique',
              etudiants: 24,
              stages: 18,
              alternance: false
            },
            {
              name: null,
              etudiants: 12,
              stages: 10,
              alternance: true
            }
          ]),
          pending: ref(false),
          error: ref(undefined)
        }
      }

      return {
        data: ref([
          {
            name: 'Informatique',
            alternance: false,
            stages: 18,
            soutenances: 15
          },
          {
            name: null,
            alternance: true,
            stages: 10,
            soutenances: 8
          }
        ]),
        pending: ref(false),
        error: ref(undefined)
      }
    })
  })

  it('loads dashboard data for department 1 and renders the cards', async () => {
    const wrapper = await mountDashboard()

    expect(mocks.lazyFetch.mock.calls[0]?.[0]).toBe('/api/classes/summary/stages')
    expect(mocks.lazyFetch.mock.calls[0]?.[1]).toMatchObject({
      query: { idDepartement: 1, currentYear: '2025-2026' }
    })
    expect(mocks.lazyFetch.mock.calls[1]?.[0]).toBe('/api/classes/summary/soutenances')
    expect(mocks.lazyFetch.mock.calls[1]?.[1]).toMatchObject({
      query: { idDepartement: 1, currentYear: '2025-2026' }
    })

    const classCards = wrapper.findAllComponents({ name: 'ClassCard' })
    expect(classCards).toHaveLength(2)
    expect(classCards[0]?.props()).toMatchObject({
      className: 'Informatique',
      alternance: false,
      nbEtudiants: 24,
      nbStages: 18
    })
    expect(classCards[1]?.props('className')).toBe('Formation sans nom')

    const soutenanceCards = wrapper.findAllComponents({ name: 'SoutenanceCard' })
    expect(soutenanceCards).toHaveLength(2)
    expect(soutenanceCards[0]?.props()).toMatchObject({
      className: 'Informatique',
      alternance: false,
      stages: 18,
      soutenances: 15
    })
    expect(soutenanceCards[1]?.props('className')).toBe('Formation sans nom')

    const table = wrapper.findComponent({ name: 'TableSoutenances' })
    expect(table.props('departementId')).toBe(1)
    expect(table.props('currentYear')).toBe('2025-2026')
  })

  it('shows loading while requests are pending and uses fallback labels for null names', async () => {
    const pending = ref(true)
    const classesData = ref<ApiClassData[]>([])
    const soutenancesData = ref<ApiSoutenanceData[]>([])
    mocks.lazyFetch.mockImplementation((url: string) => ({
      data: url === '/api/classes/summary/stages' ? classesData : soutenancesData,
      pending,
      error: ref(undefined)
    }))

    const wrapper = await mountDashboard()

    expect(mocks.lazyFetch).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[role="status"]').text()).toContain('Chargement du tableau de bord')

    classesData.value = [{
      name: null,
      etudiants: 1,
      stages: 1,
      alternance: false
    }]
    soutenancesData.value = [{
      name: null,
      alternance: false,
      stages: 1,
      soutenances: 1
    }]
    pending.value = false
    await flushPromises()

    expect(wrapper.findComponent({ name: 'ClassCard' }).props('className')).toBe('Formation sans nom')
    expect(wrapper.findComponent({ name: 'SoutenanceCard' }).props('className')).toBe('Formation sans nom')
  })
})
