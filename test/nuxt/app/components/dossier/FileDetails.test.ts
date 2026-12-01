import { UButton } from '#components'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import FileDetails from '~/components/dossier/FileDetails.vue'
import type { EventFile } from '~~/shared/types/event'

const file: EventFile = {
  id: 'file-1',
  name: 'rapport.pdf',
  size: 2048
}

describe('FileDetails', () => {
  it('displays file names and formatted sizes', async () => {
    const wrapper = await mountSuspended(FileDetails, {
      props: {
        files: [
          file,
          { id: 'file-2', name: 'archive.zip', size: 1572864 },
          { id: 'file-3', name: 'unknown-size.txt', size: 0 },
          { id: 'file-4', name: 'no-size.txt' }
        ]
      }
    })

    expect(wrapper.text()).toContain('rapport.pdf')
    expect(wrapper.text()).toContain('(2.00 Ko)')
    expect(wrapper.text()).toContain('(1.50 Mo)')
    expect(wrapper.text().match(/\(Unknown\)/g)).toHaveLength(2)
  })

  it('emits the selected file when downloading', async () => {
    const wrapper = await mountSuspended(FileDetails, {
      props: { files: [file] }
    })

    await wrapper.findAllComponents(UButton)[0]!.trigger('click')

    expect(wrapper.emitted('download')).toEqual([[file]])
  })

  it('adds and removes a file from the model', async () => {
    const addToModel = vi.fn<(value: EventFile[]) => void>()
    const addWrapper = await mountSuspended(FileDetails, {
      props: {
        'files': [file],
        'modelValue': [],
        'onUpdate:modelValue': addToModel
      }
    })

    await addWrapper.findAllComponents(UButton)[1]!.trigger('click')
    expect(addToModel).toHaveBeenCalledWith([file])

    const removeFromModel = vi.fn<(value: EventFile[]) => void>()
    const removeWrapper = await mountSuspended(FileDetails, {
      props: {
        'files': [file],
        'modelValue': [file],
        'onUpdate:modelValue': removeFromModel
      }
    })

    expect(removeWrapper.findAllComponents(UButton)[1]!.text()).toBe('Annuler')
    await removeWrapper.findAllComponents(UButton)[1]!.trigger('click')
    expect(removeFromModel).toHaveBeenCalledWith([])

    await removeWrapper.setProps({ modelValue: [] })
    expect(removeWrapper.findAllComponents(UButton)[1]!.text()).toBe('Supprimer')
  })

  it('hides the delete action in read-only mode', async () => {
    const wrapper = await mountSuspended(FileDetails, {
      props: { files: [file], readOnly: true }
    })

    expect(wrapper.findAllComponents(UButton)).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Supprimer')
    expect(wrapper.text()).toContain('Télécharger')
  })
})
