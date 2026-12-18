import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserSessionRequired } from '#auth-utils'
import { checkDepartmentAccess } from '../../../../server/utils/department-access'
import UserRole from '../../../../shared/types/role'

const mocks = vi.hoisted(() => ({
  countMembership: vi.fn(),
  findManyAssignments: vi.fn()
}))

vi.mock('~~/server/utils/prisma', () => ({
  prisma: {
    appartenir: { count: mocks.countMembership },
    anneeEnseignant: { findMany: mocks.findManyAssignments }
  }
}))

vi.stubGlobal(
  'createError',
  (error: { statusCode: number, message: string }) => Object.assign(new Error(error.message), error)
)

function createSession(role: UserRole, numId: string): UserSessionRequired {
  return { user: { role, numId } }
}

describe('department-access utils', () => {
  describe('checkDepartmentAccess', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    it('allows admins without querying department assignments', async () => {
      await expect(checkDepartmentAccess(createSession(UserRole.Admin, 'p12345'), 7)).resolves.toBeUndefined()

      expect(mocks.countMembership).not.toHaveBeenCalled()
      expect(mocks.findManyAssignments).not.toHaveBeenCalled()
    })

    it('allows a secretary with an active department membership', async () => {
      mocks.countMembership.mockResolvedValue(1)

      await expect(checkDepartmentAccess(createSession(UserRole.Secretary, 'p1235678'), 7)).resolves.toBeUndefined()

      expect(mocks.countMembership).toHaveBeenCalledWith({
        where: {
          idDepartement: 7,
          numPersonnel: 'p1235678',
          dateDebut: { lte: expect.any(Date) },
          OR: [
            { dateFin: null },
            { dateFin: { gte: expect.any(Date) } }
          ]
        }
      })
    })

    it('forbids a secretary without department link', async () => {
      mocks.countMembership.mockResolvedValue(0)
      await expect(checkDepartmentAccess(createSession(UserRole.Secretary, 'p12345678'), 7)).rejects.toMatchObject({ statusCode: 403, message: 'Forbidden' })
    })

    it('allows a teacher assigned to the department current year', async () => {
      mocks.findManyAssignments.mockResolvedValue([{ annee: '2026-2027', Departement: { anneeActuelle: '2026-2027' } }])

      await expect(checkDepartmentAccess(createSession(UserRole.Teacher, 'p12345'), 7)).resolves.toBeUndefined()

      expect(mocks.findManyAssignments).toHaveBeenCalledWith({
        where: { idDepartement: 7, numEnseignant: 'p12345' },
        select: {
          annee: true,
          Departement: { select: { anneeActuelle: true } }
        }
      })
    })

    it('forbids a teacher assigned only to a previous year', async () => {
      mocks.findManyAssignments.mockResolvedValue([{ annee: '2025-2026', Departement: { anneeActuelle: '2026-2027' } }])

      await expect(checkDepartmentAccess(createSession(UserRole.Teacher, 'p12345'), 7)).rejects.toMatchObject({ statusCode: 403, message: 'Forbidden' })
    })

    it('forbids roles without department access', async () => {
      await expect(checkDepartmentAccess(createSession(UserRole.Student, 'o1234567'), 7)).rejects.toMatchObject({ statusCode: 403, message: 'Forbidden' })

      expect(mocks.countMembership).not.toHaveBeenCalled()
      expect(mocks.findManyAssignments).not.toHaveBeenCalled()
    })
  })
})
