import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuthWithDepartmentsCheck: vi.fn(),
  findManyFormations: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    formation: { findMany: mocks.findManyFormations }
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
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

const formations = [
  { idFormation: 1, nomFormation: 'BUT Informatique 1' },
  { idFormation: 2, nomFormation: 'BUT Informatique 2' }
]

function createEvent(params: Record<string, unknown> = { id: '12' }): H3Event {
  return { context: { params } } as unknown as H3Event
}

let handler: typeof import('~~/server/api/departments/[id]/formations/index.get')['default']

describe('GET /api/departments/[id]/formations', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.findManyFormations.mockResolvedValue(formations)
    handler = (await import('~~/server/api/departments/[id]/formations/index.get')).default
  })

  it('returns formations for the authenticated secretary department', async () => {
    const event = createEvent()

    await expect(handler(event)).resolves.toEqual(formations)

    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(event, 12, [UserRole.Secretary])
    expect(mocks.findManyFormations).toHaveBeenCalledWith({
      where: { idDepartement: 12 },
      select: {
        idFormation: true,
        nomFormation: true
      }
    })
  })

  it('rejects invalid department IDs before authorization or querying', async () => {
    await expect(handler(createEvent({ id: 'not-a-number' }))).rejects.toThrow()

    expect(mocks.checkAuthWithDepartmentsCheck).not.toHaveBeenCalled()
    expect(mocks.findManyFormations).not.toHaveBeenCalled()
  })

  it('does not query formations when authorization fails', async () => {
    mocks.checkAuthWithDepartmentsCheck.mockRejectedValueOnce(new Error('Forbidden'))
    const event = createEvent()

    await expect(handler(event)).rejects.toThrow('Forbidden')

    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(event, 12, [UserRole.Secretary])
    expect(mocks.findManyFormations).not.toHaveBeenCalled()
  })
})
