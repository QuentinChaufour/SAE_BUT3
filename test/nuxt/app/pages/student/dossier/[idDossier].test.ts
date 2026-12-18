import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DossierPage from '~/pages/student/dossier/[idDossier].vue'
import { withUApp } from '~~/test/nuxt/utils/utils'

const mocks = vi.hoisted(() => ({
  studentStore: vi.fn(),
  userSession: vi.fn(),
  route: vi.fn(),
  createError: vi.fn()
}))

mockNuxtImport('useConnectedStudentStore', () => mocks.studentStore)
mockNuxtImport('useUserSession', () => mocks.userSession)
mockNuxtImport('useRoute', () => mocks.route)
mockNuxtImport('createError', () => mocks.createError)

const DossierStub = defineComponent({
  name: 'Dossier',
  props: ['numEtu', 'idDossier', 'departementId', 'isreadOnly'],
  setup: props => () => h('div', {
    'data-testid': 'dossier',
    'data-num-etu': props.numEtu,
    'data-id-dossier': props.idDossier,
    'data-departement-id': props.departementId,
    'data-read-only': String(props.isreadOnly)
  })
})

async function mountPage() {
  return mountSuspended(withUApp(DossierPage), {
    global: {
      stubs: {
        Dossier: DossierStub
      }
    }
  })
}

describe('Student dossier page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.route.mockReturnValue({ params: { idDossier: '42' } })
    mocks.userSession.mockReturnValue({
      user: ref({ numId: 'o123456789' })
    })
    mocks.studentStore.mockReturnValue({
      getSelectedPromotion: {
        formation: { idDepartement: 7 }
      },
      isreadOnlyYear: true
    })
  })

  it('delegates dossier rendering and passes route, session and department props', async () => {
    const wrapper = await mountPage()
    const dossier = wrapper.findComponent(DossierStub)

    expect(dossier.props()).toMatchObject({
      numEtu: 'o123456789',
      idDossier: 42,
      departementId: 7,
      isreadOnly: true
    })
  })
})
