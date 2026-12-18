import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findMany: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    enseignant: {
      findMany: mocks.findMany
    }
  }
}))

vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal(
  'getValidatedQuery',
  async (
    event: { context: { query: unknown } },
    validate: (query: unknown) => unknown
  ) => validate(event.context.query)
)

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: vi.fn()
}))

describe('GET /api/teachers/list-quotas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findMany.mockResolvedValue([
      {
        nom: 'Durand',
        prenom: 'Alice',
        AnneeEnseignant: [
          {
            QuotaEnseignant: [
              {
                idFormation: 1,
                quotaTuteurs: 2,
                Formation: { nomFormation: 'Informatique', alternance: false }
              },
              {
                idFormation: 2,
                quotaTuteurs: 3,
                Formation: { nomFormation: 'Réseaux', alternance: true }
              }
            ]
          }
        ],
        Stage: [
          {
            idStage: 10,
            Inscription: { idFormation: 1 }
          },
          {
            idStage: 11,
            Inscription: { idFormation: 1 }
          },
          {
            idStage: 12,
            Inscription: { idFormation: 2 }
          }
        ]
      },
      {
        nom: null,
        prenom: null,
        AnneeEnseignant: [],
        Stage: []
      }
    ])
  })

  it('rejects a non-integer department id', async () => {
    const handler = (await import('~~/server/api/teachers/list-quotas.get')).default
    const event = {
      context: { query: { idDepartement: 'invalid', year: '2025-2026' } }
    } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).rejects.toThrow()
    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('rejects a missing year', async () => {
    const handler = (await import('~~/server/api/teachers/list-quotas.get')).default
    const event = {
      context: { query: { idDepartement: '7' } }
    } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).rejects.toThrow()
    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('returns teacher names and stage counts by formation quota for the requested year', async () => {
    const handler = (await import('~~/server/api/teachers/list-quotas.get')).default
    const event = {
      context: { query: { idDepartement: '7', year: '2025-2026' } }
    } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).resolves.toEqual([
      {
        'Nom': 'DURAND Alice',
        'Stage Informatique': '2/2',
        'Alternance Réseaux': '1/3'
      },
      {
        Nom: ''
      }
    ])

    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        AnneeEnseignant: {
          some: {
            idDepartement: 7,
            annee: '2025-2026'
          }
        }
      },
      select: expect.objectContaining({
        AnneeEnseignant: {
          where: {
            idDepartement: 7,
            annee: '2025-2026'
          },
          select: expect.any(Object)
        },
        Stage: {
          where: {
            Inscription: {
              is: {
                annee: '2025-2026'
              }
            }
          },
          select: expect.any(Object)
        }
      })
    }))
  })
})
