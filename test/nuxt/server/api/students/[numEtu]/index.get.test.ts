import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'

import { prisma } from '~~/server/utils/prisma'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    etudiant: {
      findUnique: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuth: vi.fn()
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) =>
    parse(event.context.params)
)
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

let handler: typeof import('~~/server/api/students/[numEtu]/index.get')['default']

describe('GET /api/students/:numEtu', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    handler = (await import('~~/server/api/students/[numEtu]/index.get')).default
  })

  it('returns the student and matching inscription', async () => {
    vi.mocked(prisma.etudiant.findUnique).mockResolvedValue({
      numEtu: 'o123456789',
      nom: 'Martin',
      prenom: 'Alice',
      email: 'alice@example.test',
      Inscription: [{ idInscription: 42 }]
    } as never)

    const event = {
      context: { params: { numEtu: 'o123456789' } },
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual({
      numEtu: 'o123456789',
      nom: 'Martin',
      prenom: 'Alice',
      email: 'alice@example.test',
      idInscription: 42
    })

    expect(prisma.etudiant.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        numEtu: 'o123456789',
        Inscription: {
          some: {
            annee: '2025-2026',
            Formation: { idDepartement: 7 }
          }
        }
      }
    }))
  })

  it('throws when the student is not found', async () => {
    vi.mocked(prisma.etudiant.findUnique).mockResolvedValue(null)
    const event = {
      context: { params: { numEtu: 'o123456789' } },
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toMatchObject({ statusCode: 404 })
  })

  it('throws when the matching inscription is missing', async () => {
    vi.mocked(prisma.etudiant.findUnique).mockResolvedValue({
      numEtu: 'o123456789',
      nom: 'Martin',
      prenom: 'Alice',
      email: 'alice@example.test',
      Inscription: []
    } as never)
    const event = {
      context: { params: { numEtu: 'o123456789' } },
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toMatchObject({ statusCode: 404 })
  })

  it('rejects invalid route and query values', async () => {
    const event = {
      context: { params: { numEtu: 'INVALID_ID_xxxxxxxxxxx' } },
      query: { year: '2025-2026', departementId: '7' }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.etudiant.findUnique).not.toHaveBeenCalled()
  })
})
