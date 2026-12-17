import { UButton, UCheckbox, UInput, UTextarea } from '#components'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Dossier from '~/components/dossier/Dossier.vue'
import { withUApp } from '../../../utils/utils'
import { Demarche_Source, Recherche_Stage_Status } from '~~/generated/prisma/enums'

const mocks = vi.hoisted(() => ({
  store: undefined as unknown as ReturnType<typeof createStore>,
  navigateTo: vi.fn(),
  showError: vi.fn(),
  toast: { add: vi.fn() }
}))

function createStore() {
  return reactive({
    dossier: null as null | {
      idRecherche: number
      titre: string
      description: string
      alternance: boolean
      status: string
      Entreprise: {
        nom: string
        nomEtab: string | null
        adresse: string
        codePostal: string
        ville: string
      }
    },
    events: [] as Array<{
      idDemarche: number
      titre: string
      description: string
      date: string
      status: string
      source: string
      contacts: unknown[]
      files?: Array<{ id: string, name: string, size: number, type: string }>
    }>,
    contacts: [] as unknown[],
    dossierTags: [] as Array<{ idTag: number, nomTag: string }>,
    getDossierId: 42,
    getStatus: Recherche_Stage_Status.AttenteEnvoi,
    initState: vi.fn().mockResolvedValue(undefined),
    updateDossier: vi.fn().mockResolvedValue(undefined),
    createEvent: vi.fn(),
    updateEvent: vi.fn().mockResolvedValue(undefined),
    deleteEvent: vi.fn().mockResolvedValue(undefined),
    uploadFiles: vi.fn().mockResolvedValue(undefined),
    updateContacts: vi.fn(),
    deleteContact: vi.fn(),
    downloadFile: vi.fn()
  })
}

mockNuxtImport('useDossierStore', () => () => mocks.store)
mockNuxtImport('navigateTo', () => mocks.navigateTo)
mockNuxtImport('showError', () => mocks.showError)
mockNuxtImport('useToast', () => () => mocks.toast)

const EventsManagementStub = defineComponent({
  name: 'EventsManagement',
  props: ['events', 'dossierId', 'readOnly'],
  emits: ['updated', 'deleted'],
  setup: (_, { slots }) => () => h('div', [
    h('span', 'events-management'),
    slots.header_action?.()
  ])
})

const EventDescriptionStub = defineComponent({
  name: 'EventDescription',
  props: ['creation', 'dossierId', 'state'],
  emits: ['created'],
  setup: () => () => h('div', 'event-description')
})

const DossierTagSelectionStub = defineComponent({
  name: 'DossierTagSelection',
  props: ['tags', 'idDepartement', 'idDossier', 'readOnly'],
  emits: ['update:tags'],
  setup: () => () => h('div', 'tag-selection')
})

const USlideoverStub = defineComponent({
  name: 'USlideover',
  props: ['open', 'title'],
  emits: ['update:open'],
  setup(props, { emit, slots }) {
    return () => h('div', { 'data-open': props.open }, [
      h('button', {
        'data-testid': 'toggle-event-creation',
        'onClick': () => emit('update:open', !props.open)
      }, 'Toggle event creation'),
      props.open ? slots.body?.() : null
    ])
  }
})

const ContactCardStub = defineComponent({
  name: 'ContactCard',
  setup: () => () => h('div', 'contact-card')
})

const ContactFormStub = defineComponent({
  name: 'ContactForm',
  props: ['contact', 'dossierId', 'readOnly'],
  emits: ['updated', 'deleted'],
  setup: () => () => h('div', 'contact-form')
})

const FileDetailsStub = defineComponent({
  name: 'FileDetails',
  props: ['files', 'readOnly', 'dossierId'],
  emits: ['download'],
  setup: () => () => h('div', 'file-details')
})

const UAccordionStub = defineComponent({
  name: 'UAccordion',
  props: ['items'],
  setup(props, { slots }) {
    return () => h('div', (props.items as Array<Record<string, unknown>>).flatMap(item => [
      slots.default?.({ item }),
      slots.content?.({ item })
    ]))
  }
})

async function mountDossier(props: { isreadOnly?: boolean } = {}) {
  return mountSuspended(withUApp(Dossier, {
    numEtu: 'o123456789',
    idDossier: 42,
    departementId: 7,
    isreadOnly: props.isreadOnly ?? false
  }), {
    global: {
      stubs: {
        EventsManagement: EventsManagementStub,
        EventDescription: EventDescriptionStub,
        DossierTagSelection: DossierTagSelectionStub,
        ContactCard: ContactCardStub,
        ContactForm: ContactFormStub,
        FileDetails: FileDetailsStub,
        USlideover: USlideoverStub,
        UAccordion: UAccordionStub,
        UTooltip: { template: '<span><slot /></span>' }
      }
    }
  })
}

function setLoadedDossier() {
  mocks.store.dossier = {
    idRecherche: 42,
    titre: 'Stage développeur',
    description: 'Recherche de stage',
    alternance: false,
    status: Recherche_Stage_Status.AttenteEnvoi,
    Entreprise: {
      nom: 'Acme',
      nomEtab: 'Campus',
      adresse: '1 rue du Test',
      codePostal: '75000',
      ville: 'Paris'
    }
  }
  mocks.store.events = [{
    idDemarche: 8,
    titre: 'Entretien',
    description: 'Premier échange',
    date: '2026-11-07',
    status: Recherche_Stage_Status.Entretien,
    source: Demarche_Source.Telephone,
    contacts: [],
    files: [{ id: '3', name: 'cv.pdf', size: 1234, type: 'application/pdf' }]
  }]
  mocks.store.contacts = [{
    idContact: 1,
    nom: 'Dupont',
    prenom: 'Jean'
  }]
  mocks.store.dossierTags = [{ idTag: 1, nomTag: 'Java' }]
}

describe('Dossier', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.store = createStore()
    mocks.toast.add.mockReset()
  })

  it('shows a loading state and initializes the dossier on mount', async () => {
    const wrapper = await mountDossier()

    expect(wrapper.text()).toContain('Chargement du dossier...')
    expect(mocks.store.initState).toHaveBeenCalledWith('o123456789', 42)
  })

  it('renders dossier details, contacts and files once loaded', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()

    expect(wrapper.text()).toContain('Mission : Stage développeur')
    expect(wrapper.text()).toContain('Acme')
    expect(wrapper.text()).toContain('Campus')
    expect(wrapper.findComponent(EventsManagementStub).props('dossierId')).toBe(42)
    expect(wrapper.findComponent(FileDetailsStub).props('files')).toHaveLength(1)
  })

  it('updates dossier fields after blur', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()
    const inputs = wrapper.findAllComponents(UInput)
    const textarea = wrapper.findComponent(UTextarea)

    await inputs.find(input => input.props('modelValue') === 'Stage développeur')!
      .vm.$emit('update:modelValue', 'Nouveau titre')
    await textarea.vm.$emit('update:modelValue', 'Nouvelle description')
    await inputs.find(input => input.props('modelValue') === 'Nouveau titre')!.find('input').trigger('blur')
    await textarea.find('textarea').trigger('blur')

    await vi.waitFor(() => {
      expect(mocks.store.updateDossier).toHaveBeenCalledWith('o123456789', {
        titre: 'Nouveau titre',
        description: 'Nouvelle description',
        alternance: false
      })
    })
  })

  it('creates an event and uploads its files', async () => {
    setLoadedDossier()
    mocks.store.createEvent.mockResolvedValue({ idDemarche: 9 })
    const wrapper = await mountDossier()

    await wrapper.findAllComponents(UButton).find(button => button.text() === 'Ajouter un événement')!.trigger('click')
    const eventDescription = wrapper.findComponent(EventDescriptionStub)
    const event = {
      idDemarche: 0,
      titre: 'Entretien',
      description: '',
      date: '2026-11-07',
      status: Recherche_Stage_Status.Entretien,
      source: Demarche_Source.Telephone,
      contacts: []
    }
    const files = [new File(['cv'], 'cv.pdf', { type: 'application/pdf' })]

    await eventDescription.vm.$emit('created', event, files)

    expect(mocks.store.createEvent).toHaveBeenCalledWith('o123456789', event)
    expect(mocks.store.uploadFiles).toHaveBeenCalledWith(files, 'o123456789', 9, 42)
  })

  it('forwards event updates and deletions to the store', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()
    const management = wrapper.findComponent(EventsManagementStub)
    const event = mocks.store.events[0]

    await management.vm.$emit('updated', event, [])
    await management.vm.$emit('deleted', event)

    expect(mocks.store.updateEvent).toHaveBeenCalledWith('o123456789', event)
    expect(mocks.store.deleteEvent).toHaveBeenCalledWith('o123456789', event)
  })

  it('hides editing controls in read-only mode', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier({ isreadOnly: true })

    expect(wrapper.text()).not.toContain('Ajouter un événement')
    expect(wrapper.findComponent(EventsManagementStub).props('readOnly')).toBe(true)
    expect(wrapper.findComponent(DossierTagSelectionStub).props('readOnly')).toBe(true)
  })

  it('reports dossier initialization failures', async () => {
    mocks.store.initState.mockRejectedValueOnce(new Error('Network error'))
    await mountDossier()

    await vi.waitFor(() => {
      expect(mocks.showError).toHaveBeenCalledWith(expect.objectContaining({
        statusCode: 500,
        message: 'Failed to load dossier data with id 42'
      }))
    })
  })

  it('renders fallback placeholders for missing company and empty dossier data', async () => {
    setLoadedDossier()
    mocks.store.dossier!.Entreprise = {
      nom: '',
      nomEtab: null,
      adresse: '',
      codePostal: '',
      ville: ''
    }
    mocks.store.contacts = []
    mocks.store.events = []

    const wrapper = await mountDossier()

    expect(wrapper.text()).toContain('Aucune entreprise associée')
    expect(wrapper.text()).toContain('Aucune adresse associée')
    expect(wrapper.text()).toContain('Aucun code postal associé')
    expect(wrapper.text()).toContain('Aucune ville associée')
    expect(wrapper.text()).toContain('Aucun contact au cours de la recherche.')
    expect(wrapper.text()).toContain('Aucun fichier téléversé au cours de la recherche.')
  })

  it('forwards contact updates and deletions', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()
    const contactForm = wrapper.findComponent(ContactFormStub)
    const contact = mocks.store.contacts[0] as Record<string, unknown>

    await contactForm.vm.$emit('updated', { ...contact, prenom: 'Pierre' })
    await contactForm.vm.$emit('deleted', 1)

    expect(mocks.store.updateContacts).toHaveBeenCalledWith(expect.objectContaining({
      prenom: 'Pierre',
      label: 'Pierre Dupont',
      value: '1',
      content: ''
    }))
    expect(mocks.store.deleteContact).toHaveBeenCalledWith(1)
  })

  it('updates the dossier alternance value when its checkbox changes', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()

    await wrapper.findComponent(UCheckbox).vm.$emit('update:modelValue', true)

    await vi.waitFor(() => {
      expect(mocks.store.updateDossier).toHaveBeenCalledWith('o123456789', {
        titre: 'Stage développeur',
        description: 'Recherche de stage',
        alternance: true
      })
    })
  })

  it('updates dossier tags through the child model binding', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()
    const tags = [{ idTag: 2, nomTag: 'Python' }]

    await wrapper.findComponent(DossierTagSelectionStub).vm.$emit('update:tags', tags)

    expect(mocks.store.dossierTags).toEqual(tags)
  })

  it('tracks the event creation slideover open state', async () => {
    setLoadedDossier()
    const wrapper = await mountDossier()
    const slideover = wrapper.findComponent(USlideoverStub)

    await slideover.vm.$emit('update:open', true)

    expect(slideover.props('open')).toBe(true)
    expect(wrapper.findComponent(EventDescriptionStub).exists()).toBe(true)
  })

  it('downloads a file associated with an event', async () => {
    setLoadedDossier()
    mocks.store.downloadFile.mockResolvedValue(new Blob(['cv'], { type: 'application/pdf' }))
    const createObjectURL = vi.fn(() => 'blob:test')
    const revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const wrapper = await mountDossier()
    await wrapper.findComponent(FileDetailsStub).vm.$emit('download', mocks.store.events[0].files![0])

    await vi.waitFor(() => {
      expect(mocks.store.downloadFile).toHaveBeenCalledWith(
        expect.objectContaining({ id: '3' }),
        'o123456789',
        8,
        42
      )
    })
    await vi.waitFor(() => expect(click).toHaveBeenCalled())
    click.mockRestore()
  })

  it('reports files that are not associated with an event', async () => {
    setLoadedDossier()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const wrapper = await mountDossier()
    const missingFile = { id: 'missing', name: 'missing.pdf', size: 0, type: 'application/pdf' }

    await wrapper.findComponent(FileDetailsStub).vm.$emit('download', missingFile)

    expect(mocks.store.downloadFile).not.toHaveBeenCalled()
    expect(mocks.toast.add).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Erreur',
      description: 'Erreur lors du téléchargement du fichier',
      color: 'error'
    }))
    expect(consoleError).toHaveBeenCalledWith(
      'Error downloading file:',
      expect.objectContaining({ statusCode: 404 })
    )
    consoleError.mockRestore()
  })

  it('navigates back from the loading and loaded states', async () => {
    const loadingWrapper = await mountDossier()
    await loadingWrapper.findAllComponents(UButton).find(button => button.text() === 'Retour')!.trigger('click')
    expect(mocks.navigateTo).toHaveBeenCalledWith('/student/search')

    mocks.navigateTo.mockClear()
    setLoadedDossier()
    const loadedWrapper = await mountDossier()
    await loadedWrapper.findAllComponents(UButton).find(button => button.text() === 'Retour')!.trigger('click')
    expect(mocks.navigateTo).toHaveBeenCalledWith('/student/search')
  })

  it('reports event creation failures', async () => {
    setLoadedDossier()
    mocks.store.createEvent.mockRejectedValueOnce(new Error('Create failed'))
    const wrapper = await mountDossier()

    await wrapper.findAllComponents(UButton).find(button => button.text() === 'Ajouter un événement')!.trigger('click')
    await wrapper.findComponent(EventDescriptionStub).vm.$emit('created', mocks.store.events[0], [])

    await vi.waitFor(() => {
      expect(mocks.toast.add).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Erreur',
        description: expect.stringContaining('création')
      }))
    })
  })
})
