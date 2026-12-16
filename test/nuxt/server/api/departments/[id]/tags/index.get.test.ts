import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'
import { createEvent } from '~~/test/nuxt/utils/utils'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  findManyTags: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTag: { findMany: mocks.findManyTags }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({ checkAuth: mocks.checkAuth }))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal(
  'getValidatedRouterParams',
  async (event: H3Event, parse: (params: unknown) => unknown) => parse(event.context.params)
)

const tags = [
  { idTag: 1, nomTag: 'Web' },
  { idTag: 2, nomTag: 'Réseaux' }
]

const defaultEventParams = { id: '12' }

let handler: typeof import('~~/server/api/departments/[id]/tags/index.get')['default']

describe('GET /api/departments/[id]/tags', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.findManyTags.mockResolvedValue(tags)
    handler = (await import('~~/server/api/departments/[id]/tags/index.get')).default
  })

  it('returns tags for the requested department', async () => {
    const event = createEvent(defaultEventParams)

    await expect(handler(event)).resolves.toEqual({ statusCode: 200, data: tags })
    expect(mocks.checkAuth).toHaveBeenCalledWith(event, [
      UserRole.Student,
      UserRole.Teacher,
      UserRole.Admin,
      UserRole.Secretary
    ])
    expect(mocks.findManyTags).toHaveBeenCalledWith({
      where: { idDepartement: 12 },
      select: { nomTag: true, idTag: true }
    })
  })

  it('rejects invalid department IDs without querying tags', async () => {
    await expect(handler(createEvent({ id: 'invalid' }))).rejects.toThrow()

    expect(mocks.findManyTags).not.toHaveBeenCalled()
  })

  it('does not query tags when authorization fails', async () => {
    mocks.checkAuth.mockRejectedValueOnce(new Error('Forbidden'))
    const event = createEvent(defaultEventParams)

    await expect(handler(event)).rejects.toThrow('Forbidden')
    expect(mocks.findManyTags).not.toHaveBeenCalled()
  })
})
