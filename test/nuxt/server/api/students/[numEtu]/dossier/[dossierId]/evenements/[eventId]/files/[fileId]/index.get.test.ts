import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  setResponseHeader: vi.fn(),
  sendStream: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    lienPj: {
      findFirst: vi.fn()
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithOnlySelfStudentData: vi.fn()
}))

vi.mock('node:fs', () => ({
  createReadStream: vi.fn()
}))

vi.mock('node:fs/promises', () => ({
  stat: vi.fn()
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
vi.stubGlobal('setResponseHeader', mocks.setResponseHeader)
vi.stubGlobal('sendStream', mocks.sendStream)
vi.stubGlobal('defineRouteMeta', () => {})

let handler: typeof import('~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/[fileId]/download/index.get')['default']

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
const fileStream = { readable: true }

function createEvent(params = { numEtu, dossierId, eventId, fileId }) {
  return {
    context: { params }
  } as unknown as H3Event
}

describe('GET /api/students/[numEtu]/dossier/:dossierId/evenements/:eventId/files/:fileId/download', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(prisma.lienPj.findFirst).mockResolvedValue(file as never)
    vi.mocked(stat).mockResolvedValue({
      isFile: () => true,
      size: 57
    } as never)
    vi.mocked(createReadStream).mockReturnValue(fileStream as never)
    mocks.sendStream.mockResolvedValue('download response')
    handler = (await import(
      '~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/[fileId]/download/index.get'
    )).default
  })

  it('streams the file with download and security headers', async () => {
    const event = createEvent()
    const response = await handler(event)

    expect(checkAuthWithOnlySelfStudentData).toHaveBeenCalledWith(
      event,
      numEtu,
      [UserRole.Student, UserRole.Admin, UserRole.Secretary]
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
    expect(createReadStream).toHaveBeenCalledWith(filePath)
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      'Content-Disposition',
      'attachment; filename="report.pdf"'
    )
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      'Content-Type',
      'application/pdf'
    )
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      'X-Content-Type-Options',
      'nosniff'
    )
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      'Content-Length',
      42
    )
    expect(mocks.sendStream).toHaveBeenCalledWith(event, fileStream)
    expect(response).toBe('download response')
  })

  it('uses fallback content type and disk size when metadata is missing', async () => {
    vi.mocked(prisma.lienPj.findFirst).mockResolvedValue({
      PieceJointe: {
        ...file.PieceJointe,
        type: null,
        taille: null
      }
    } as never)

    await handler(createEvent())

    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Content-Type',
      'application/octet-stream'
    )
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Content-Length',
      57
    )
  })

  it('returns not found when the file is not linked to the event', async () => {
    vi.mocked(prisma.lienPj.findFirst).mockResolvedValue(null as never)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(stat).not.toHaveBeenCalled()
    expect(createReadStream).not.toHaveBeenCalled()
    expect(mocks.sendStream).not.toHaveBeenCalled()
  })

  it('returns not found when the file is missing on disk', async () => {
    vi.mocked(stat).mockRejectedValue(new Error('File does not exist'))

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(createReadStream).not.toHaveBeenCalled()
    expect(mocks.sendStream).not.toHaveBeenCalled()
  })

  it('returns not found when the path is not a file', async () => {
    vi.mocked(stat).mockResolvedValue({
      isFile: () => false,
      size: 57
    } as never)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'File not found'
    })
    expect(createReadStream).not.toHaveBeenCalled()
    expect(mocks.sendStream).not.toHaveBeenCalled()
  })

  it('rejects invalid route parameters before authorization or lookup', async () => {
    await expect(
      handler(createEvent({ numEtu, dossierId, eventId, fileId: 'invalid' }))
    ).rejects.toThrow()

    expect(checkAuthWithOnlySelfStudentData).not.toHaveBeenCalled()
    expect(prisma.lienPj.findFirst).not.toHaveBeenCalled()
  })
})
