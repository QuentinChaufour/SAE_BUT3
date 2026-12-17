import { z } from 'zod/v4'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { yearSchema } from '~~/shared/schemas/year'
import { numPersonnelSchema } from '~~/shared/schemas/personnel'
import { studentIdSchema } from '~~/shared/schemas/student'

defineRouteMeta({
  openAPI: {
    tags: ['teacher'],
    description: 'Supprime un étudiant suivi par un enseignant pour une année donnée.',
    parameters: [
      {
        name: 'teacherId',
        in: 'path',
        description: 'Le numéro d\'enseignant.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'numEtu',
        in: 'path',
        description: 'Le numéro d\'étudiant.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'year',
        in: 'query',
        description: 'L\'année pour laquelle l\'étudiant est suivi.',
        required: true,
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: { description: 'L\'étudiant a été supprimé avec succès.' },
      403: { description: 'Forbidden' }
    }
  }
})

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

  await prisma.enseignantEtuFavori.deleteMany({
    where: {
      numEnseignant: teacherId,
      annee: year,
      numEtu
    }
  })
})
