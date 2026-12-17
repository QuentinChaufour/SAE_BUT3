import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuthWithDepartmentsCheck: vi.fn(),
  updateTag: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTag: { update: mocks.updateTag }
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
vi.stubGlobal(
  'readValidatedBody',
  async (event: H3Event, parse: (body: unknown) => unknown) => parse(event.context.body)
)

let handler: typeof import('~~/server/api/departments/[id]/tags/[idTag]/index.patch')['default']

describe('PATCH /api/departments/[id]/tags/[idTag]', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.updateTag.mockResolvedValue({ idTag: 3, nomTag: 'Data' })
    handler = (await import('~~/server/api/departments/[id]/tags/[idTag]/index.patch')).default
  })

  it('updates the tag belonging to the requested department', async () => {
    const event = { context: { params: { id: '12', idTag: '3' }, body: { nomTag: 'Data' } } } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual({ idTag: 3, nomTag: 'Data' })
    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(
      event,
      12,
      [UserRole.Admin, UserRole.Secretary]
    )
    expect(mocks.updateTag).toHaveBeenCalledWith({
      where: { idDepartement: 12, idTag: 3 },
      data: { nomTag: 'Data' },
      select: { idTag: true, nomTag: true }
    })
  })

  it('rejects invalid parameters or tag names without updating', async () => {
    const invalidBody = { context: { params: { id: '12', idTag: '3' }, body: { nomTag: '' } } } as unknown as H3Event
    const invalidParams = { context: { params: { id: '12', idTag: '0' }, body: { nomTag: 'Data' } } } as unknown as H3Event

    await expect(handler(invalidBody)).rejects.toThrow()
    await expect(handler(invalidParams)).rejects.toThrow()
    expect(mocks.updateTag).not.toHaveBeenCalled()
  })

  it('does not update tags when authorization fails', async () => {
    mocks.checkAuthWithDepartmentsCheck.mockRejectedValueOnce(new Error('Forbidden'))
    const event = { context: { params: { id: '12', idTag: '3' }, body: { nomTag: 'Data' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Forbidden')
    expect(mocks.updateTag).not.toHaveBeenCalled()
  })
})
