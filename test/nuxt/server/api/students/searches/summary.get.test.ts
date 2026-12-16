import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'

import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { Recherche_Stage_Status } from '~~/generated/prisma/enums'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    etudiant: {
      findMany: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuth: vi.fn()
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal(
  'getValidatedQuery',
  async (event: H3Event & { query?: unknown }, parse: (query: unknown) => unknown) =>
    parse(event.query)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

let handler: typeof import('~~/server/api/students/searches/summary.get')['default']

describe('GET /api/students/searches/summary', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    handler = (await import('~~/server/api/students/searches/summary.get')).default
  })

  it('returns each student with candidature count and most relevant status', async () => {
    vi.mocked(prisma.etudiant.findMany).mockResolvedValue([
      {
        numEtu: 'o123456789',
        nom: 'Martin',
        prenom: 'Alice',
        Inscription: [{
          idInscription: 1,
          annee: '2025-2026',
          Formation: { nomFormation: 'BUT3 Informatique' },
          RechercheStage: [
            { status: Recherche_Stage_Status.AttenteEnvoi },
            { status: Recherche_Stage_Status.Entretien }
          ]
        }]
      }
    ] as never)

    const event = {
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual([{
      numEtu: 'o123456789',
      nom: 'Martin',
      prenom: 'Alice',
      promotion: 'BUT3 Informatique',
      statusRecherche: Recherche_Stage_Status.Entretien,
      nbCandidatures: 2
    }])
  })

  it('returns zero candidatures and no status when the student has no matching inscription', async () => {
    vi.mocked(prisma.etudiant.findMany).mockResolvedValue([
      {
        numEtu: 'o987654321',
        nom: 'Durand',
        prenom: 'Paul',
        Inscription: []
      }
    ] as never)

    const event = {
      query: { year: '2026-2027', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual([{
      numEtu: 'o987654321',
      nom: 'Durand',
      prenom: 'Paul',
      promotion: undefined,
      statusRecherche: undefined,
      nbCandidatures: 0
    }])
  })

  it('returns an empty array when no students are found', async () => {
    vi.mocked(prisma.etudiant.findMany).mockResolvedValue([] as never)
    const event = {
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual([])
  })

  it('rejects invalid query parameters', async () => {
    const event = {
      query: { year: 'invalid', departementId: '-1' }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.etudiant.findMany).not.toHaveBeenCalled()
  })
})
