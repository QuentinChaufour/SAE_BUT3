import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TagModal from '~/components/departments/tags/TagModal.vue'
import TagsTable from '~/components/departments/tags/TagsTable.vue'
import TagsPage from '~/pages/tags/index.vue'

const mocks = vi.hoisted(() => ({
  store: vi.fn(),
  useFetch: vi.fn(),
  refresh: vi.fn()
}))

mockNuxtImport('useConnectedPersonnelStore', () => mocks.store)
mockNuxtImport('useFetch', () => mocks.useFetch)

describe('Tags Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.store.mockReturnValue({ getSelectedDepartment: { departement: { id: 3 } } })
    mocks.useFetch.mockReturnValue({
      data: ref({ statusCode: 200, data: [{ idTag: 3, nomTag: 'Web' }] }),
      refresh: mocks.refresh
    })
  })

  it('uses the selected department for tag management', async () => {
    const wrapper = await mountSuspended(TagsPage)

    expect(wrapper.findComponent({ name: 'UDashboardNavbar' }).props('title')).toBe('Domaines')
    expect(wrapper.findComponent(TagModal).props('idDepartment')).toBe(3)
    expect(wrapper.findComponent(TagsTable).props('departmentId')).toBe(3)
  })

  it('refreshes tags when a domain is saved', async () => {
    const wrapper = await mountSuspended(TagsPage)

    wrapper.findComponent(TagModal).vm.$emit('saved', { idTag: 3, nomTag: 'Web' })

    expect(mocks.refresh).toHaveBeenCalledTimes(1)
  })
})
