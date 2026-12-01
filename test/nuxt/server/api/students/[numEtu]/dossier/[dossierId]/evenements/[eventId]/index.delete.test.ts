import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { H3Event } from 'h3'

import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    demarcheRechercheContact: {
      deleteMany: vi.fn()
    },
    demarcheEvenement: {
      findUnique: vi.fn(),
      delete: vi.fn()
    },
    lienPj: { deleteMany: vi.fn() },
    pieceJointe: { delete: vi.fn() }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('requireUserSession', async () => ({
  user: { role: UserRole.Student, numId: 'o123456789' }
}))
vi.stubGlobal('defineRouteMeta', () => {})

vi.stubGlobal(
  'getValidatedRouterParams',
  async (
    event: H3Event,
    parse: (params: unknown) => unknown
  ) => parse(event.context.params)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) => {
    const result = new Error(error.message)
    Object.assign(result, error)
    return result
  }
)
vi.stubGlobal(
  'sendError',
  (_event: H3Event, error: Error) => ({
    statusCode: (error as Error & { statusCode: number }).statusCode,
    error
  })
)

let handler: typeof import('~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/index.delete')['default']

const numEtu = 'o123456789'
const dossierId = '12'
const eventId = '21'

describe('DELETE /api/students/[numEtu]/dossier/:dossierId/evenements/:eventId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(prisma.demarcheEvenement.findUnique).mockResolvedValue({ LienPj: [] } as never)
    vi.mocked(prisma.$transaction).mockImplementation(
      async callback => callback({
        demarcheRechercheContact: prisma.demarcheRechercheContact,
        demarcheEvenement: prisma.demarcheEvenement,
        lienPj: prisma.lienPj,
        pieceJointe: prisma.pieceJointe
      } as never)
    )
    handler = (await import(
      '~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/index.delete'
    )).default
  })

  it('delete an event and its associated contacts', async () => {
    vi.mocked(prisma.demarcheRechercheContact.deleteMany).mockResolvedValue({ count: 2 })
    vi.mocked(prisma.demarcheEvenement.delete).mockResolvedValue({
      idRecherche: 12,
      idDemarche: 21
    } as never)

    const event = {
      context: {
        params: { numEtu, dossierId, eventId }
      }
    } as unknown as H3Event

    const response = await handler(event)

    expect(prisma.demarcheRechercheContact.deleteMany).toHaveBeenCalledWith({
      where: { idDemarche: 21 }
    })
    expect(prisma.demarcheEvenement.delete).toHaveBeenCalledWith({
      where: {
        idRecherche: 12,
        idDemarche: 21
      }
    })
    expect(
      vi.mocked(prisma.demarcheRechercheContact.deleteMany).mock
        .invocationCallOrder[0]
    ).toBeLessThan(
      vi.mocked(prisma.demarcheEvenement.delete).mock.invocationCallOrder[0]!
    )
    expect(response).toEqual({ statusCode: 204 })
  })

  it('return not found when the event does not exist', async () => {
    vi.mocked(prisma.demarcheEvenement.findUnique).mockResolvedValue(null as never)

    const event = {
      context: {
        params: { numEtu, dossierId, eventId }
      }
    } as unknown as H3Event

    const response = await handler(event)

    expect(response).toMatchObject({ statusCode: 404 })
    expect((response as unknown as { error: Error }).error.message).toContain('event')
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('reject request if route parameters are invalid', async () => {
    const event = {
      context: {
        params: { numEtu, dossierId: 'invalid', eventId: 'not-a-number' }
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.demarcheRechercheContact.deleteMany).not.toHaveBeenCalled()
    expect(prisma.demarcheEvenement.delete).not.toHaveBeenCalled()
  })
})
