import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    enseignantEtuFavori: {
      findMany: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithOnlySelfData: vi.fn()
}))

vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('getQuery', (event: H3Event & { query?: unknown }) => event.query)

let handler: typeof import('~~/server/api/teachers/[teacherId]/followed/index.get')['default']

function createEvent(teacherId: string, query: Record<string, unknown> = {}) {
  return {
    context: { params: { teacherId } },
    query
  } as unknown as H3Event
}

describe('GET /api/teachers/:teacherId/followed', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(checkAuthWithOnlySelfData).mockResolvedValue(undefined as never)
    handler = (await import('~~/server/api/teachers/[teacherId]/followed/index.get')).default
  })

  it('returns followed students for the requested year', async () => {
    const followedStudents = [
      { numEtu: 'o123456789', nom: 'Martin', prenom: 'Alice' },
      { numEtu: 'o987654321', nom: 'Durand', prenom: 'Bob' }
    ]
    vi.mocked(prisma.enseignantEtuFavori.findMany).mockResolvedValue(
      followedStudents.map(student => ({ Etudiant: student })) as never
    )
    const event = createEvent('p123', { year: '2025-2026' })

    await expect(handler(event)).resolves.toEqual(followedStudents)

    expect(checkAuthWithOnlySelfData).toHaveBeenCalledWith(event, 'p123', [UserRole.Teacher])
    expect(prisma.enseignantEtuFavori.findMany).toHaveBeenCalledWith({
      where: {
        numEnseignant: 'p123',
        annee: '2025-2026'
      },
      select: {
        Etudiant: true
      }
    })
  })

  it('returns an empty list when no students are followed', async () => {
    vi.mocked(prisma.enseignantEtuFavori.findMany).mockResolvedValue([] as never)

    await expect(handler(createEvent('p123', { year: '2025-2026' }))).resolves.toEqual([])
  })

  it('rejects an invalid teacher ID before authorization or querying', async () => {
    await expect(handler(createEvent('teacher-123', { year: '2025-2026' }))).rejects.toThrow()

    expect(checkAuthWithOnlySelfData).not.toHaveBeenCalled()
    expect(prisma.enseignantEtuFavori.findMany).not.toHaveBeenCalled()
  })

  it('rejects a non-consecutive year before authorization or querying', async () => {
    await expect(handler(createEvent('p123', { year: '2025-2027' }))).rejects.toThrow()

    expect(checkAuthWithOnlySelfData).not.toHaveBeenCalled()
    expect(prisma.enseignantEtuFavori.findMany).not.toHaveBeenCalled()
  })

  it('does not query when authorization fails', async () => {
    const error = new Error('Forbidden')
    vi.mocked(checkAuthWithOnlySelfData).mockRejectedValueOnce(error)
    const event = createEvent('p123', { year: '2025-2026' })

    await expect(handler(event)).rejects.toBe(error)

    expect(checkAuthWithOnlySelfData).toHaveBeenCalledWith(event, 'p123', [UserRole.Teacher])
    expect(prisma.enseignantEtuFavori.findMany).not.toHaveBeenCalled()
  })

  it('propagates database errors', async () => {
    const error = new Error('Database error')
    vi.mocked(prisma.enseignantEtuFavori.findMany).mockRejectedValueOnce(error)

    await expect(handler(createEvent('p123', { year: '2025-2026' }))).rejects.toBe(error)
  })
})
