import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TagModal from '~/components/departments/tags/TagModal.vue'
import TagsTable from '~/components/departments/tags/TagsTable.vue'
import DepartmentTagsPage from '~/pages/departments/[id]/tags.vue'

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  refresh: vi.fn()
}))

mockNuxtImport('useFetch', () => mocks.useFetch)

const department = {
  idDepartement: 1,
  nom: 'Informatique',
  anneeActuelle: '2026-2027',
  DepartementTag: [{ idTag: 3, nomTag: 'Web' }]
}

describe('Department Tags Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useFetch.mockImplementation((url: string) => ({
      data: ref(
        url === '/api/departments/1'
          ? department
          : {
              statusCode: 200,
              data: [{ idTag: 3, nomTag: 'Web' }]
            }
      ),
      refresh: mocks.refresh
    }))
  })

  it('displays department context and passes the department ID to its components', async () => {
    const wrapper = await mountSuspended(DepartmentTagsPage, { route: { params: { id: '1' } } })

    expect(wrapper.findComponent({ name: 'UBreadcrumb' }).props('items')).toEqual([
      { label: 'Département Informatique', to: '/departments' },
      { label: 'Domaines', to: '/departments/1/tags' }
    ])
    expect(wrapper.findComponent(TagModal).props('idDepartment')).toBe(1)
    expect(wrapper.findComponent(TagsTable).props('departmentId')).toBe(1)
  })

  it('refreshes tags when a domain is saved', async () => {
    const wrapper = await mountSuspended(DepartmentTagsPage, {
      route: { params: { id: '1' } }
    })

    wrapper.findComponent(TagModal).vm.$emit('saved', { idTag: 3, nomTag: 'Web' })

    expect(mocks.refresh).toHaveBeenCalledTimes(1)
  })
})
