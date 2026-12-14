import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Stage } from '~/../shared/types/index'
import EtuList from '~/components/soutenance/EtuList.vue'

const navigateToMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))

mockNuxtImport('navigateTo', () => navigateToMock)

function createStage(overrides: Partial<Stage> = {}): Stage {
  return {
    idStage: 1,
    idInscription: 1,
    confidentielle: false,
    dateDebut: new Date('2026-01-01'),
    dateFin: new Date('2026-01-15'),
    description: 'Developpement d’une application',
    idTuteurEntreprise: 1,
    numEnseignant: 'p0001',
    titre: 'Stage developpeur',
    type: false,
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
    Inscription: {
      idInscription: 1,
      numEtu: 'E001',
      idFormation: 1,
      annee: '2026',
      dateInscription: new Date('2026-01-01'),
      dateDepart: null,
      Etudiant: {
        numEtu: 'E001',
        nom: 'Martin',
        prenom: 'Alice',
        email: 'alice.martin@example.test'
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

function mountEtuList(props: {
  numEtu: string
  annee?: string
  tuteur?: { nom: string, prenom: string }
  etu?: { nom: string, prenom: string }
  entreprise?: string
  item?: Stage
}) {
  return mount(EtuList, {
    props,
    global: {
      stubs: {
        UModal: {
          template: '<div><slot /><slot name="body" /></div>'
        },
        UIcon: {
          name: 'UIcon',
          props: ['name'],
          template: '<button :data-icon="name" @click="$emit(\'click\')"><slot /></button>'
        },
        USeparator: {
          props: ['label'],
          template: '<div>{{ label }}</div>'
        },
        Placeholder: {
          template: '<div />'
        }
      }
    }
  })
}

describe('EtuList.vue', () => {
  it('affiche les informations principales de l’étudiant', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      annee: '3ème année',
      entreprise: 'Acme',
      etu: { prenom: 'Alice', nom: 'Martin' },
      tuteur: { prenom: 'Jean', nom: 'Dupont' },
      item: createStage()
    })

    expect(wrapper.text()).toContain('Alice. Martin')
    expect(wrapper.text()).toContain('3ème année')
    expect(wrapper.text()).toContain('Acme')
    expect(wrapper.text()).toContain('Jean. Dupont')
  })

  it('affiche Libre lorsqu’aucun tuteur n’est renseigné', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      tuteur: { prenom: '', nom: '' },
      item: createStage()
    })

    expect(wrapper.text()).toContain('Libre')
  })

  it('affiche les informations du tuteur de stage', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: createStage()
    })

    expect(wrapper.text()).toContain('Paul Durand')
    expect(wrapper.text()).toContain('ENS001')
    expect(wrapper.text()).toContain('enseignant@example.test')
  })

  it('affiche un message lorsqu’aucun enseignant n’est attribué', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: {
        ...createStage(),
        Enseignant: null
      } as unknown as Stage
    })

    expect(wrapper.text()).toContain('Aucun enseignant attribué')
  })

  it('calcule et affiche deux semaines entre les dates', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: createStage({
        dateDebut: new Date('2026-01-01'),
        dateFin: new Date('2026-01-15')
      })
    })

    expect(wrapper.text()).toContain('01/01/2026')
    expect(wrapper.text()).toContain('15/01/2026')
    expect(wrapper.text()).toContain('(2 semaines)')
  })

  it('affiche zéro semaine si une date est absente', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: createStage({ dateDebut: null, dateFin: null })
    })

    expect(wrapper.text()).toContain('(0 semaines)')
  })

  it('affiche l’état de confidentialité du stage', () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: createStage({ confidentielle: true })
    })

    expect(wrapper.text()).toContain('Ce stage est confidentiel')
  })

  it('redirige vers le profil étudiant au clic sur la flèche', async () => {
    const wrapper = mountEtuList({
      numEtu: 'o0000001',
      item: createStage()
    })

    const icons = wrapper.findAllComponents({ name: 'UIcon' })
    await icons[icons.length - 1]?.trigger('click')

    expect(navigateToMock).toHaveBeenCalledWith('/students/o0000001')
  })
})
