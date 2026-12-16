import { z } from 'zod/v4'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { yearSchema } from '~~/shared/schemas/year'
import { numPersonnelSchema } from '~~/shared/schemas/personnel'
import { Etudiant } from '~~/generated/prisma/client'

const routeSchema = z.object({
  teacherId: numPersonnelSchema
})

const querySchema = z.object({
  year: yearSchema
})

export default defineEventHandler(async (event) => {

  const { teacherId } = routeSchema.parse(event.context.params)
  const { year } = querySchema.parse(getQuery(event))

  await checkAuthWithOnlySelfData(event, teacherId, [UserRole.Teacher])

  const followedStudents: Etudiant[] = await prisma.enseignantEtuFavori.findMany({
    where: {
      numEnseignant: teacherId,
      annee: year
    },
    select: {
      Etudiant: true
    }
  }).then((results) => results.map((result) => result.Etudiant))

  return followedStudents
})
