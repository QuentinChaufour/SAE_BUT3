import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TagSelection from '~/components/common/TagSelection.vue'
import DossierTagSelection from '~/components/dossier/DossierTagSelection.vue'
import { mountWithUApp } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  addTag: vi.fn(),
  deleteTag: vi.fn(),
  toastAdd: vi.fn(),
  sessionUser: { numId: 'o123456789' } as { numId: string } | null
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useUserSession', () => () => ({
  user: { value: mocks.sessionUser }
}))
mockNuxtImport('useToast', () => () => ({
  add: mocks.toastAdd
}))
mockNuxtImport('useDossierStore', () => () => ({
  addTag: mocks.addTag,
  deleteTag: mocks.deleteTag
}))

const departementTags = {
  statusCode: 200,
  data: [
    { idTag: 1, nomTag: 'Java' },
    { idTag: 2, nomTag: 'Python' },
    { idTag: 3, nomTag: 'TypeScript' }
  ]
}

describe('DossierTagSelection', () => {
  beforeEach(() => {
    mocks.fetch.mockReset()
    mocks.addTag.mockReset()
    mocks.deleteTag.mockReset()
    mocks.toastAdd.mockReset()
    mocks.addTag.mockResolvedValue(undefined)
    mocks.deleteTag.mockResolvedValue(undefined)
    mocks.fetch.mockResolvedValue(departementTags)
    mocks.sessionUser = { numId: 'o123456789' }
  })

  it('loads department tags and passes them to the tag selection', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42
    })

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/departments/7/tags', { method: 'GET' })
    })

    const tagSelection = wrapper.findComponent(TagSelection)
    expect(tagSelection.props('tags')).toEqual(['Java'])
    expect(tagSelection.props('optionTags')).toEqual(['Java', 'Python', 'TypeScript'])
  })

  it('handles a missing department when loading tags on mount', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await mountWithUApp(DossierTagSelection, {
      tags: [],
      idDepartement: null,
      idDossier: 42
    })

    await vi.waitFor(() => {
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'idDepartement is null or undefined' })
      )
    })

    expect(mocks.fetch).not.toHaveBeenCalled()
    consoleWarn.mockRestore()
  })

  it('handles an invalid department tags response', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.fetch.mockResolvedValue({
      statusCode: 500,
      data: null
    })

    await mountWithUApp(DossierTagSelection, {
      tags: [],
      idDepartement: 7,
      idDossier: 42
    })

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Failed to fetch departement tags' })
      )
    })

    consoleError.mockRestore()
  })

  it('adds newly selected tags to the dossier', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42
    })

    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Java', 'Python'])

    await vi.waitFor(() => {
      expect(mocks.addTag).toHaveBeenCalledWith('o123456789', { idTag: 2, nomTag: 'Python' })
    })
  })

  it('does not add a tag that is already selected', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42
    })

    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Java'])

    await vi.waitFor(() => {
      expect(mocks.fetch).toHaveBeenCalledWith('/api/departments/7/tags', { method: 'GET' })
    })
    expect(mocks.addTag).not.toHaveBeenCalled()
    expect(mocks.deleteTag).not.toHaveBeenCalled()
  })

  it('deletes tags removed from the dossier', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }, { idTag: 2, nomTag: 'Python' }],
      idDepartement: 7,
      idDossier: 42
    })

    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Java'])

    await vi.waitFor(() => {
      expect(mocks.deleteTag).toHaveBeenCalledWith('o123456789', { idTag: 2, nomTag: 'Python' })
    })
  })

  it('replaces a selected tag with a new tag', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42
    })

    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Python'])

    await vi.waitFor(() => {
      expect(mocks.addTag).toHaveBeenCalledWith('o123456789', { idTag: 2, nomTag: 'Python' })
    })
    expect(mocks.deleteTag).toHaveBeenCalledWith('o123456789', { idTag: 1, nomTag: 'Java' })
  })

  it('does not fetch or enable tag selection in read-only mode', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42,
      readOnly: true
    })

    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(wrapper.findComponent(TagSelection).props('disabled')).toBe(true)
  })

  it('updates tags locally when creating a dossier without an id', async () => {
    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [],
      idDepartement: 7
    })

    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Python'])

    expect(wrapper.findComponent(DossierTagSelection).props('tags')).toEqual([])
  })

  it('reports failures when updating tags', async () => {
    mocks.addTag.mockRejectedValueOnce(new Error('Update failed'))

    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [],
      idDepartement: 7,
      idDossier: 42
    })

    await vi.waitFor(() => {
      expect(wrapper.findComponent(TagSelection).props('optionTags')).toContain('Python')
    })
    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Python'])
    await vi.waitFor(() => {
      expect(mocks.addTag).toHaveBeenCalledWith('o123456789', { idTag: 2, nomTag: 'Python' })
      expect(mocks.toastAdd).toHaveBeenCalledWith(expect.objectContaining({
        color: 'error',
        title: 'Erreur',
        description: 'Impossible de mettre à jour les tags du dossier'
      }))
    })
  })

  it('reports a missing user session without changing dossier tags', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.sessionUser = null

    const wrapper = await mountWithUApp(DossierTagSelection, {
      tags: [{ idTag: 1, nomTag: 'Java' }],
      idDepartement: 7,
      idDossier: 42
    })

    await vi.waitFor(() => {
      expect(wrapper.findComponent(TagSelection).props('optionTags')).toContain('Python')
    })
    await wrapper.findComponent(TagSelection).vm.$emit('updatedTags', ['Python'])

    expect(mocks.addTag).not.toHaveBeenCalled()
    expect(mocks.deleteTag).not.toHaveBeenCalled()
    expect(mocks.toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      color: 'error',
      title: 'Erreur',
      description: 'Impossible de mettre à jour les tags du dossier'
    }))

    consoleError.mockRestore()
  })
})
