import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fileTypeFromBuffer } from 'file-type'

import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

vi.stubGlobal('defineRouteMeta', () => {})

const mocks = vi.hoisted(() => ({
  tx: {
    pieceJointe: { create: vi.fn() },
    lienPj: { create: vi.fn() }
  }
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    $transaction: vi.fn()
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithOnlySelfStudentData: vi.fn()
}))

vi.mock('file-type', () => ({
  fileTypeFromBuffer: vi.fn()
}))

vi.mock('node:fs/promises', () => ({
  writeFile: vi.fn()
}))

vi.mock('node:crypto', () => ({
  randomUUID: vi.fn(() => 'fixed-uuid')
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) =>
    parse(event.context.params)
)
vi.stubGlobal(
  'readMultipartFormData',
  async (event: H3Event) => event.context.parts
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, statusMessage: string }) => {
    const result = new Error(error.statusMessage)
    Object.assign(result, error)
    return result
  }
)

let handler: typeof import('~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/upload/index.post')['default']

const numEtu = 'o123456789'
const dossierId = '12'
const eventId = '21'
const fileData = Buffer.from('pdf content')
const filePart = {
  name: 'files',
  filename: 'report.PDF',
  type: 'application/pdf',
  data: fileData
}

function createEvent(
  params = { numEtu, dossierId, eventId },
  parts: unknown = [filePart]
) {
  return {
    context: { params, parts }
  } as unknown as H3Event
}

describe('POST /api/students/[numEtu]/dossier/:dossierId/evenements/:eventId/files/upload', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.mocked(prisma.$transaction).mockImplementation(
      (async (callback: (tx: typeof mocks.tx) => unknown) => callback(mocks.tx)) as never
    )
    vi.mocked(mocks.tx.pieceJointe.create).mockResolvedValue({
      idPieceJointe: 53
    } as never)
    vi.mocked(mocks.tx.lienPj.create).mockResolvedValue({} as never)
    vi.mocked(fileTypeFromBuffer).mockResolvedValue({
      ext: 'pdf',
      mime: 'application/pdf'
    } as never)
    handler = (await import(
      '~~/server/api/students/[numEtu]/dossier/[dossierId]/evenements/[eventId]/files/upload/index.post'
    )).default
  })

  it('stores uploaded files and links them to the event', async () => {
    const response = await handler(createEvent())
    const filePath = join('/tmp/uploads', 'fixed-uuid.pdf')

    expect(checkAuthWithOnlySelfStudentData).toHaveBeenCalledWith(
      expect.anything(),
      numEtu,
      [UserRole.Student]
    )
    expect(writeFile).toHaveBeenCalledWith(filePath, fileData)
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(mocks.tx.pieceJointe.create).toHaveBeenCalledWith({
      data: {
        chemin: filePath,
        nom: 'report.PDF',
        taille: fileData.byteLength,
        type: 'application/pdf'
      }
    })
    expect(mocks.tx.lienPj.create).toHaveBeenCalledWith({
      data: {
        idDemarche: 21,
        idRecherche: 12,
        idPieceJointe: 53
      }
    })
    expect(response).toEqual({
      statusCode: 200,
      data: [{
        id: '53',
        name: 'report.PDF',
        size: fileData.byteLength,
        type: 'application/pdf'
      }]
    })
  })

  it('rejects a request without multipart files', async () => {
    await expect(handler(createEvent(undefined, []))).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'No file'
    })
    expect(writeFile).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects files larger than 10 MB before detecting their type', async () => {
    const largeFile = { ...filePart, data: Buffer.alloc(10 * 1024 * 1024 + 1) }

    await expect(handler(createEvent(undefined, [largeFile]))).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: expect.stringContaining('File too large: report.PDF')
    })
    expect(fileTypeFromBuffer).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('rejects files with unsupported or undetectable types', async () => {
    vi.mocked(fileTypeFromBuffer).mockResolvedValue({
      ext: 'exe',
      mime: 'application/x-msdownload'
    } as never)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: expect.stringContaining('Invalid file type: report.PDF')
    })
    expect(writeFile).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects invalid route parameters before authorizing or processing files', async () => {
    await expect(
      handler(createEvent({ numEtu, dossierId: 'invalid', eventId }))
    ).rejects.toThrow()

    expect(checkAuthWithOnlySelfStudentData).not.toHaveBeenCalled()
    expect(writeFile).not.toHaveBeenCalled()
  })
})
