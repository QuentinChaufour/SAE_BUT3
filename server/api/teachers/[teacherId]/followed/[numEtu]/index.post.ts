import { z } from 'zod/v4'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { yearSchema } from '~~/shared/schemas/year'
import { numPersonnelSchema } from '~~/shared/schemas/personnel'
import { studentIdSchema } from '~~/shared/schemas/student'

const routeSchema = z.object({
  teacherId: numPersonnelSchema,
  numEtu: studentIdSchema
})

const querySchema = z.object({
  year: yearSchema
})

export default defineEventHandler(async (event) => {

  const { teacherId, numEtu } = routeSchema.parse(event.context.params)
  const { year } = querySchema.parse(getQuery(event))

  await checkAuthWithOnlySelfData(event, teacherId, [UserRole.Teacher])

  await prisma.enseignantEtuFavori.create({
    data: {
      numEnseignant: teacherId,
      annee: year,
      numEtu: numEtu
    }
  })
})
