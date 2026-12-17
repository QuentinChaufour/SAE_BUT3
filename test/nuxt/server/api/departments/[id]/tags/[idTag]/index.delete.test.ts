import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuthWithDepartmentsCheck: vi.fn(),
  deleteTag: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTag: { delete: mocks.deleteTag }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) => parse(event.context.params)
)
vi.stubGlobal('sendNoContent', () => ({ status: 204 }))

let handler: typeof import('~~/server/api/departments/[id]/tags/[idTag]/index.delete')['default']

describe('DELETE /api/departments/[id]/tags/[idTag]', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.deleteTag.mockResolvedValue({ idTag: 3 })
    handler = (await import('~~/server/api/departments/[id]/tags/[idTag]/index.delete')).default
  })

  it('deletes the tag scoped to its department for admin and secretary roles', async () => {
    const event = { context: { params: { id: '12', idTag: '3' } } } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual({ status: 204 })
    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(
      event,
      12,
      [UserRole.Admin, UserRole.Secretary]
    )
    expect(mocks.deleteTag).toHaveBeenCalledWith({
      where: { idDepartement: 12, idTag: 3 }
    })
  })

  it('rejects invalid identifiers without deleting', async () => {
    const event = { context: { params: { id: '12', idTag: '0' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow()
    expect(mocks.deleteTag).not.toHaveBeenCalled()
  })

  it('throw error if domain not found', async () => {
    mocks.deleteTag.mockResolvedValue(undefined)
    const event = { context: { params: { id: '12', idTag: '3' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Domain not found')
    expect(mocks.deleteTag).toHaveBeenCalled()
  })

  it('does not delete tags when authorization fails', async () => {
    mocks.checkAuthWithDepartmentsCheck.mockRejectedValueOnce(new Error('Forbidden'))
    const event = { context: { params: { id: '12', idTag: '3' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Forbidden')
    expect(mocks.deleteTag).not.toHaveBeenCalled()
  })
})
