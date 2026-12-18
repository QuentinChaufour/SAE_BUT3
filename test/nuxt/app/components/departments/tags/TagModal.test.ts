import { UButton, UForm, UInput, UModal } from '#components'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { FetchError } from 'ofetch'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithUApp } from '../../../../utils/utils'
import TagModal from '~/components/departments/tags/TagModal.vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  toast: { add: vi.fn() }
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useToast', () => () => mocks.toast)

const createdTag = { idTag: 3, nomTag: 'Web' }

describe('TagModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a tag and emits the saved tag', async () => {
    mocks.fetch.mockResolvedValueOnce(createdTag)
    const wrapper = await mountWithUApp(TagModal, { idDepartment: 12 })
    const modal = wrapper.findComponent(UModal)

    await wrapper.findComponent(UButton).trigger('click')
    await vi.waitFor(() => expect(modal.props('open')).toBe(true))

    const input = wrapper.findComponent(UInput).find('input')
    await input.setValue('W')

    const createButton = modal.findAllComponents(UButton).find(button => button.text() === 'Créer')!
    expect(createButton.props('disabled')).toBe(false)

    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/departments/12/tags', {
        method: 'POST',
        body: { nomTag: 'W' }
      })
    })

    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Domaine créé',
      description: 'Le domaine Web a été créé avec succès.',
      color: 'success'
    })
    await vi.waitFor(() => expect(modal.props('open')).toBe(false))
  })

  it('updates the selected tag', async () => {
    const updatedTag = { idTag: 3, nomTag: 'Data' }
    mocks.fetch.mockResolvedValueOnce(updatedTag)

    const wrapper = await mountWithUApp(TagModal, {
      idDepartment: 12,
      editTag: createdTag,
      open: true
    })

    const input = wrapper.findComponent(UInput).find('input')
    expect(input.element.value).toBe('Web')

    await input.setValue('Data')
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/departments/12/tags/3', {
        method: 'PATCH',
        body: { nomTag: 'Data' }
      })
    })
    expect(wrapper.findComponent(TagModal).emitted('saved')).toEqual([[updatedTag]])
    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Domaine mis à jour',
      description: 'Le domaine Data a été mis à jour avec succès.',
      color: 'success'
    })
  })

  it('keeps the form open and reports a request failure', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Network error'))

    const wrapper = await mountWithUApp(TagModal, { idDepartment: 12 })
    const modal = wrapper.findComponent(UModal)

    await wrapper.findComponent(UButton).trigger('click')
    await wrapper.findComponent(UInput).find('input').setValue('Web')
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Impossible de créer le domaine.',
        color: 'error'
      })
    })
    expect(modal.props('open')).toBe(true)
    expect(wrapper.findComponent(TagModal).emitted('saved')).toBeUndefined()
  })

  it('reports a duplicate tag with a specific conflict message', async () => {
    const conflictError = new FetchError('Conflict')
    conflictError.response = { status: 409 } as unknown as FetchError['response']
    mocks.fetch.mockRejectedValueOnce(conflictError)

    const wrapper = await mountWithUApp(TagModal, { idDepartment: 12 })
    await wrapper.findComponent(UButton).trigger('click')
    await wrapper.findComponent(UInput).find('input').setValue('Web')
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Un domaine avec ce nom existe déjà pour ce département.',
        color: 'error'
      })
    })
  })

  it('reports an update failure and keeps the edit modal open', async () => {
    const error = new Error('Network error')
    mocks.fetch.mockRejectedValueOnce(error)

    const wrapper = await mountWithUApp(TagModal, {
      idDepartment: 12,
      editTag: createdTag,
      open: true
    })
    wrapper.findComponent(UForm).vm.$emit('submit')

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith({
        title: 'Erreur',
        description: 'Impossible de mettre à jour le domaine.',
        color: 'error'
      })
    })
    expect(wrapper.findComponent(UModal).props('open')).toBe(true)
  })
})
