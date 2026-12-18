import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findManyStage: vi.fn(),
  countStage: vi.fn(),
  checkAuthWithDepartmentsCheck: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    stage: {
      findMany: mocks.findManyStage,
      count: mocks.countStage
    }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error)
)

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
}))

vi.stubGlobal(
  'getValidatedQuery',
  async (
    event: H3Event,
    parse: (query: unknown) => unknown
  ) => parse(event.context.query)
)

const baseQuery = {
  year: '2025-2026',
  idDepartement: '7'
}

function createEvent(query: Record<string, unknown> = baseQuery): H3Event {
  return { context: { query } } as unknown as H3Event
}

describe('GET /api/students/stages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findManyStage.mockResolvedValue([
      { idStage: 1, numEtu: 'E001' },
      { idStage: 2, numEtu: 'E002' }
    ])
    mocks.countStage.mockResolvedValue(42)
  })

  it('charge la première page avec les relations nécessaires', async () => {
    const handler = (await import('~~/server/api/students/stages.get')).default

    await expect(handler(createEvent({ ...baseQuery, page: '1' }))).resolves.toEqual({
      listStage: [
        { idStage: 1, numEtu: 'E001' },
        { idStage: 2, numEtu: 'E002' }
      ],
      total: 42
    })

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20,
      include: {
        TuteurEntreprise: {
          include: { Entreprise: true }
        },
        Enseignant: true,
        Inscription: {
          include: { Etudiant: true }
        }
      }
    }))
    expect(mocks.countStage).toHaveBeenCalledOnce()
  })

  it('charge la deuxième page à partir du vingt-et-unième stage', async () => {
    const handler = (await import('~~/server/api/students/stages.get')).default

    await handler(createEvent({ ...baseQuery, page: '2' }))

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20,
      take: 20
    }))
  })

  it('utilise la page 1 lorsque le paramètre page est absent', async () => {
    const handler = (await import('~~/server/api/students/stages.get')).default

    await handler(createEvent())

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20
    }))
  })

  it('renvoie une liste vide avec le total réel', async () => {
    mocks.findManyStage.mockResolvedValue([])
    mocks.countStage.mockResolvedValue(0)

    const handler = (await import('~~/server/api/students/stages.get')).default

    await expect(handler(createEvent({ ...baseQuery, page: '1' }))).resolves.toEqual({
      listStage: [],
      total: 0
    })
  })

  it('compte le nombre total même lorsque le nombre de résultats est inférieur à 20', async () => {
    mocks.findManyStage.mockResolvedValue([{ idStage: 1, numEtu: 'E001' }])
    mocks.countStage.mockResolvedValue(21)

    const handler = (await import('~~/server/api/students/stages.get')).default

    await expect(handler(createEvent({ ...baseQuery, page: '1' }))).resolves.toEqual({
      listStage: [{ idStage: 1, numEtu: 'E001' }],
      total: 21
    })
  })
})
