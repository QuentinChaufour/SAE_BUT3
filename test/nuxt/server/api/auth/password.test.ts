import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { H3Event, EventHandlerRequest } from 'h3'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  clearUserSession: vi.fn()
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
vi.stubGlobal('verifyPassword', mocks.verifyPassword)
vi.stubGlobal('clearUserSession', mocks.clearUserSession)

vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) =>
    Object.assign(new Error(error.message), error)
)

vi.stubGlobal(
  'readValidatedBody',
  async (_event: unknown, parse: (body: unknown) => unknown) => {
    return parse({
      oldPassword: 'oldPassword',
      newPassword: 'newPassword'
    })
  }
)

describe('POST /api/auth/password', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.checkAuth.mockResolvedValue({ user: { numId: 'o00000001' } })
  })

  it('updates the password and clears the user session', async () => {
    const event = {} as H3Event<EventHandlerRequest>

    mocks.hashPassword.mockResolvedValue('hashedNewPassword')

    // define the found user
    mocks.findFirst.mockResolvedValue({
      login: 'o00000001',
      password: 'hashedOldPassword'
    })

    // ensure the password verification
    mocks.verifyPassword.mockResolvedValue(true)
    mocks.update.mockResolvedValue({})

    const handler = (await import('~~/server/api/auth/password.post')).default

    // check that the API call is successful
    await expect(handler(event)).resolves.toEqual({
      success: true
    })

    expect(mocks.hashPassword).toHaveBeenCalledWith('newPassword')

    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: {
        login: 'o00000001'
      }
    })

    expect(mocks.verifyPassword).toHaveBeenCalledWith(
      'hashedOldPassword',
      'oldPassword'
    )

    // check that the password has been updated in DB
    expect(mocks.update).toHaveBeenCalledWith({
      where: {
        login: 'o00000001'
      },
      data: {
        password: 'hashedNewPassword',
        resetPasswordProchainLogin: false
      }
    })

    // check that the session has been cleaned after update
    expect(mocks.clearUserSession).toHaveBeenCalledWith(event)
  })

  it('rejects an unknown login', async () => {
    mocks.hashPassword.mockResolvedValue('hashedNewPassword')
    mocks.findFirst.mockResolvedValue(null)

    const event = {} as H3Event<EventHandlerRequest>

    const handler = (await import('~~/server/api/auth/password.post')).default

    // check no user has been found
    await expect(handler(event)).rejects.toMatchObject({
      statusCode: 401,
      message: 'Unauthorised'
    })

    // check that only necessary functions have been called
    expect(mocks.hashPassword).toHaveBeenCalledOnce()
    expect(mocks.verifyPassword).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.clearUserSession).not.toHaveBeenCalled()
  })

  it('rejects an incorrect old password', async () => {
    mocks.hashPassword.mockResolvedValue('hashedNewPassword')

    mocks.findFirst.mockResolvedValue({
      login: 'o00000001',
      password: 'hashedOldPassword'
    })

    mocks.verifyPassword.mockResolvedValue(false)

    const handler = (await import('~~/server/api/auth/password.post')).default

    const event = {} as H3Event<EventHandlerRequest>

    // check old password aren't the same
    await expect(handler(event)).rejects.toMatchObject({
      statusCode: 401,
      message: 'Unauthorised'
    })

    expect(mocks.hashPassword).toHaveBeenCalledWith('newPassword')

    expect(mocks.verifyPassword).toHaveBeenCalledWith(
      'hashedOldPassword',
      'oldPassword'
    )

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.clearUserSession).not.toHaveBeenCalled()
  })
})
