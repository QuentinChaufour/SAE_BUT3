import { UButton, UForm, UInput, UModal, UTextarea } from '#components'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContactForm from '~/components/forms/ContactForm.vue'
import ConfirmModal from '~/components/common/ConfirmModal.vue'
import EventDescription from '~/components/dossier/EventDescription.vue'
import FileDetails from '~/components/dossier/FileDetails.vue'
import { mountWithUApp, withUApp } from '../../../utils/utils'
import { Demarche_Source, Recherche_Stage_Status } from '~~/generated/prisma/enums'
import type { DemarcheContact } from '~~/generated/prisma/client'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  toast: { add: vi.fn() },
  fetchContacts: vi.fn(),
  downloadFile: vi.fn(),
  deleteFile: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('useToast', () => () => mocks.toast)
mockNuxtImport('useUserSession', () => () => ({
  user: { value: { numId: 'o123456789' } }
}))
mockNuxtImport('useDossierStore', () => () => ({
  fetchContacts: mocks.fetchContacts,
  downloadFile: mocks.downloadFile,
  deleteFile: mocks.deleteFile
}))

const contact: DemarcheContact = {
  idContact: 7,
  nom: 'Dupont',
  prenom: 'Jean',
  email: 'jean.dupont@example.com',
  telephone: '0600000000',
  fonction: 'Responsable',
  idRecherche: 12
}

const secondContact: DemarcheContact = {
  ...contact,
  idContact: 8,
  nom: 'Martin',
  prenom: 'Marie'
}

const event = {
  idDemarche: 3,
  titre: 'Candidature',
  description: 'Envoi du CV',
  date: '2026-11-07',
  status: Recherche_Stage_Status.AttenteEnvoi,
  source: Demarche_Source.Email,
  contacts: [contact]
}

const ContactFormStub = defineComponent({
  name: 'ContactForm',
  props: ['create', 'dossierId', 'state', 'contact'],
  emits: ['created', 'cancel'],
  setup: () => () => h('div', 'contact form')
})

const UFileUploadStub = defineComponent({
  name: 'UFileUpload',
  props: ['modelValue'],
  emits: ['update:modelValue'],
  setup: () => () => h('div', 'file upload')
})

describe('EventDescription', () => {
  beforeEach(() => {
    mocks.fetch.mockReset()
    mocks.toast.add.mockReset()
    mocks.fetchContacts.mockReset()
    mocks.downloadFile.mockReset()
    mocks.deleteFile.mockReset()
    mocks.fetch.mockResolvedValue({ data: [contact, secondContact] })
    mocks.fetchContacts.mockResolvedValue([contact, secondContact])
  })

  it('initializes creation mode and loads contacts', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12,
      state: {
        titre: 'Premier contact',
        description: 'Description',
        date: '2026-11-07',
        status: Recherche_Stage_Status.Entretien,
        source: Demarche_Source.Telephone
      }
    })

    await vi.waitFor(() => expect(mocks.fetchContacts).toHaveBeenCalledWith('o123456789'))

    expect((wrapper.findComponent(UForm).props() as { state: Record<string, unknown> }).state).toMatchObject({
      titre: 'Premier contact',
      description: 'Description',
      status: Recherche_Stage_Status.Entretien,
      source: Demarche_Source.Telephone
    })
    expect(wrapper.findAllComponents(UButton).at(-1)?.text()).toBe('Créer l’événement')
    expect(wrapper.text()).toContain('Aucun contact sélectionné.')
    expect(wrapper.findAllComponents(UButton)[0]?.attributes('disabled')).toBeUndefined()
  })

  it('initializes update mode with the event contacts', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event,
      readOnly: false
    })

    expect((wrapper.findComponent(UForm).props() as { state: Record<string, unknown> }).state).toMatchObject({
      titre: event.titre,
      description: event.description,
      status: event.status,
      source: event.source
    })
    expect(wrapper.text()).toContain('Jean Dupont')
    expect(wrapper.findAllComponents(UButton).at(-1)?.text()).toBe('Enregistrer les modifications')
    expect(wrapper.findAllComponents(UButton)[0]?.attributes('disabled')).toBeUndefined()
  })

  it('updates form fields through v-model bindings', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })

    await wrapper.findComponent(UInput).find('input').setValue('Nouvel événement')
    await wrapper.findComponent(UTextarea).find('textarea').setValue('Relance téléphonique')

    expect((wrapper.findComponent(UForm).props() as { state: Record<string, unknown> }).state).toMatchObject({
      titre: 'Nouvel événement',
      description: 'Relance téléphonique'
    })
  })

  it('creates an event and emits the normalized event', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12,
      state: {
        titre: 'Candidature',
        description: 'CV envoyé',
        date: '2026-11-07',
        status: Recherche_Stage_Status.AttenteEnvoi,
        source: Demarche_Source.Email
      }
    })

    wrapper.findComponent(UForm).vm.$emit('submit', { data: {} })
    await vi.waitFor(() => expect(wrapper.findComponent(EventDescription).emitted('created')).toHaveLength(1))

    expect(wrapper.findComponent(EventDescription).emitted('created')?.[0]).toEqual([{
      idDemarche: 0,
      titre: 'Candidature',
      description: 'CV envoyé',
      date: '2026-11-07',
      status: Recherche_Stage_Status.AttenteEnvoi,
      source: Demarche_Source.Email,
      contacts: []
    }, []])
    expect(wrapper.findComponent(EventDescription).emitted('close')).toHaveLength(1)
  })

  it('includes uploaded files when creating an event', async () => {
    const wrapper = await mountSuspended(withUApp(EventDescription, {
      creation: true,
      dossierId: 12,
      state: {
        status: Recherche_Stage_Status.Entretien,
        date: '2026-11-07'
      }
    }), {
      global: {
        stubs: { UFileUpload: UFileUploadStub }
      }
    })
    const file = new File(['cv'], 'cv.pdf', { type: 'application/pdf' })

    await wrapper.findComponent(UFileUploadStub).vm.$emit('update:modelValue', [file])
    wrapper.findComponent(UForm).vm.$emit('submit', { data: {} })

    await vi.waitFor(() => {
      expect(wrapper.findComponent(EventDescription).emitted('created')?.[0]?.[1]).toEqual([file])
    })
  })

  it('updates an event only after confirmation', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event
    })

    wrapper.findComponent(UForm).vm.$emit('submit', { data: {} })
    await vi.waitFor(() => expect(wrapper.findComponent(EventDescription).emitted('updated')).toHaveLength(1))
    expect(wrapper.findComponent(EventDescription).emitted('updated')?.[0]?.[0]).toMatchObject(event)
    expect(wrapper.findComponent(EventDescription).emitted('close')).toHaveLength(1)
  })

  it('adds and removes contacts without duplicates', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })
    const contactMenu = wrapper.findComponent({ name: 'UInputMenu' })

    await vi.waitFor(() => expect(mocks.fetchContacts).toHaveBeenCalledWith('o123456789'))
    await contactMenu.vm.$emit('update:modelValue', { value: contact.idContact, label: 'Jean Dupont' })
    await contactMenu.vm.$emit('update:modelValue', { value: contact.idContact, label: 'Jean Dupont' })
    await contactMenu.vm.$emit('update:modelValue', { value: secondContact.idContact, label: 'Marie Martin' })
    await nextTick()

    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(wrapper.text()).toContain('Jean Dupont')
    expect(wrapper.text()).toContain('Marie Martin')

    await wrapper.findAll('button[aria-label="Supprimer le contact"]')[0]!.trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(1)
  })

  it('reports an unknown contact selection', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })

    await wrapper.findComponent({ name: 'UInputMenu' }).vm.$emit('update:modelValue', {
      value: 999,
      label: 'Unknown'
    })

    expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Erreur',
      description: 'Contact Unknown ne fait pas parti des contacts du dossier de recherche',
      color: 'error'
    })
  })

  it('creates a contact from the contact form and includes it in the event', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })
    const contactMenu = wrapper.findComponent({ name: 'UInputMenu' })

    await contactMenu.vm.$emit('create')
    expect(wrapper.findComponent(ContactForm).exists()).toBe(true)
    wrapper.findComponent(ContactForm).vm.$emit('created', secondContact)
    await nextTick()

    expect(wrapper.findAll('li')).toHaveLength(1)
    expect(wrapper.text()).toContain('Marie Martin')
  })

  it('resets the contact selector when contact creation is cancelled', async () => {
    const wrapper = await mountSuspended(withUApp(EventDescription, {
      creation: true,
      dossierId: 12,
      event
    }), {
      global: {
        stubs: { ContactForm: ContactFormStub }
      }
    })
    const contactMenu = wrapper.findComponent({ name: 'UInputMenu' })

    await contactMenu.vm.$emit('update:searchTerm', 'Marie')
    await contactMenu.vm.$emit('update:open', true)
    await contactMenu.vm.$emit('create')

    const contactForm = wrapper.findComponent(ContactFormStub)
    expect(contactForm.exists()).toBe(true)
    await contactForm.vm.$emit('cancel')
    await nextTick()

    expect(wrapper.findComponent(ContactFormStub).props('state')).toEqual({ nom: '' })
    const contactMenuProps = contactMenu.props() as { searchTerm: string, open: boolean }
    expect(contactMenuProps.searchTerm).toBe('')
    expect(contactMenuProps.open).toBe(false)
  })

  it('closes the contact creation modal when its open state changes', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })

    await wrapper.findComponent({ name: 'UInputMenu' }).vm.$emit('create')
    const modal = wrapper.findAllComponents(UModal)[0]!
    expect(modal.props('open')).toBe(true)

    await modal.vm.$emit('update:open', false)
    await nextTick()

    expect(modal.props('open')).toBe(false)
  })

  it('deletes an update event only after confirmation', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event
    })
    const deleteButton = wrapper.findAllComponents(UButton)[0]!

    await deleteButton.trigger('click')
    const modal = wrapper.findComponent(ConfirmModal)

    expect(modal.props('description')).toBe('Êtes-vous sûr de vouloir supprimer cet événement ? Cette action est irréversible.')
    await modal.vm.$emit('update:open', false)
    await nextTick()
    expect(modal.props('open')).toBe(false)

    await wrapper.findAllComponents(UButton)[0]!.trigger('click')
    await nextTick()
    expect(modal.props('open')).toBe(true)
    modal.vm.$emit('confirm')
    expect(wrapper.findComponent(EventDescription).emitted('deleted')).toHaveLength(1)
  })

  it('closes the delete confirmation modal when cancelled', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event
    })
    await wrapper.findAllComponents(UButton)[0]!.trigger('click')

    const modal = wrapper.findComponent(ConfirmModal)
    expect(modal.props('open')).toBe(true)

    await modal.vm.$emit('cancel')
    await nextTick()

    expect(modal.props('open')).toBe(false)
    expect(wrapper.findComponent(EventDescription).emitted('deleted')).toBeUndefined()
  })

  it('reports contact loading failures', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.fetchContacts.mockRejectedValueOnce(new Error('Network error'))

    await mountWithUApp(EventDescription, {
      creation: true,
      dossierId: 12
    })

    await vi.waitFor(() => expect(mocks.toast.add).toHaveBeenCalledWith({
      title: 'Erreur',
      description: 'Erreur lors de la récupération des contacts',
      color: 'error'
    }))
    consoleError.mockRestore()
  })

  it('downloads an existing event file', async () => {
    const file = { id: '3', name: 'cv.pdf', size: 1234, type: 'application/pdf' }
    mocks.downloadFile.mockResolvedValue(new Blob(['cv'], { type: 'application/pdf' }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event: { ...event, files: [file] }
    })

    await wrapper.findComponent(FileDetails).vm.$emit('download', file)

    await vi.waitFor(() => {
      expect(mocks.downloadFile).toHaveBeenCalledWith(
        file,
        'o123456789',
        event.idDemarche,
        12
      )
    })
    await vi.waitFor(() => expect(click).toHaveBeenCalled())
    click.mockRestore()
  })

  it('marks existing files for deletion and removes them on submit', async () => {
    const file = { id: '3', name: 'cv.pdf', size: 1234, type: 'application/pdf' }
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event: { ...event, files: [file] }
    })

    const fileDetails = wrapper.findComponent(FileDetails)
    const deleteButton = fileDetails.findAllComponents(UButton).at(-1)!
    await deleteButton.trigger('click')
    wrapper.findComponent(UForm).vm.$emit('submit', { data: {} })

    await vi.waitFor(() => {
      expect(mocks.deleteFile).toHaveBeenCalledWith(
        file,
        'o123456789',
        event.idDemarche,
        12
      )
    })
  })

  it('hides editing actions in read-only mode', async () => {
    const wrapper = await mountWithUApp(EventDescription, {
      creation: false,
      dossierId: 12,
      event,
      readOnly: true
    })

    expect(wrapper.text()).not.toContain('Enregistrer les modifications')
    expect(wrapper.findAll('button[aria-label="Supprimer le contact"]')).toHaveLength(0)
  })
})
