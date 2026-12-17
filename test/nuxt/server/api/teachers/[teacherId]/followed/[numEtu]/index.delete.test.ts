import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    enseignantEtuFavori: {
      deleteMany: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithOnlySelfData: vi.fn()
}))

vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: H3Event & { query?: unknown }) => event.query)

let handler: typeof import('~~/server/api/teachers/[teacherId]/followed/[numEtu]/index.delete')['default']

type RouteParams = {
  teacherId: string
  numEtu: string
}

function createEvent(params: RouteParams, query: Record<string, unknown> = {}) {
  return {
    context: { params },
    query
  } as unknown as H3Event
}

describe('DELETE /api/teachers/:teacherId/followed/:numEtu', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(checkAuthWithOnlySelfData).mockResolvedValue(undefined as never)
    handler = (await import('~~/server/api/teachers/[teacherId]/followed/[numEtu]/index.delete')).default
  })

  it('deletes the matching favorite for the requested year', async () => {
    const event = createEvent(
      { teacherId: 'p123', numEtu: 'o123456789' },
      { year: '2025-2026' }
    )

    await expect(handler(event)).resolves.toBeUndefined()

    expect(checkAuthWithOnlySelfData).toHaveBeenCalledWith(event, 'p123', [UserRole.Teacher])
    expect(prisma.enseignantEtuFavori.deleteMany).toHaveBeenCalledWith({
      where: {
        numEnseignant: 'p123',
        annee: '2025-2026',
        numEtu: 'o123456789'
      }
    })
  })

  it.each([
    ['teacher ID', { teacherId: 'teacher-123', numEtu: 'o123456789' }],
    ['student ID', { teacherId: 'p123', numEtu: 'student-number-too-long' }]
  ])('rejects an invalid %s before authorization or deletion', async (_label, params) => {
    await expect(handler(createEvent(params, { year: '2025-2026' }))).rejects.toThrow()

    expect(checkAuthWithOnlySelfData).not.toHaveBeenCalled()
    expect(prisma.enseignantEtuFavori.deleteMany).not.toHaveBeenCalled()
  })

  it('rejects a non-consecutive year before authorization or deletion', async () => {
    await expect(handler(createEvent(
      { teacherId: 'p123', numEtu: 'o123456789' },
      { year: '2025-2027' }
    ))).rejects.toThrow()

    expect(checkAuthWithOnlySelfData).not.toHaveBeenCalled()
    expect(prisma.enseignantEtuFavori.deleteMany).not.toHaveBeenCalled()
  })

  it('does not delete when authorization fails', async () => {
    const error = new Error('Forbidden')
    vi.mocked(checkAuthWithOnlySelfData).mockRejectedValueOnce(error)
    const event = createEvent(
      { teacherId: 'p123', numEtu: 'o123456789' },
      { year: '2025-2026' }
    )

    await expect(handler(event)).rejects.toBe(error)

    expect(checkAuthWithOnlySelfData).toHaveBeenCalledWith(event, 'p123', [UserRole.Teacher])
    expect(prisma.enseignantEtuFavori.deleteMany).not.toHaveBeenCalled()
  })
})
