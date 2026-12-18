import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  params: {} as Record<string, unknown>,
  query: {} as Record<string, unknown>,
  checkAuthWithDepartmentsCheck: vi.fn(),
  findMany: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    stage: {
      findMany: mocks.findMany
    }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
}))
vi.stubGlobal(
  'getValidatedRouterParams',
  async (
    event: H3Event,
    parse: (params: unknown) => unknown
  ) => parse(event.context.params ?? mocks.params)
)
vi.stubGlobal(
  'getValidatedQuery',
  async (
    event: H3Event,
    parse: (query: unknown) => unknown
  ) => parse(event.context.query ?? mocks.query)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

const baseParams = { numEtu: 'E001' }
const baseQuery = { idDepartement: '7', currentYear: '2026-2027' }

function createEvent(
  params: Record<string, unknown> = baseParams,
  query: Record<string, unknown> = baseQuery
): H3Event {
  return { context: { params, query } } as unknown as H3Event
}

describe('GET /api/students/:numEtu/stage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findMany.mockResolvedValue([
      {
        idStage: 11,
        type: true,
        titre: 'Stage de développement',
        Inscription: {
          annee: '2026-2027',
          numEtu: 'E001',
          AnneeUniversitaire: { annee: '2026-2027' },
          Etudiant: { nom: 'Durand' }
        },
        TuteurEntreprise: { Entreprise: { nom: 'Entreprise' } },
        Enseignant: { idPersonnel: 3 }
      }
    ])
  })

  it('returns the student stages with enrollment details', async () => {
    const handler = (await import('~~/server/api/students/[numEtu]/stage.get')).default

    await expect(handler(createEvent())).resolves.toEqual({
      leStage: [
        {
          idStage: 11,
          type: 'Alternance',
          titre: 'Stage de développement',
          annee: '2026-2027',
          numEtu: 'E001',
          AnneeUniversitaire: { annee: '2026-2027' },
          Etudiant: { nom: 'Durand' },
          TuteurEntreprise: { Entreprise: { nom: 'Entreprise' } },
          Enseignant: { idPersonnel: 3 }
        }
      ]
    })

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        Inscription: {
          numEtu: 'E001',
          annee: '2026-2027',
          Formation: { idDepartement: 7 }
        }
      },
      include: {
        TuteurEntreprise: { include: { Entreprise: true } },
        Enseignant: true,
        Inscription: {
          include: {
            AnneeUniversitaire: true,
            Etudiant: true
          }
        }
      }
    })
  })

  it('converts a non-alternance stage type to Stage', async () => {
    mocks.findMany.mockResolvedValue([
      {
        type: false,
        Inscription: {
          annee: '2026-2027',
          numEtu: 'E001',
          AnneeUniversitaire: {},
          Etudiant: {}
        }
      }
    ])
    const handler = (await import('~~/server/api/students/[numEtu]/stage.get')).default

    await expect(handler(createEvent())).resolves.toMatchObject({
      leStage: [{ type: 'Stage' }]
    })
  })

  it('returns not found when no stage matches', async () => {
    mocks.findMany.mockResolvedValue([])
    const handler = (await import('~~/server/api/students/[numEtu]/stage.get')).default

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
  })

  it.each([
    ['an empty student number', { numEtu: '' }, baseQuery],
    ['a non-numeric department ID', baseParams, { ...baseQuery, idDepartement: 'abc' }],
    ['a non-consecutive university year', baseParams, { ...baseQuery, currentYear: '2026-2028' }]
  ])('rejects %s before querying stages', async (_description, params, query) => {
    const handler = (await import('~~/server/api/students/[numEtu]/stage.get')).default

    await expect(handler(createEvent(params, query))).rejects.toThrow()

    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('authorizes secretaries and teachers', async () => {
    const handler = (await import('~~/server/api/students/[numEtu]/stage.get')).default

    await handler(createEvent())

    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(
      expect.anything(),
      7,
      [UserRole.Secretary, UserRole.Teacher]
    )
  })
})
