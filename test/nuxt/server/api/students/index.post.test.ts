import type { H3Event } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserRole from '~~/shared/types/role'

const mocks = vi.hoisted(() => ({
  checkAuthWithDepartmentsCheck: vi.fn(),
  findFormation: vi.fn(),
  countEnrollment: vi.fn(),
  findStudent: vi.fn(),
  createStudent: vi.fn(),
  createAuth: vi.fn(),
  createEnrollment: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    formation: { findUnique: mocks.findFormation },
    inscription: {
      count: mocks.countEnrollment,
      create: mocks.createEnrollment
    },
    etudiant: {
      findUnique: mocks.findStudent,
      create: mocks.createStudent
    },
    auth: { create: mocks.createAuth },
    $transaction: mocks.transaction
  }
}))

vi.mock('~~/server/utils/middleware', () => ({
  checkAuthWithDepartmentsCheck: mocks.checkAuthWithDepartmentsCheck
}))

vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('defineRouteMeta', () => {})
vi.stubGlobal('hashPassword', mocks.hashPassword)
vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) =>
    Object.assign(new Error(error.message), error)
)
vi.stubGlobal(
  'readValidatedBody',
  async (
    event: H3Event,
    parse: (body: unknown) => unknown
  ) => parse(event.context.body)
)

const body = {
  numEtu: 'o123456789',
  nom: 'Dupont',
  prenom: 'Jean',
  email: 'jean@example.test',
  idFormation: 7
}

const student = {
  numEtu: body.numEtu,
  nom: body.nom,
  prenom: body.prenom,
  email: body.email
}

const transactionClient = {
  etudiant: {
    findUnique: mocks.findStudent,
    create: mocks.createStudent
  },
  auth: { create: mocks.createAuth },
  inscription: { create: mocks.createEnrollment }
}

function createEvent(eventBody: Record<string, unknown> = body): H3Event {
  return { context: { body: eventBody } } as unknown as H3Event
}

let handler: typeof import('~~/server/api/students/index.post')['default']

describe('POST /api/students', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mocks.findFormation.mockResolvedValue({
      idDepartement: 4,
      Departement: { anneeActuelle: '2026-2027' }
    })

    mocks.countEnrollment.mockResolvedValue(0)
    mocks.findStudent.mockResolvedValue(null)
    mocks.createStudent.mockResolvedValue(student)
    mocks.createAuth.mockResolvedValue({})
    mocks.createEnrollment.mockResolvedValue({})
    mocks.hashPassword.mockResolvedValue('hashed-password')
    mocks.transaction.mockImplementation(async callback => callback(transactionClient))

    handler = (await import('~~/server/api/students/index.post')).default
  })

  it('creates a new student, auth account, and enrollment', async () => {
    const event = createEvent()

    await expect(handler(event)).resolves.toEqual(student)

    expect(mocks.checkAuthWithDepartmentsCheck).toHaveBeenCalledWith(event, 4, [UserRole.Secretary])
    expect(mocks.findFormation).toHaveBeenCalledWith({
      where: { idFormation: 7 },
      select: {
        idDepartement: true,
        Departement: { select: { anneeActuelle: true } }
      }
    })
    expect(mocks.countEnrollment).toHaveBeenCalledWith({
      where: {
        numEtu: 'o123456789',
        idFormation: 7,
        annee: '2026-2027'
      }
    })
    expect(mocks.transaction).toHaveBeenCalledOnce()
    expect(mocks.createStudent).toHaveBeenCalledWith({
      data: {
        numEtu: 'o123456789',
        nom: 'Dupont',
        prenom: 'Jean',
        email: 'jean@example.test'
      }
    })
    expect(mocks.hashPassword).toHaveBeenCalledWith('o123456789')
    expect(mocks.createAuth).toHaveBeenCalledWith({
      data: {
        login: 'o123456789',
        password: 'hashed-password',
        numEtu: 'o123456789'
      }
    })
    expect(mocks.createEnrollment).toHaveBeenCalledWith({
      data: {
        numEtu: 'o123456789',
        idFormation: 7,
        annee: '2026-2027'
      }
    })
  })

  it('enrolls an existing student without recreating the student or auth account', async () => {
    const existingStudent = { ...student, nom: 'Dupont', prenom: 'Jean' }
    mocks.findStudent.mockResolvedValueOnce(existingStudent)

    await expect(handler(createEvent())).resolves.toEqual(existingStudent)

    expect(mocks.findStudent).toHaveBeenCalledWith({ where: { numEtu: 'o123456789' } })
    expect(mocks.createStudent).not.toHaveBeenCalled()
    expect(mocks.createAuth).not.toHaveBeenCalled()
    expect(mocks.createEnrollment).toHaveBeenCalledWith({
      data: {
        numEtu: 'o123456789',
        idFormation: 7,
        annee: '2026-2027'
      }
    })
    expect(mocks.hashPassword).not.toHaveBeenCalled()
  })

  it('rejects invalid request bodies before querying the database', async () => {
    await expect(handler(createEvent({ ...body, idFormation: 0 }))).rejects.toThrow()

    expect(mocks.checkAuthWithDepartmentsCheck).not.toHaveBeenCalled()
    expect(mocks.findFormation).not.toHaveBeenCalled()
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('returns a bad request when the formation does not exist', async () => {
    mocks.findFormation.mockResolvedValueOnce(null)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 400,
      message: 'Formation not found.'
    })

    expect(mocks.countEnrollment).not.toHaveBeenCalled()
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('returns a conflict when the student is already enrolled this year', async () => {
    mocks.countEnrollment.mockResolvedValueOnce(1)

    await expect(handler(createEvent())).rejects.toMatchObject({
      statusCode: 409,
      message: 'Student with this numEtu and formation already exists.'
    })

    expect(mocks.transaction).not.toHaveBeenCalled()
  })
})
