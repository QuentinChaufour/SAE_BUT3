import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findManyFormation: vi.fn(),
  findManyStage: vi.fn(),
  transaction: vi.fn(),
  query: {} as Record<string, unknown>
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    formation: { findMany: mocks.findManyFormation },
    stage: { findMany: mocks.findManyStage },
    $transaction: mocks.transaction
  }
}))

vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

vi.stubGlobal('getValidatedQuery', async (event: { query?: unknown }, validate: (data: unknown) => unknown) =>
  validate(event.query ?? {})
)

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: vi.fn()
}))

describe('GET /api/classes/summary/stages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.query = { idDepartement: '7', currentYear: '2026-2027' }
    mocks.findManyFormation.mockResolvedValue([
      {
        nomFormation: 'Informatique',
        alternance: false,
        Inscription: [{ numEtu: 'E1' }, { numEtu: 'E2' }]
      },
      {
        nomFormation: 'Réseaux',
        alternance: true,
        Inscription: [{ numEtu: 'E3' }]
      }
    ])
    mocks.findManyStage.mockResolvedValue([
      { idStage: 10, Inscription: { numEtu: 'E1' } },
      { idStage: 10, Inscription: { numEtu: 'E1' } },
      { idStage: 11, Inscription: { numEtu: 'E2' } },
      { idStage: 12, Inscription: { numEtu: 'OTHER' } }
    ])
    mocks.transaction.mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries))
  })

  it('rejects a non-integer department id', async () => {
    mocks.query = { idDepartement: 'invalid' }
    const handler = (await import('~~/server/api/classes/summary/stages.get')).default
    const event = { query: mocks.query } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).rejects.toMatchObject({ name: 'ZodError' })
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('counts students and distinct stages for each formation', async () => {
    const handler = (await import('~~/server/api/classes/summary/stages.get')).default
    const event = { query: mocks.query } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).resolves.toEqual([
      {
        name: 'Informatique',
        etudiants: 2,
        alternance: false,
        stages: 2
      },
      {
        name: 'Réseaux',
        etudiants: 1,
        alternance: true,
        stages: 0
      }
    ])

    expect(mocks.findManyFormation).toHaveBeenCalledWith(expect.objectContaining({
      where: { idDepartement: 7 }
    }))
    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        Inscription: {
          is: expect.objectContaining({ annee: '2026-2027' })
        }
      })
    }))
  })
})
