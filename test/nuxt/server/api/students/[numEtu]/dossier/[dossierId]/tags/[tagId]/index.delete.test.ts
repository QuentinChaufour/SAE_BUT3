import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { H3Event } from 'h3'

import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTagRecherche: {
      delete: vi.fn()
    }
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
  'readValidatedBody',
  async (
    event: H3Event,
    parse: (body: unknown) => unknown
  ) => parse(event.context.body)
)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) => {
    const result = new Error(error.message)
    Object.assign(result, error)
    return result
  }
)

let handler: typeof import('~~/server/api/students/[numEtu]/dossier/[dossierId]/tags/[tagId]/index.delete')['default']

const numEtu = 'o123456789'
const dossierId = '12'
const tagId = '4'

describe('DELETE /api/students/[numEtu]/dossier/:dossierId/tags', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    handler = (await import(
      '~~/server/api/students/[numEtu]/dossier/[dossierId]/tags/[tagId]/index.delete'
    )).default
  })

  it('delete a tag from a dossier', async () => {
    vi.mocked(prisma.departementTagRecherche.delete).mockResolvedValue({
      idRecherche: 12,
      idTag: 4
    } as never)

    const event = {
      context: {
        params: { numEtu, dossierId, tagId }
      }
    } as unknown as H3Event

    const response = await handler(event)

    expect(prisma.departementTagRecherche.delete).toHaveBeenCalledWith({
      where: {
        idRecherche_idTag: {
          idRecherche: 12,
          idTag: 4
        }
      }
    })
    expect(response).toEqual({
      statusCode: 200,
      message: 'Tag deleted successfully'
    })
  })

  it('return not found when the tag is not associated with the dossier', async () => {
    vi.mocked(prisma.departementTagRecherche.delete).mockRejectedValue(new Error('Delete failed'))
    const event = {
      context: {
        params: { numEtu, dossierId, tagId }
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Tag not found')
    expect(prisma.departementTagRecherche.delete).toHaveBeenCalledWith({
      where: {
        idRecherche_idTag: {
          idRecherche: 12,
          idTag: 4
        }
      }
    })
  })

  it('return not found when deleting the tag fails', async () => {
    vi.mocked(prisma.departementTagRecherche.delete).mockRejectedValue(new Error('Delete failed'))

    const event = {
      context: {
        params: { numEtu, dossierId, tagId }
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Tag not found')
  })

  it('reject request if the dossier ID is invalid', async () => {
    const event = {
      context: {
        params: { numEtu, dossierId: 'invalid', tagId }
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.departementTagRecherche.delete).not.toHaveBeenCalled()
  })

  it('reject request if the tag is missing', async () => {
    const event = {
      context: {
        params: { numEtu, dossierId }
      }
    } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(prisma.departementTagRecherche.delete).not.toHaveBeenCalled()
  })
})
