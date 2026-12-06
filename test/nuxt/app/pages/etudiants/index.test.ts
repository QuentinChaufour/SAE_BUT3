import { flushPromises, mount } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Stage } from '~/../shared/types/index'
import EtudiantsIndex from '~/pages/etudiants/index.vue'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn()
}))

mockNuxtImport('$fetch', () => mocks.fetch)

function createStage(idStage: number): Stage {
  return {
    idStage,
    annee: '2026',
    confidentielle: false,
    dateDebut: '2026-01-01',
    dateFin: '2026-01-15',
    description: 'Developpement d’une application',
    idTuteurEntreprise: 1,
    numEnseignant: 'ENS001',
    numEtu: `E${idStage}`,
    titre: 'Stage developpeur',
    type: 'Stage',
    Etudiant: {
      numEtu: `E${idStage}`,
      nom: `Martin${idStage}`,
      prenom: `Alice${idStage}`,
      email: `alice${idStage}@example.test`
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
        siret: '12345678900011',
        telephone: '0102030405',
        email: 'entreprise@example.test',
        ville: 'Bordeaux',
        codePostal: '33000',
        adresse: '10 rue Test',
        nom: `Acme ${idStage}`
      }
    },
    Enseignant: {
      email: 'enseignant@example.test',
      prenom: 'Paul',
      nom: 'Durand',
      numEnseignant: 'ENS001'
    }
  }
}

const EtuListStub = {
  name: 'EtuList',
  props: ['numEtu', 'annee', 'tuteur', 'etu', 'entreprise', 'item'],
  template: '<div class="etu-list" />'
}

const UPaginationStub = {
  name: 'UPagination',
  props: ['page', 'itemsPerPage', 'total', 'showEdges', 'siblingCount'],
  emits: ['update:page', 'click'],
  template: `
    <div>
      <button class="change-page" @click="$emit('update:page', 2)">Page 2</button>
      <button class="validate-page" @click="$emit('click')">Valider</button>
    </div>
  `
}

function mountPage() {
  return mount({
    components: { EtudiantsIndex },
    template: '<Suspense><EtudiantsIndex /></Suspense>'
  }, {
    global: {
      stubs: {
        EtuList: EtuListStub,
        UPagination: UPaginationStub,
        UDashboardPanel: { template: '<div><slot /></div>' },
        UDashboardNavbar: { template: '<div><slot name="leading" /><slot /></div>' },
        UDashboardSidebarCollapse: { template: '<button />' },
        USeparator: { template: '<hr />' }
      }
    }
  })
}

describe('pages/etudiants/index.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('charge la première page et affiche les stages', async () => {
    mocks.fetch.mockResolvedValue({
      listStage: [createStage(1), createStage(2)],
      total: 60
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(mocks.fetch).toHaveBeenCalledWith('/api/etu/etu-list', {
      query: { page: 1 }
    })

    const etuLists = wrapper.findAllComponents({ name: 'EtuList' })
    expect(etuLists).toHaveLength(2)
    expect(etuLists[0]?.props()).toMatchObject({
      numEtu: 'E1',
      annee: '2026',
      entreprise: 'Acme 1',
      tuteur: { nom: 'Durand', prenom: 'P' },
      etu: { nom: 'Martin1', prenom: 'A' }
    })

    const pagination = wrapper.findComponent({ name: 'UPagination' })
    expect(pagination.props('total')).toBe(60)
  })

  it('conserve les valeurs de fallback pour les champs optionnels', async () => {
    const stage = createStage(1)
    stage.Enseignant = null as unknown as Stage['Enseignant']
    stage.Etudiant.nom = null
    stage.Etudiant.prenom = null

    mocks.fetch.mockResolvedValue({ listStage: [stage], total: 1 })

    const wrapper = mountPage()
    await flushPromises()

    const etuList = wrapper.findComponent({ name: 'EtuList' })
    expect(etuList.props('tuteur')).toEqual({ nom: '', prenom: '' })
    expect(etuList.props('etu')).toEqual({ nom: '', prenom: '' })
  })

  it('met à jour la page puis recharge les stages', async () => {
    mocks.fetch.mockResolvedValue({ listStage: [createStage(1)], total: 21 })

    const wrapper = mountPage()
    await flushPromises()

    const pagination = wrapper.findComponent({ name: 'UPagination' })
    await pagination.find('.change-page').trigger('click')
    await flushPromises()

    await pagination.find('.validate-page').trigger('click')
    await flushPromises()

    expect(mocks.fetch).toHaveBeenLastCalledWith('/api/etu/etu-list', {
      query: { page: 2 }
    })
  })

  it('affiche une page vide si aucun stage n’est retourné', async () => {
    mocks.fetch.mockResolvedValue({ listStage: [], total: 0 })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.findAllComponents({ name: 'EtuList' })).toHaveLength(0)
  })

  it('gère les erreurs de chargement sans planter la page', async () => {
    mocks.fetch.mockRejectedValue(new Error('Erreur API'))

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.findAllComponents({ name: 'EtuList' })).toHaveLength(0)
  })
})
