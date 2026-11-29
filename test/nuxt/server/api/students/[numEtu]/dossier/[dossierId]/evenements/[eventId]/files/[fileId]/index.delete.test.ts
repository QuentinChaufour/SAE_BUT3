import { stat, unlink } from 'node:fs/promises'
import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  tx: {
    lienPj: { delete: vi.fn() },
    pieceJointe: { delete: vi.fn() }
  }
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    lienPj: {
      findFirst: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithOnlySelfStudentData: vi.fn()
}))

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
  unlink: vi.fn()
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) =>
    parse(event.context.params)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) => {
    const result = new Error(error.statusMessage)
    Object.assign(result, error)
    return result
  }
)
vi.stubGlobal('defineRouteMeta', () => {})

let handler: typeof import('~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/[fileId]/index.delete')['default']

const numEtu = 'o123456789'
const dossierId = '12'
const eventId = '21'
const fileId = '53'
const filePath = '/uploads/report.pdf'
const file = {
  PieceJointe: {
    nom: 'report.pdf',
    chemin: filePath,
    type: 'application/pdf',
    taille: 42
  }
}

function createEvent(params = { numEtu, dossierId, eventId, fileId }) {
  return {
    context: { params }
  } as unknown as H3Event
}

describe('DELETE /api/students/[numEtu]/dossier/:dossierId/evenements/:eventId/files/:fileId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(prisma.$transaction).mockImplementation(
      (async (callback: (tx: typeof mocks.tx) => unknown) => callback(mocks.tx)) as never
    )
    vi.mocked(prisma.lienPj.findFirst).mockResolvedValue(file as never)
    vi.mocked(mocks.tx.lienPj.delete).mockResolvedValue({} as never)
    vi.mocked(mocks.tx.pieceJointe.delete).mockResolvedValue({} as never)
    vi.mocked(stat).mockResolvedValue({ isFile: () => true } as never)
    vi.mocked(unlink).mockResolvedValue(undefined)
    handler = (await import(
      '~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/[fileId]/index.delete'
    )).default
  })

  it('deletes the file and its database associations', async () => {
    const event = createEvent()
    const response = await handler(event)

    expect(checkAuthWithOnlySelfStudentData).toHaveBeenCalledWith(
      event,
      numEtu,
      [UserRole.Student]
    )
    expect(prisma.lienPj.findFirst).toHaveBeenCalledWith({
      where: {
        idDemarche: 21,
        idRecherche: 12,
        idPieceJointe: 53
      },
      select: {
        PieceJointe: {
          select: {
            nom: true,
            chemin: true,
            type: true,
            taille: true
          }
        }
      }
    })
    expect(stat).toHaveBeenCalledWith(filePath)
    expect(unlink).toHaveBeenCalledWith(filePath)
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(mocks.tx.lienPj.delete).toHaveBeenCalledWith({
      where: {
        idPieceJointe_idDemarche: {
          idDemarche: 21,
          idPieceJointe: 53
        },
        idRecherche: 12
      }
    })
    expect(mocks.tx.pieceJointe.delete).toHaveBeenCalledWith({
      where: { idPieceJointe: 53 }
    })
    expect(response).toEqual({
      statusCode: 204,
      statusMessage: 'File: report.pdf deleted successfully'
    })
  })

  it('returns not found when the file is not linked to the event', async () => {
    vi.mocked(prisma.lienPj.findFirst).mockResolvedValue(null as never)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(stat).not.toHaveBeenCalled()
    expect(unlink).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('returns not found when the file is missing on disk', async () => {
    vi.mocked(stat).mockRejectedValue(new Error('File does not exist'))

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(unlink).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('returns not found when the path is not a file', async () => {
    vi.mocked(stat).mockResolvedValue({ isFile: () => false } as never)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(unlink).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('returns an error when the database deletion fails', async () => {
    vi.mocked(prisma.$transaction).mockRejectedValue(new Error('Database failure'))

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 500,
      statusMessage: 'Error deleting file: report.pdf'
    })
    expect(unlink).toHaveBeenCalledWith(filePath)
  })

  it('rejects invalid route parameters before authorization or lookup', async () => {
    await expect(
      handler(createEvent({ numEtu, dossierId, eventId, fileId: 'invalid' }))
    ).rejects.toThrow()

    expect(checkAuthWithOnlySelfStudentData).not.toHaveBeenCalled()
    expect(prisma.lienPj.findFirst).not.toHaveBeenCalled()
  })
})
