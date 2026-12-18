import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DataTable from '~/components/common/DataTable.vue'
import StudentSummaryList from '~/components/student/StudentSummaryList.vue'
import { withUApp } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  navigateTo: vi.fn(),
  $fetch: vi.fn(),
  colorMode: { value: 'light' }
}))

mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('useColorMode', () => () => mocks.colorMode)
mockNuxtImport('navigateTo', () => mocks.navigateTo)
mockNuxtImport('$fetch', () => mocks.$fetch)

const DataTableStub = defineComponent({
  name: 'DataTable',
  props: ['data', 'columns', 'searchFields', 'searchPlaceholder', 'pageSize', 'selectable', 'pinned', 'meta'],
  emits: ['selected', 'pinned', 'unpinned'],
  setup(props, { emit }) {
    return () => h('div', [
      h('p', `${(props.data as unknown[]).length} étudiants`),
      h('button', {
        'data-testid': 'select-student',
        'onClick': () => emit('selected', (props.data as { numEtu: string }[])[0])
      }, 'Sélectionner'),
      h('button', {
        'data-testid': 'pin-student',
        'onClick': () => emit('pinned', (props.data as { numEtu: string }[])[0])
      }, 'Ajouter aux favoris'),
      h('button', {
        'data-testid': 'unpin-student',
        'onClick': () => emit('unpinned', (props.data as { numEtu: string }[])[0])
      }, 'Retirer des favoris')
    ])
  }
})

const students = [
  {
    numEtu: 'o123456789',
    nom: 'Martin',
    prenom: 'Alice',
    promotion: 'BUT3',
    statusRecherche: 'Entretien',
    nbCandidatures: 2
  },
  {
    numEtu: 'o987654321',
    nom: 'Durand',
    prenom: 'Bob',
    promotion: 'BUT2',
    statusRecherche: 'Accepte',
    nbCandidatures: 1
  }
]

const InteractiveUTableStub = defineComponent({
  name: 'UTable',
  props: ['data', 'rowPinning'],
  emits: ['select', 'update:rowPinning'],
  setup(props, { emit, expose }) {
    expose({
      tableApi: {
        getRow: (rowId: string) => {
          const original = (props.data as typeof students)[Number(rowId)]
          return original ? { original } : undefined
        },
        getState: () => ({ pagination: { pageIndex: 0, pageSize: 10 } }),
        getFilteredRowModel: () => ({ rows: props.data as typeof students })
      }
    })

    return () => h('div', [
      h('button', {
        'data-testid': 'pin-row',
        'onClick': () => emit('update:rowPinning', { top: ['1', '0'], bottom: [] })
      }, 'Pin'),
      h('button', {
        'data-testid': 'unpin-row',
        'onClick': () => emit('update:rowPinning', { top: ['0'], bottom: [] })
      }, 'Unpin'),
      h('button', {
        'data-testid': 'invalid-row-pinning',
        'onClick': () => emit('update:rowPinning', undefined)
      }, 'Invalid pinning'),
      h('button', {
        'data-testid': 'select-row',
        'onClick': () => emit('select', new Event('select'), {
          original: (props.data as typeof students)[0]
        })
      }, 'Select')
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

  it('loads favorite students and pins only matching search results', async () => {
    mocks.useFetch
      .mockReturnValueOnce({ data: ref(students) })
      .mockReturnValueOnce({ data: ref([{ numEtu: 'o987654321' }, { numEtu: 'missing' }]) })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7,
      hasFavorites: true,
      teacherId: 'teacher-42'
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })
    const table = wrapper.findComponent(DataTableStub)
    const columns = table.props('columns') as { id?: string }[]

    expect(mocks.useFetch.mock.calls[1]?.slice(0, 2)).toEqual(['/api/teachers/teacher-42/followed', {
      method: 'GET',
      query: { year: '2025-2026' }
    }])
    expect(table.props('pinned')).toEqual([1])
    expect(columns[0]?.id).toBe('pin')
    expect(table.props('meta')).toBeDefined()
  })

  it('adds and removes favorites through the table events', async () => {
    mocks.useFetch
      .mockReturnValueOnce({ data: ref(students) })
      .mockReturnValueOnce({ data: ref([{ numEtu: 'o987654321' }]) })
    mocks.$fetch.mockResolvedValue(undefined)

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7,
      hasFavorites: true,
      teacherId: 'teacher-42'
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })
    const table = wrapper.findComponent(DataTableStub)

    await wrapper.find('[data-testid="pin-student"]').trigger('click')
    await flushPromises()
    expect(mocks.$fetch).toHaveBeenNthCalledWith(1, '/api/teachers/teacher-42/followed/o123456789', {
      method: 'POST',
      query: { year: '2025-2026' }
    })
    expect(table.props('pinned')).toEqual([1, 0])

    await wrapper.find('[data-testid="unpin-student"]').trigger('click')
    await flushPromises()
    expect(mocks.$fetch).toHaveBeenNthCalledWith(2, '/api/teachers/teacher-42/followed/o123456789', {
      method: 'DELETE',
      query: { year: '2025-2026' }
    })
    expect(table.props('pinned')).toEqual([1])
  })

  it('exposes and renders student columns and favorite controls', async () => {
    mocks.useFetch.mockReturnValue({ data: ref(students) })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7,
      hasFavorites: true,
      teacherId: 'teacher-42'
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })
    const vm = wrapper.findComponent(StudentSummaryList).vm as unknown as {
      columns: Array<{
        id: string
        accessorFn?: (student: typeof students[number]) => unknown
        header?: string | ((context: { column: { getFilterValue: () => unknown, setFilterValue: (value: unknown) => void } }) => unknown)
        cell?: (context: {
          row: {
            original: typeof students[number]
            getValue: (key: string) => unknown
            getIsPinned: () => boolean
            pin: (position: boolean | 'top') => void
          }
        }) => unknown
      }>
      tableMeta: {
        class: {
          tr: (row: { getIsPinned: () => boolean }) => string
        }
      }
    }
    const student = students[0]!
    const row = {
      original: student,
      getValue: (key: string) => student[key as keyof typeof student],
      getIsPinned: () => false,
      pin: vi.fn()
    }
    const columns = vm.columns
    const columnIds = columns.map(column => column.id)

    expect(columnIds).toEqual(['pin', 'numEtu', 'nom', 'prenom', 'promotion', 'statusRecherche', 'nbCandidatures'])
    expect(columns.find(column => column.id === 'numEtu')?.accessorFn?.(student)).toBe(student.numEtu)
    expect(columns.find(column => column.id === 'nom')?.accessorFn?.(student)).toBe(student.nom)
    expect(columns.find(column => column.id === 'prenom')?.accessorFn?.(student)).toBe(student.prenom)
    expect(columns.find(column => column.id === 'promotion')?.accessorFn?.(student)).toBe(student.promotion)
    expect(columns.find(column => column.id === 'nbCandidatures')?.accessorFn?.(student)).toBe('2')

    const getVNode = (value: unknown) => value as {
      props?: Record<string, unknown>
      children?: unknown
    }
    const valueCell = (id: string) => getVNode(columns.find(column => column.id === id)?.cell?.({ row }))
    expect(valueCell('numEtu').children).toBe(student.numEtu)
    expect(valueCell('nom').children).toBe(student.nom)
    expect(valueCell('prenom').children).toBe(student.prenom)
    expect(valueCell('nbCandidatures').children).toBe('2')
    const promotionCell = getVNode(columns.find(column => column.id === 'promotion')?.cell?.({ row }))
    expect(promotionCell.props?.style).toEqual({ backgroundColor: expect.any(String) })
    const promotionChildren = promotionCell.children as (() => unknown) | { default: () => unknown }
    expect(typeof promotionChildren === 'function' ? promotionChildren() : promotionChildren.default())
      .toBe(student.promotion)
    expect(getVNode(columns.find(column => column.id === 'statusRecherche')?.cell?.({ row })).props?.status)
      .toBe(student.statusRecherche)

    const filterColumn = { getFilterValue: vi.fn(() => undefined), setFilterValue: vi.fn() }
    const statusHeader = columns.find(column => column.id === 'statusRecherche')?.header as
      (context: { column: typeof filterColumn }) => unknown
    expect(statusHeader({ column: filterColumn })).toBeDefined()

    expect(vm.tableMeta.class.tr({ getIsPinned: () => true })).toBe('bg-primary/5 border-l-3 border-primary')
    expect(vm.tableMeta.class.tr({ getIsPinned: () => false })).toBe('')

    const favoriteColumn = columns[0]!
    for (const [isPinned, expectedLabel, expectedPosition] of [
      [false, 'Pin row to top', 'top'],
      [true, 'Unpin row', false]
    ] as const) {
      const favoriteRow = { ...row, getIsPinned: () => isPinned, pin: vi.fn() }
      const tooltip = getVNode(favoriteColumn.cell?.({ row: favoriteRow }))
      const tooltipSlot = tooltip.children as (() => unknown) | { default: () => unknown }
      const button = getVNode(typeof tooltipSlot === 'function' ? tooltipSlot() : tooltipSlot.default())
      expect(button?.props?.['aria-label']).toBe(expectedLabel)
      const onClick = button?.props?.onClick
      expect(onClick).toBeTypeOf('function')
      if (typeof onClick === 'function') onClick()
      expect(favoriteRow.pin).toHaveBeenCalledWith(expectedPosition)
    }
  })

  it('does not request favorite changes when favorite mode is disabled', async () => {
    mocks.useFetch.mockReturnValue({ data: ref(students) })

    const wrapper = await mountSuspended(withUApp(StudentSummaryList, {
      year: '2025-2026',
      departementId: 7
    }), {
      global: {
        stubs: { DataTable: DataTableStub }
      }
    })

    await wrapper.find('[data-testid="pin-student"]').trigger('click')
    await wrapper.find('[data-testid="unpin-student"]').trigger('click')
    expect(mocks.$fetch).not.toHaveBeenCalled()
    expect((wrapper.findComponent(DataTableStub).props('columns') as { id: string }[])[0]?.id).toBe('numEtu')
  })

  it('emits selected and pinned rows from the shared data table', async () => {
    const wrapper = await mountSuspended(withUApp(DataTable, {
      data: students,
      columns: [],
      selectable: true,
      pinned: [1]
    }), {
      global: {
        stubs: {
          UTable: InteractiveUTableStub,
          UInput: true,
          UPagination: true
        }
      }
    })

    const table = wrapper.findComponent(InteractiveUTableStub)
    const dataTable = wrapper.findComponent(DataTable)
    await wrapper.find('[data-testid="pin-row"]').trigger('click')
    await flushPromises()
    expect(table.props('rowPinning')).toEqual({ top: ['1', '0'], bottom: [] })
    expect(dataTable.emitted('pinned')?.[0]).toEqual([students[0]])

    await wrapper.find('[data-testid="unpin-row"]').trigger('click')
    await flushPromises()
    expect(dataTable.emitted('unpinned')?.[0]).toEqual([students[1]])

    await wrapper.find('[data-testid="select-row"]').trigger('click')
    expect(dataTable.emitted('selected')?.[0]).toEqual([students[0]])

    await wrapper.find('[data-testid="invalid-row-pinning"]').trigger('click')
    await flushPromises()
    expect(dataTable.emitted('pinned')).toHaveLength(1)
    expect(dataTable.emitted('unpinned')).toHaveLength(1)
  })
})
