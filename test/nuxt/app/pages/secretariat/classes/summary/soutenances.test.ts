import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'

const mocks = vi.hoisted(() => ({
  findManyFormation: vi.fn(),
  findManyStage: vi.fn(),
  findManySoutenance: vi.fn(),
  transaction: vi.fn(),
  query: {} as Record<string, unknown>
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    formation: { findMany: mocks.findManyFormation },
    stage: { findMany: mocks.findManyStage },
    soutenance: { findMany: mocks.findManySoutenance },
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

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: vi.fn()
}))

vi.stubGlobal(
  'getValidatedQuery',
  async (
    event: H3Event & { query?: unknown },
    parse: (query: unknown) => unknown
  ) => parse(event.query)
)

describe('GET /api/classes/summary/soutenances', () => {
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
      { idStage: 11, Inscription: { numEtu: 'E2' } },
      { idStage: 12, Inscription: { numEtu: 'E3' } }
    ])
    mocks.findManySoutenance.mockResolvedValue([
      {
        idSoutenance: 100,
        SoutenanceStage: [{ idStage: 10 }]
      },
      {
        idSoutenance: 100,
        SoutenanceStage: [{ idStage: 11 }]
      },
      {
        idSoutenance: 101,
        SoutenanceStage: [{ idStage: 10 }]
      },
      {
        idSoutenance: 102,
        SoutenanceStage: [{ idStage: 999 }]
      }
    ])
    mocks.transaction.mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries))
  })

  it('rejects a non-integer department id', async () => {
    mocks.query = { idDepartement: 'invalid' }
    const handler = (await import('~~/server/api/classes/summary/soutenances.get')).default
    const event = { query: mocks.query } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).rejects.toMatchObject({ name: 'ZodError' })
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('counts distinct stages and soutenances linked to each formation', async () => {
    const handler = (await import('~~/server/api/classes/summary/soutenances.get')).default
    const event = { query: mocks.query } as unknown as Parameters<typeof handler>[0]

    await expect(handler(event)).resolves.toEqual([
      {
        name: 'Informatique',
        alternance: false,
        stages: 2,
        soutenances: 2
      },
      {
        name: 'Réseaux',
        alternance: true,
        stages: 1,
        soutenances: 0
      }
    ])

    expect(mocks.findManySoutenance).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ annee: '2026-2027' })
    }))
  })
})
