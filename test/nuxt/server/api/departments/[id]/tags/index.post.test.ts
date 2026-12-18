import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  countTags: vi.fn(),
  createTag: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTag: {
      count: mocks.countTags,
      create: mocks.createTag
    }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({ checkAuth: mocks.checkAuth }))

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

let handler: typeof import('~~/server/api/departments/[id]/tags/index.post')['default']

describe('POST /api/departments/[id]/tags', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.countTags.mockResolvedValue(0)
    mocks.createTag.mockResolvedValue({ idTag: 3, nomTag: 'Web' })
    handler = (await import('~~/server/api/departments/[id]/tags/index.post')).default
  })

  it('creates a tag for the requested department', async () => {
    const event = { context: { params: { id: '12' }, body: { nomTag: 'Web' } } } as unknown as H3Event

    await expect(handler(event)).resolves.toEqual({ idTag: 3, nomTag: 'Web' })
    expect(mocks.checkAuth).toHaveBeenCalledWith(event, [UserRole.Admin])
    expect(mocks.countTags).toHaveBeenCalledWith({ where: { idDepartement: 12, nomTag: 'Web' } })
    expect(mocks.createTag).toHaveBeenCalledWith({
      data: { idDepartement: 12, nomTag: 'Web' },
      select: { idTag: true, nomTag: true }
    })
  })

  it('rejects a duplicate tag without creating it', async () => {
    mocks.countTags.mockResolvedValueOnce(1)
    const event = { context: { params: { id: '12' }, body: { nomTag: 'Web' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.createTag).not.toHaveBeenCalled()
  })

  it('rejects invalid parameters or tag names before database writes', async () => {
    const invalidBody = { context: { params: { id: '12' }, body: { nomTag: '' } } } as unknown as H3Event
    const invalidParams = { context: { params: { id: 'invalid' }, body: { nomTag: 'Web' } } } as unknown as H3Event

    await expect(handler(invalidBody)).rejects.toThrow()
    await expect(handler(invalidParams)).rejects.toThrow()

    expect(mocks.countTags).not.toHaveBeenCalled()
    expect(mocks.createTag).not.toHaveBeenCalled()
  })

  it('does not access tags when authorization fails', async () => {
    mocks.checkAuth.mockRejectedValueOnce(new Error('Forbidden'))
    const event = { context: { params: { id: '12' }, body: { nomTag: 'Web' } } } as unknown as H3Event

    await expect(handler(event)).rejects.toThrow('Forbidden')
    expect(mocks.countTags).not.toHaveBeenCalled()
    expect(mocks.createTag).not.toHaveBeenCalled()
  })
})
