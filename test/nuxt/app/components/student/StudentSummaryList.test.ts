import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import StudentSummaryList from '~/components/student/StudentSummaryList.vue'
import { withUApp } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  navigateTo: vi.fn(),
  colorMode: { value: 'light' }
}))

mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useColorMode', () => () => mocks.colorMode)
mockNuxtImport('navigateTo', () => mocks.navigateTo)

const DataTableStub = defineComponent({
  name: 'DataTable',
  props: ['data', 'columns', 'searchFields', 'searchPlaceholder', 'pageSize', 'selectable'],
  emits: ['selected'],
  setup(props, { emit }) {
    return () => h('div', [
      h('p', `${(props.data as unknown[]).length} étudiants`),
      h('button', {
        'data-testid': 'select-student',
        onClick: () => emit('selected', (props.data as { numEtu: string }[])[0])
      }, 'Sélectionner')
    ])
  }
})

describe('StudentSummaryList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches the summary with year and department filters', async () => {
    mocks.useFetch.mockReturnValue({
      data: ref([{
        numEtu: 'o123456789',
        nom: 'Martin',
        prenom: 'Alice',
        promotion: 'BUT3',
        statusRecherche: 'Entretien',
        nbCandidatures: 2
      }])
    })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })

    const [url, options] = mocks.useFetch.mock.calls[0] as [string, {
      method: string
      query: { year: string, departementId: number }
    }]
    expect(url).toBe('/api/students/searches/summary')
    expect(options).toEqual({
      method: 'GET',
      query: {
        year: '2025-2026',
        departementId: 7
      }
    })
    expect(wrapper.text()).toContain('1 étudiants')
  })

  it('navigates to the selected student', async () => {
    mocks.useFetch.mockReturnValue({
      data: ref([{
        numEtu: 'o123456789',
        nom: 'Martin',
        prenom: 'Alice',
        promotion: 'BUT3',
        statusRecherche: 'Entretien',
        nbCandidatures: 1
      }])
    })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })

    await wrapper.find('[data-testid="select-student"]').trigger('click')
    expect(mocks.navigateTo).toHaveBeenCalledWith('/students/o123456789')
  })

  it('shows an empty state when fetch data is unavailable', async () => {
    mocks.useFetch.mockReturnValue({ data: ref(null) })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })

    expect(wrapper.text()).toContain('Aucun étudiant trouvé.')
  })

  it('exposes search fields covering all visible student values', async () => {
    mocks.useFetch.mockReturnValue({ data: ref([]) })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })
    const vm = wrapper.findComponent(StudentSummaryList).vm as unknown as {
      searchFields: (student: {
        numEtu: string
        nom: string
        prenom: string
        promotion: string
        statusRecherche: string
        nbCandidatures: number
      }) => string[]
    }

    expect(vm.searchFields({
      numEtu: 'o123456789',
      nom: 'Martin',
      prenom: 'Alice',
      promotion: 'BUT3',
      statusRecherche: 'Entretien',
      nbCandidatures: 2
    })).toEqual(['o123456789', 'Martin', 'Alice', 'BUT3', 'Entretien', '2'])
  })
})
