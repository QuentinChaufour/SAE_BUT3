import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ConfirmModal from '~/components/common/ConfirmModal.vue'
import TagModal from '~/components/departments/tags/TagModal.vue'
import TagsTable from '~/components/departments/tags/TagsTable.vue'
import { mountWithUApp } from '../../../../utils/utils'

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  fetch: vi.fn(),
  refresh: vi.fn(),
  toast: { add: vi.fn() }
}))

mockNuxtImport('useFetch', () => mocks.useFetch)
mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useToast', () => () => mocks.toast)

const tags = [
  { idTag: 1, nomTag: 'Web' },
  { idTag: 2, nomTag: 'Réseaux' }
]

describe('TagsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mocks.useFetch.mockReturnValue({
      data: ref({ statusCode: 200, data: tags }),
      refresh: mocks.refresh
    })
  })

  it('loads, renders, and filters department tags', async () => {
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })

    expect(mocks.useFetch.mock.calls[0]?.[0]).toBe('/api/departments/12/tags')

    const table = wrapper.findComponent({ name: 'UTable' })
    expect(table.findAll('tbody tr')).toHaveLength(2)
    expect(table.text()).toContain('Web')
    expect(table.text()).toContain('Réseaux')

    await wrapper.findComponent({ name: 'UInput' }).find('input').setValue('web')
    expect(table.findAll('tbody tr')).toHaveLength(1)
    expect(table.text()).toContain('Web')
    expect(table.text()).not.toContain('Réseaux')
  })

  it('opens the edit modal and refreshes after saving', async () => {
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })
    const dropdown = wrapper.findAllComponents({ name: 'UDropdownMenu' }).find((menu) => {
      const items = menu.props('items') as { label: string, onSelect: () => void }[][]
      return items[0]?.[0]?.label === 'Modifier le nom'
    })

    expect(dropdown).toBeDefined()
    const actions = dropdown!.props('items') as { label: string, onSelect: () => void }[][]
    actions[0]![0]!.onSelect()
    await nextTick()

    const modal = wrapper.findComponent(TagModal)
    expect(modal.props('editTag')).toEqual(tags[0])
    expect(wrapper.findComponent(TagsTable).emitted('edit-name')).toEqual([[tags[0]]])

    modal.vm.$emit('saved', tags[0])
    expect(mocks.refresh).toHaveBeenCalledTimes(1)
  })

  it('closes the edit modal when it requests to close', async () => {
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })
    const dropdown = wrapper.findAllComponents({ name: 'UDropdownMenu' }).find((menu) => {
      const items = menu.props('items') as { label: string, onSelect: () => void }[][]
      return items[0]?.[0]?.label === 'Modifier le nom'
    })

    const actions = dropdown!.props('items') as { label: string, onSelect: () => void }[][]
    actions[0]![0]!.onSelect()
    await nextTick()

    const modal = wrapper.findComponent(TagModal)
    modal.vm.$emit('update:open', true)

    await nextTick()
    expect(wrapper.findComponent(TagModal).exists()).toBe(true)

    modal.vm.$emit('update:open', false)
    await nextTick()
    expect(wrapper.findComponent(TagModal).exists()).toBe(false)
  })

  it('deletes the selected tag and refreshes the table', async () => {
    mocks.fetch.mockResolvedValueOnce(undefined)
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })
    const dropdown = wrapper.findAllComponents({ name: 'UDropdownMenu' }).find((menu) => {
      const items = menu.props('items') as { label: string, onSelect: () => void }[][]
      return items[0]?.[1]?.label === 'Supprimer'
    })

    const actions = dropdown!.props('items') as { label: string, onSelect: () => void }[][]
    actions[0]![1]!.onSelect()
    await nextTick()

    const modal = wrapper.findComponent(ConfirmModal)
    expect(modal.props('title')).toBe('Supprimer le domaine')
    expect(modal.props('description')).toContain('Êtes-vous sûr de vouloir supprimer le domaine Web ?')

    modal.vm.$emit('confirm')

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/departments/12/tags/1', { method: 'DELETE' })
      expect(mocks.refresh).toHaveBeenCalledTimes(1)
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Domaine supprimé',
        description: 'Le domaine Web a été supprimé avec succès.',
        color: 'success'
      })
    })
  })

  it('reports a delete failure and keeps the selected tag available', async () => {
    const error = new Error('Network error')
    mocks.fetch.mockRejectedValueOnce(error)

    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })
    const dropdown = wrapper.findAllComponents({ name: 'UDropdownMenu' }).find((menu) => {
      const items = menu.props('items') as { label: string, onSelect: () => void }[][]
      return items[0]?.[1]?.label === 'Supprimer'
    })

    const actions = dropdown!.props('items') as { label: string, onSelect: () => void }[][]
    actions[0]![1]!.onSelect()
    await nextTick()
    wrapper.findComponent(ConfirmModal).vm.$emit('confirm')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la suppression du domaine Web.',
        color: 'error'
      })
    })
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('closes the delete modal on cancel', async () => {
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })
    const dropdown = wrapper.findAllComponents({ name: 'UDropdownMenu' }).find((menu) => {
      const items = menu.props('items') as { label: string, onSelect: () => void }[][]
      return items[0]?.[1]?.label === 'Supprimer'
    })

    const actions = dropdown!.props('items') as { label: string, onSelect: () => void }[][]
    actions[0]![1]!.onSelect()
    await nextTick()

    const modal = wrapper.findComponent(ConfirmModal)
    modal.vm.$emit('cancel')
    await nextTick()

    expect(modal.findComponent({ name: 'UModal' }).props('open')).toBe(false)
  })

  it('does not delete when confirmation has no selected tag', async () => {
    const wrapper = await mountWithUApp(TagsTable, { departmentId: 12 })

    wrapper.findComponent(ConfirmModal).vm.$emit('confirm')
    await nextTick()

    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(mocks.refresh).not.toHaveBeenCalled()
    expect(mocks.toast.add).not.toHaveBeenCalled()
  })
})
