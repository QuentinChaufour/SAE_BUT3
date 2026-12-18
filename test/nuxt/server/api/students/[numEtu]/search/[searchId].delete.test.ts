import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { H3Event } from 'h3'
import { unlink } from 'fs/promises'

import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  pieceJointeDelete: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: vi.fn(async (callback) => {
      return callback({
        lienPj: { deleteMany: vi.fn() },
        pieceJointe: { delete: mocks.pieceJointeDelete },
        demarcheContact: { deleteMany: vi.fn() },
        demarcheRechercheContact: { deleteMany: vi.fn() },
        departementTagRecherche: { deleteMany: vi.fn() },
        demarcheEvenement: { deleteMany: vi.fn() },
        rechercheStage: { delete: vi.fn() }
      })
    }),
    rechercheStage: { findUnique: vi.fn() }
  }
}))

vi.mock('fs/promises', () => ({
  unlink: vi.fn()
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (
    event: H3Event,
    parse: (params: unknown) => unknown
  ) => parse(event.context.params)
)
vi.stubGlobal('sendNoContent', (_event: H3Event) => ({ status: 204 }))
vi.stubGlobal('requireUserSession', async () => ({
  user: { role: UserRole.Student, numId: 'o123456789' }
}))

let handler: typeof import('~~/server/api/students/[numEtu]/search/[searchId].delete')['default']

describe('DELETE /api/students/:numEtu/search/:searchId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()

    vi.mocked(prisma.rechercheStage.findUnique).mockResolvedValue({ LienPj: [] } as never)

    handler = (await import('~~/server/api/students/[numEtu]/search/[searchId].delete')).default
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('delete department and associated data successfully', async () => {
    const event = { context: { params: { numEtu: 'o123456789', searchId: 1 } } } as unknown as H3Event

    const response = await handler(event)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(response).toEqual({ status: 204 })
  })

  it('search not found', async () => {
    vi.mocked(prisma.rechercheStage.findUnique).mockResolvedValue(null as never)

    const event = { context: { params: { numEtu: 'o123456789', searchId: 999 } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('reject request if invalid params id', async () => {
    const event = { context: { params: { numEtu: 'o123456789', searchId: 'INVALID_ID' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('attempts to unlink attachments and deletes their records even if a file is missing', async () => {
    const unlinkError = new Error('File not found')
    vi.mocked(unlink).mockImplementation(async (path) => {
      if (path === '/uploads/missing.pdf') throw unlinkError
    })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(prisma.rechercheStage.findUnique).mockResolvedValue({
      LienPj: [
        { PieceJointe: { idPieceJointe: 12, chemin: '/uploads/available.pdf' } },
        { PieceJointe: { idPieceJointe: 13, chemin: '/uploads/missing.pdf' } }
      ]
    } as never)
    const event = { context: { params: { numEtu: 'o123456789', searchId: 1 } } } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual({ status: 204 })

    expect(unlink).toHaveBeenCalledTimes(2)
    expect(unlink).toHaveBeenCalledWith('/uploads/available.pdf')
    expect(unlink).toHaveBeenCalledWith('/uploads/missing.pdf')
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('/uploads/missing.pdf'),
      unlinkError
    )
    expect(mocks.pieceJointeDelete).toHaveBeenNthCalledWith(1, {
      where: { idPieceJointe: 12 }
    })
    expect(mocks.pieceJointeDelete).toHaveBeenNthCalledWith(2, {
      where: { idPieceJointe: 13 }
    })
  })
})
