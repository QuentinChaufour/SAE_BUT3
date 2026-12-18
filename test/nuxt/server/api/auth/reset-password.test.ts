import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event, EventHandlerRequest } from 'h3'

const mocks = vi.hoisted(() => ({
  body: { password: 'newPassword123' } as unknown,
  checkAuth: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  hashPassword: vi.fn(),
  sendNoContent: vi.fn()
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuth: mocks.checkAuth
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    auth: {
      findFirst: mocks.findFirst,
      update: mocks.update
    }
  }
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('hashPassword', mocks.hashPassword)
vi.stubGlobal('sendNoContent', mocks.sendNoContent)

vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) =>
    Object.assign(new Error(error.message), error)
)

vi.stubGlobal(
  'readValidatedBody',
  async (_event: unknown, parse: (body: unknown) => unknown) => parse(mocks.body)
)

describe('POST /api/auth/reset-password', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.body = { password: 'newPassword123' }
    mocks.checkAuth.mockResolvedValue({ user: { numId: 'o00000001' } })
    mocks.hashPassword.mockResolvedValue('hashedNewPassword')
    mocks.findFirst.mockResolvedValue({ login: 'o00000001' })
  })

  it('hashes and saves the password for a user required to reset it', async () => {
    const event = {} as H3Event<EventHandlerRequest>
    const handler = (await import('~~/server/api/auth/reset-password')).default

    await handler(event)

    expect(mocks.checkAuth).toHaveBeenCalledWith(event)
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: {
        login: 'o00000001',
        resetPasswordProchainLogin: true
      }
    })
    expect(mocks.hashPassword).toHaveBeenCalledWith('newPassword123')
    expect(mocks.update).toHaveBeenCalledWith({
      where: { login: 'o00000001' },
      data: {
        password: 'hashedNewPassword',
        resetPasswordProchainLogin: false
      }
    })
    expect(mocks.sendNoContent).toHaveBeenCalledWith(event)
  })

  it('rejects users who are not required to reset their password', async () => {
    mocks.findFirst.mockResolvedValue(null)
    const handler = (await import('~~/server/api/auth/reset-password')).default

    await expect(handler({} as H3Event<EventHandlerRequest>)).rejects.toMatchObject({
      statusCode: 401,
      message: 'Unauthorised'
    })

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.sendNoContent).not.toHaveBeenCalled()
  })

  it('rejects invalid passwords before accessing the user record', async () => {
    mocks.body = { password: 'short' }
    const handler = (await import('~~/server/api/auth/reset-password')).default

    await expect(handler({} as H3Event<EventHandlerRequest>)).rejects.toThrow()

    expect(mocks.hashPassword).not.toHaveBeenCalled()
    expect(mocks.findFirst).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })
})
