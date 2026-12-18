import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findManyStudent: vi.fn(),
  checkAuthWithDepartmentsCheck: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    etudiant: {
      findMany: mocks.findManyStudent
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
  ) => parse(event.context.query ?? {})
)

const students = [
  { numEtu: 'o12345678', nom: 'Dupont', prenom: 'Jean', email: 'jean@example.test' },
  { numEtu: 'o87654321', nom: 'Martin', prenom: 'Claire', email: null }
]

const baseArgs = {
  where: {
    Inscription: {
      some: {
        Formation: { idDepartement: 7 }
      }
    }
  },
  select: {
    numEtu: true,
    nom: true,
    prenom: true,
    email: true
  },
  take: 10,
  orderBy: { numEtu: 'asc' }
}

function createEvent(query: Record<string, unknown> = { department_id: '7' }): H3Event {
  return { context: { query } } as unknown as H3Event
}

let handler: typeof import('~~/server/api/students/index.get')['default']

describe('GET /api/students/stages', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.findManyStage.mockResolvedValue([
      { idStage: 1, numEtu: 'E001' },
      { idStage: 2, numEtu: 'E002' }
    ])
    mocks.countStage.mockResolvedValue(42)
  })

  it('charge la première page avec les relations nécessaires', async () => {
    const handler = (await import('~~/server/api/students/index.get')).default

  it('returns students in numerical order', async () => {
    await expect(handler(createEvent())).resolves.toEqual(students)
    expect(mocks.findManyStudent).toHaveBeenCalledWith(baseArgs)
  })

  it('filters students by department', async () => {
    await handler(createEvent({ department_id: '7' }))
    expect(mocks.findManyStudent).toHaveBeenCalledWith({
      ...baseArgs,
      where: {
        Inscription: {
          some: {
            Formation: { idDepartement: 7 }
          }
        }
      }
    })
  })

  it('charge la deuxième page à partir du vingt-et-unième stage', async () => {
    const handler = (await import('~~/server/api/students/index.get')).default

    await handler(createEvent({ ...baseQuery, page: '2' }))

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20,
      take: 20
    }))
  })

  it('utilise la page 1 lorsque le paramètre page est absent', async () => {
    const handler = (await import('~~/server/api/students/index.get')).default

    await handler(createEvent())

    expect(mocks.findManyStage).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20
    }))
  })

  it('renvoie une liste vide avec le total réel', async () => {
    mocks.findManyStage.mockResolvedValue([])
    mocks.countStage.mockResolvedValue(0)

    const handler = (await import('~~/server/api/students/index.get')).default

    await expect(handler(createEvent({ ...baseQuery, page: '1' }))).resolves.toEqual({
      listStage: [],
      total: 0
    })
  })

  it('compte le nombre total même lorsque le nombre de résultats est inférieur à 20', async () => {
    mocks.findManyStage.mockResolvedValue([{ idStage: 1, numEtu: 'E001' }])
    mocks.countStage.mockResolvedValue(21)

    const handler = (await import('~~/server/api/students/index.get')).default

    await expect(handler(createEvent({ ...baseQuery, page: '1' }))).resolves.toEqual({
      listStage: [{ idStage: 1, numEtu: 'E001' }],
      total: 21
    })
  })
})
