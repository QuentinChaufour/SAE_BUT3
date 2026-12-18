import type { UserSessionRequired } from '#auth-utils'
import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'

export async function checkDepartmentAccess(session: UserSessionRequired, idDepartement: number): Promise<void> {
  switch (session.user.role) {
    case UserRole.Admin:
      return
    case UserRole.Secretary: {
      const membershipCount = await prisma.appartenir.count({
        where: {
          idDepartement,
          numPersonnel: session.user.numId,
          dateDebut: { lte: new Date() },
          OR: [
            { dateFin: null },
            { dateFin: { gte: new Date() } }
          ]
        }
      })
      if (membershipCount) return
      break
    }
    case UserRole.Teacher: {
      const assignments = await prisma.anneeEnseignant.findMany({
        where: {
          idDepartement,
          numEnseignant: session.user.numId
        },
        select: {
          annee: true,
          Departement: {
            select: { anneeActuelle: true }
          }
        }
      })

      if (assignments.some(({ annee, Departement }) => annee === Departement.anneeActuelle)) return
      break
    }
  }

  throw createError({
    statusCode: 403,
    message: 'Forbidden'
  })
}
