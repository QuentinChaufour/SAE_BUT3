import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EtudiantStage } from '~/../shared/types/index'
import EtudiantDetails from '~/pages/students/[id].vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  useConnectedPersonnelStore: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)
mockNuxtImport('definePageMeta', () => vi.fn())
mockNuxtImport('useConnectedPersonnelStore', () => mocks.useConnectedPersonnelStore)

vi.mock('vue-router', async (importOriginal) => {
  const original = await importOriginal<typeof import('vue-router')>()

  return {
    ...original,
    useRoute: () => ({ params: { id: 'E001' } })
  }
})

function createStage(overrides: Partial<EtudiantStage> = {}): EtudiantStage {
  return {
    idStage: 1,
    idInscription: 1,
    annee: '2026',
    confidentielle: false,
    dateDebut: new Date('2026-01-01'),
    dateFin: new Date('2026-01-15'),
    description: 'Description du stage',
    idTuteurEntreprise: 1,
    numEnseignant: 'ENS001',
    numEtu: 'E001',
    titre: 'Stage développeur',
    type: 'Stage',
    Etudiant: {
      numEtu: 'E001',
      nom: 'Martin',
      prenom: 'Alice',
      email: 'alice.martin@example.test'
    },
    TuteurEntreprise: {
      idEntreprise: 1,
      idTuteurEntreprise: 1,
      email: 'tuteur@example.test',
      telephone: '0102030405',
      prenom: 'Jean',
      nom: 'Dupont',
      Entreprise: {
        idEntreprise: 1,
        nomEtab: null,
        siret: '12345678900011',
        ville: 'Bordeaux',
        codePostal: '33000',
        adresse: '10 rue Test',
        nom: 'Acme',
        pays: 'France'
      }
    },
    Enseignant: {
      email: 'enseignant@example.test',
      prenom: 'Paul',
      nom: 'Durand',
      numEnseignant: 'ENS001'
    },
    ...overrides
  }
}

function mountPage() {
  return mount({
    components: { EtudiantDetails },
    template: '<Suspense><EtudiantDetails /></Suspense>'
  }, {
    global: {
      stubs: {
        UDashboardPanel: { template: '<div><slot /></div>' },
        UDashboardNavbar: { template: '<div><slot name="leading" /><slot /></div>' },
        UDashboardSidebarCollapse: { template: '<button />' },
        UAvatar: { props: ['src', 'size'], template: '<div />' },
        UButton: { props: ['color'], template: '<button><slot /></button>' },
        UTabs: {
          props: ['items'],
          template: '<div><slot name="stage" /><slot name="soutenance" /></div>'
        },
        UFormField: {
          props: ['label', 'name'],
          template: '<div><label>{{ label }}</label><slot /></div>'
        },
        UInput: {
          name: 'UInput',
          props: ['modelValue', 'placeholder'],
          emits: ['update:modelValue'],
          template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />'
        },
        USeparator: { template: '<hr />' }
      }
    }
  })
}

describe('pages/students/[id].vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useConnectedPersonnelStore.mockReturnValue({
      getSelectedDepartment: { departement: { id: 1 } },
      getCurrentYear: '2025-2026'
    })
  })

  it('charge le stage demandé avec l’identifiant de la route', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [createStage()] })

    const wrapper = mountPage()
    await flushPromises()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/students/E001/stage', {
      query: { idDepartement: 1, currentYear: '2025-2026' }
    })
    expect(wrapper.text()).toContain('Alice MARTIN')
  })

  it('initialise les champs avec les informations du stage', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [createStage()] })

    const wrapper = mountPage()
    await flushPromises()

    const inputs = wrapper.findAllComponents({ name: 'UInput' })
    expect(inputs).toHaveLength(4)
    expect(inputs[0]?.props('modelValue')).toBe('Stage développeur')
    expect(inputs[1]?.props('modelValue')).toBe('Description du stage')
    expect(inputs[2]?.props('modelValue')).toBe('Default')
    expect(inputs[3]?.props('modelValue')).toBe('D. Jean')
  })

  it('met à jour les quatre champs éditables', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [createStage()] })

    const wrapper = mountPage()
    await flushPromises()

    const inputs = wrapper.findAllComponents({ name: 'UInput' })

    inputs[0]?.vm.$emit('update:modelValue', 'Nouveau titre')
    inputs[1]?.vm.$emit('update:modelValue', 'Nouvelle description')
    inputs[2]?.vm.$emit('update:modelValue', '12 semaines')
    inputs[3]?.vm.$emit('update:modelValue', 'M. Martin')
    await wrapper.vm.$nextTick()

    expect(inputs[0]?.props('modelValue')).toBe('Nouveau titre')
    expect(inputs[1]?.props('modelValue')).toBe('Nouvelle description')
    expect(inputs[2]?.props('modelValue')).toBe('12 semaines')
    expect(inputs[3]?.props('modelValue')).toBe('M. Martin')
  })

  it('utilise les valeurs par défaut quand les données optionnelles sont nulles', async () => {
    const stage = createStage({
      titre: null,
      description: null,
      dateDebut: null,
      dateFin: null,
      numEnseignant: null
    })
    stage.TuteurEntreprise.nom = null
    stage.TuteurEntreprise.prenom = null
    stage.Etudiant.nom = null
    stage.Etudiant.prenom = null

    mocks.fetch.mockResolvedValue({ leStage: [stage] })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Tuteur universitaire non défini')

    const inputs = wrapper.findAllComponents({ name: 'UInput' })
    expect(inputs[0]?.props('modelValue')).toBe('Default')
    expect(inputs[1]?.props('modelValue')).toBe('Default')
    expect(inputs[3]?.props('modelValue')).toBe('Default. Default')
  })

  it('affiche le tuteur universitaire lorsque numEnseignant est défini', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [createStage()] })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Tuteur universitaire')
    expect(wrapper.text()).toContain('P. Durand')
    expect(wrapper.text()).not.toContain('Tuteur universitaire non défini')
  })

  it('propose une affectation lorsque aucun tuteur universitaire n’est défini', async () => {
    mocks.fetch.mockResolvedValue({
      leStage: [createStage({ numEnseignant: null })]
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Tuteur universitaire non défini')
    expect(wrapper.text()).toContain('Me proposer')
  })

  it('reste utilisable si aucune donnée n’est retournée', async () => {
    mocks.fetch.mockResolvedValue({ leStage: [] })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Tuteur universitaire non défini')
    expect(mocks.fetch).toHaveBeenCalled()
  })

  it('gère une erreur de chargement sans planter la page', async () => {
    mocks.fetch.mockRejectedValue(new Error('Erreur API'))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Tuteur universitaire non défini')
    expect(consoleError).toHaveBeenCalledWith(expect.any(Error))

    consoleError.mockRestore()
  })
})
