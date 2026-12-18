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

describe('GET /api/students', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.findManyStudent.mockResolvedValue(students)
    handler = (await import('~~/server/api/students/index.get')).default
  })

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

  it('filters students by name, first name, or student number', async () => {
    await handler(createEvent({ department_id: '7', search: 'Dupont' }))
    expect(mocks.findManyStudent).toHaveBeenCalledWith({
      ...baseArgs,
      where: {
        ...baseArgs.where,
        OR: [
          { nom: { contains: 'Dupont', mode: 'insensitive' } },
          { prenom: { contains: 'Dupont', mode: 'insensitive' } },
          { numEtu: { contains: 'Dupont', mode: 'insensitive' } }
        ]
      }
    })
  })

  it('combines department and text filters', async () => {
    await handler(createEvent({ department_id: '7', search: 'o5555555' }))
    expect(mocks.findManyStudent).toHaveBeenCalledWith({
      ...baseArgs,
      where: {
        Inscription: {
          some: {
            Formation: { idDepartement: 7 }
          }
        },
        OR: [
          { nom: { contains: 'o5555555', mode: 'insensitive' } },
          { prenom: { contains: 'o5555555', mode: 'insensitive' } },
          { numEtu: { contains: 'o5555555', mode: 'insensitive' } }
        ]
      }
    })
  })

  it('rejects invalid department ids and overly long searches', async () => {
    await expect(handler(createEvent({ department_id: '0' }))).rejects.toThrow()
    await expect(handler(createEvent({ search: 'a'.repeat(101) }))).rejects.toThrow()
    expect(mocks.findManyStudent).not.toHaveBeenCalled()
  })
})
