import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'
import { createEvent } from '~~/test/nuxt/utils/utils'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  checkDepartmentAccess: vi.fn(),
  findManyTags: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departementTag: { findMany: mocks.findManyTags }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuth: mocks.checkAuth
}))

vi.mock('~~/server/utils/department-access', () => ({
  checkDepartmentAccess: mocks.checkDepartmentAccess
}))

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
    mocks.checkAuth.mockResolvedValue({ user: { role: UserRole.Student } })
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

  it('checks that secretaries can access the requested department', async () => {
    const session = { user: { role: UserRole.Secretary, numId: 'p123' } }
    mocks.checkAuth.mockResolvedValueOnce(session)
    const event = createEvent(defaultEventParams)

    await handler(event)

    expect(mocks.checkDepartmentAccess).toHaveBeenCalledWith(session, 12)
  })

  it('does not query tags when authorization fails', async () => {
    mocks.checkAuth.mockRejectedValueOnce(new Error('Forbidden'))
    const event = createEvent(defaultEventParams)

    await expect(handler(event)).rejects.toThrow('Forbidden')
    expect(mocks.findManyTags).not.toHaveBeenCalled()
  })
})
