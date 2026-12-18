import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuthWithDepartmentsCheck: vi.fn(),
  findDepartment: vi.fn(),
  findFormation: vi.fn(),
  createManyStudents: vi.fn(),
  createManyEnrollments: vi.fn(),
  createManyAuth: vi.fn(),
  hashPassword: vi.fn(),
  transaction: vi.fn(),
  setResponseStatus: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    departement: { findUnique: mocks.findDepartment },
    formation: { findFirst: mocks.findFormation },
    $transaction: mocks.transaction
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('setResponseStatus', mocks.setResponseStatus)
vi.stubGlobal('hashPassword', mocks.hashPassword)
vi.stubGlobal(
  'readValidatedBody',
  async (event: H3Event, validate: (body: unknown) => unknown) => validate(event.context.body)
)

let handler: typeof import('~~/server/api/students/import/index.post')['default']

function createEvent(body: Record<string, unknown>): H3Event {
  return { context: { body } } as unknown as H3Event
}

describe('POST /api/students/import', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    handler = (await import('~~/server/api/students/import/index.post')).default

    mocks.findDepartment.mockResolvedValue({
      idDepartement: 4,
      nom: 'Informatique',
      anneeActuelle: '2026-2027'
    })
    mocks.findFormation.mockResolvedValue({ idFormation: 6 })
    mocks.createManyStudents.mockResolvedValue({ count: 1 })
    mocks.createManyEnrollments.mockResolvedValue({ count: 1 })
    mocks.createManyAuth.mockResolvedValue({ count: 1 })
    mocks.hashPassword.mockResolvedValue('hashed-password')
    mocks.transaction.mockImplementation(async callback => callback({
      etudiant: { createMany: mocks.createManyStudents },
      inscription: { createMany: mocks.createManyEnrollments },
      auth: { createMany: mocks.createManyAuth }
    }))
  })

  it('creates students and links them to formations through inscriptions', async () => {
    const formationName = 'BUT3 Informatique'

    await expect(handler(createEvent({
      idDepartment: 4,
      students: {
        [formationName]: [{
          numEtu: 'o12345678',
          nom: 'Martin',
          prenom: 'Claire',
          email: 'claire@example.com',
          formation: formationName
        }]
      }
    }))).resolves.toBeTruthy()

    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(
      expect.anything(),
      4,
      [UserRole.Secretary]
    )
    expect(mocks.findDepartment).toHaveBeenCalledWith({
      where: { idDepartement: 4 },
      select: { idDepartement: true, nom: true, anneeActuelle: true }
    })
    expect(mocks.createManyStudents).toHaveBeenCalledWith({
      data: [{
        numEtu: 'o12345678',
        nom: 'Martin',
        prenom: 'Claire',
        email: 'claire@example.com'
      }],
      skipDuplicates: true
    })
    expect(mocks.createManyEnrollments).toHaveBeenCalledWith({
      data: [{
        numEtu: 'o12345678',
        idFormation: 6,
        annee: '2026-2027'
      }],
      skipDuplicates: true
    })
    expect(mocks.createManyAuth).toHaveBeenCalledWith({
      data: [{
        numEtu: 'o12345678',
        login: 'o12345678',
        password: 'hashed-password'
      }],
      skipDuplicates: true
    })
  })

  it('rejects a string department ID', async () => {
    await expect(handler(createEvent({ idDepartment: '4', students: {} }))).rejects.toThrow()

    expect(mocks.findDepartment).not.toHaveBeenCalled()
    expect(mocks.checkAuthWithDepartmentsCheck).not.toHaveBeenCalled()
  })
})
