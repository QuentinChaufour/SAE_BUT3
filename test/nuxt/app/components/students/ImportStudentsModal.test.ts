import { UButton, UCheckbox, UModal } from '#components'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ImportStudentsModal from '~/components/students/ImportStudentsModal.vue'
import { mountWithUApp, resetNuxtMocks, type Wrapper } from '../../../utils/utils'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  readSheet: vi.fn(),
  toast: { add: vi.fn() },
  store: { getSelectedDepartment: { departement: { id: 42 } } }
}))

vi.mock('read-excel-file/browser', () => ({
  readSheet: mocks.readSheet
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useToast', () => () => mocks.toast)
mockNuxtImport('useConnectedPersonnelStore', () => () => mocks.store)

let wrapper: Wrapper | undefined

async function mountModal() {
  wrapper = await mountWithUApp(ImportStudentsModal, { open: true })
  return wrapper
}

function createFile() {
  return new File([], 'students.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
}

function uploadRows() {
  return [
    ['CDETU', 'Individu - Nom', 'Individu - Prénom', 'Individu - Email personnel', 'IAE - Etape (lib.)'],
    ['12345', 'Dupont', 'Jean', 'jean@example.test', 'BUT3 Informatique'],
    ['67890', 'Martin', 'Claire', null, 'BUT3 Informatique APP'],
    ['54321', 'Durand', 'Alice', 'alice@example.test', 'BUT3 Informatique APP']
  ]
}

async function uploadFile(wrapper: Awaited<ReturnType<typeof mountModal>>, rows: unknown[][]) {
  mocks.readSheet.mockResolvedValueOnce(rows)
  wrapper.findComponent({ name: 'UFileUpload' }).vm.$emit('update:modelValue', createFile())
  await flushPromises()
}

describe('ImportStudentsModal', () => {
  beforeEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
    resetNuxtMocks(mocks)
    mocks.readSheet.mockReset()
  })

  it('shows an error and resets an empty file', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, [])

    expect(mocks.readSheet).toHaveBeenCalledOnce()
    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Erreur',
      description: 'Le fichier est vide ou invalide.',
      color: 'error'
    })
    expect(wrapper.findComponent({ name: 'UFileUpload' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'UAccordion' }).exists()).toBe(false)
  })

  it('shows an error when required columns are missing', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, [
      ['CDETU', 'Individu - Nom'],
      ['12345', 'Dupont']
    ])

    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Erreur',
      description: 'Le fichier ne contient pas toutes les colonnes requises.',
      color: 'error'
    })
    expect(wrapper.findComponent({ name: 'UFileUpload' }).exists()).toBe(true)
  })

  it('groups imported students by formation and prefixes student numbers', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    const modal = wrapper.findComponent(UModal)
    const accordion = wrapper.findComponent({ name: 'UAccordion' })
    expect(accordion.props('items')).toEqual([
      {
        label: 'BUT3 Informatique',
        formation: 'BUT3 Informatique',
        students: [{
          numEtu: 'o12345',
          nom: 'Dupont',
          prenom: 'Jean',
          email: 'jean@example.test'
        }]
      },
      {
        label: 'BUT3 Informatique APP',
        formation: 'BUT3 Informatique APP',
        students: [
          { numEtu: 'o67890', nom: 'Martin', prenom: 'Claire', email: '' },
          { numEtu: 'o54321', nom: 'Durand', prenom: 'Alice', email: 'alice@example.test' }
        ]
      }
    ])
    expect(modal.props('close')).toBe(true)
    expect(document.body.textContent).toContain('3 étudiants sélectionnés')
    expect(document.body.textContent).toContain('Apprenti')

    const formationButtons = Array.from(document.body.querySelectorAll('button'))
      .filter(button => button.textContent?.includes('BUT3 Informatique'))

    expect(formationButtons).toHaveLength(2)
    formationButtons[0]!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('Jean')

    formationButtons[1]!.click()
    await flushPromises()

    expect(document.body.textContent).toContain('Claire')
  })

  it('updates selected formations and toggles all selections', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    const checkboxes = wrapper.findAllComponents(UCheckbox)
    expect(checkboxes).toHaveLength(2)
    const accordion = wrapper.findComponent({ name: 'UAccordion' })
    const accordionClick = vi.fn()
    accordion.element.addEventListener('click', accordionClick)
    checkboxes[0]!.element.parentElement!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(accordionClick).not.toHaveBeenCalled()
    accordion.element.removeEventListener('click', accordionClick)

    checkboxes[0]!.vm.$emit('update:modelValue', true)
    await nextTick()
    expect(document.body.textContent).toContain('2 promotions - 3 étudiants sélectionnés')

    checkboxes[0]!.vm.$emit('update:modelValue', false)
    await nextTick()

    expect(document.body.textContent).toContain('1 promotion - 2 étudiants sélectionnés')
    expect(wrapper.findAllComponents(UButton).map(button => button.props('label'))).toContain('Tout sélectionner')

    checkboxes[0]!.vm.$emit('update:modelValue', true)
    await nextTick()
    expect(document.body.textContent).toContain('2 promotions - 3 étudiants sélectionnés')

    checkboxes[0]!.vm.$emit('update:modelValue', false)
    await nextTick()
    await wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Tout sélectionner')!.trigger('click')
    await nextTick()

    expect(document.body.textContent).toContain('2 promotions - 3 étudiants sélectionnés')
  })

  it('closes the modal when its open model is updated', async () => {
    const wrapper = await mountModal()
    const modal = wrapper.findComponent(UModal)

    modal.vm.$emit('update:open', false)
    await nextTick()

    expect(wrapper.findComponent(ImportStudentsModal).emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('closes and resets the import when cancelled', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    await wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Annuler')!.trigger('click')
    await nextTick()

    expect(wrapper.findComponent(UModal).props('open')).toBe(false)
    wrapper.findComponent(UModal).vm.$emit('update:open', true)
    await nextTick()

    expect(wrapper.findComponent({ name: 'UFileUpload' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'UAccordion' }).exists()).toBe(false)
  })

  it('submits selected formations, emits created, and closes the modal', async () => {
    mocks.fetch.mockResolvedValueOnce(undefined)
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    await wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Importer')!.trigger('click')
    await flushPromises()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/students/import', {
      method: 'POST',
      body: {
        idDepartment: 42,
        students: {
          'BUT3 Informatique': [{
            numEtu: 'o12345',
            nom: 'Dupont',
            prenom: 'Jean',
            email: 'jean@example.test'
          }],
          'BUT3 Informatique APP': [
            { numEtu: 'o67890', nom: 'Martin', prenom: 'Claire', email: '' },
            { numEtu: 'o54321', nom: 'Durand', prenom: 'Alice', email: 'alice@example.test' }
          ]
        }
      }
    })
    expect(mocks.toast.add).toHaveBeenLastCalledWith({
      title: 'Succès',
      description: 'Les étudiants ont été importés avec succès.',
      color: 'success'
    })
    expect(wrapper.findComponent(ImportStudentsModal).emitted('created')).toHaveLength(1)
    expect(wrapper.findComponent(UModal).props('open')).toBe(false)
    expect(wrapper.findComponent({ name: 'UFileUpload' }).exists()).toBe(false)
  })

  it('does not submit when all formations are deselected', async () => {
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    await wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Tout désélectionner')!.trigger('click')
    await nextTick()

    const importButton = wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Importer')!
    expect(importButton.props('disabled')).toBe(true)
    expect(document.body.textContent).toContain('0 promotion - 0 étudiant sélectionné')
  })

  it('keeps the modal open and shows an error when the import request fails', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Network error'))
    const wrapper = await mountModal()
    await uploadFile(wrapper, uploadRows())

    await wrapper.findAllComponents(UButton).find(button => button.props('label') === 'Importer')!.trigger('click')
    await flushPromises()

    expect(mocks.toast.add).toHaveBeenLastCalledWith({
      title: 'Erreur',
      description: 'Une erreur est survenue lors de l\'importation.',
      color: 'error'
    })
    expect(wrapper.findComponent(ImportStudentsModal).emitted('created')).toBeUndefined()
    expect(wrapper.findComponent(UModal).props('open')).toBe(true)
  })
})
