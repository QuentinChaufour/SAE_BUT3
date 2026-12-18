import { z } from 'zod/v4'
import { checkAuthWithOnlySelfData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { yearSchema } from '~~/shared/schemas/year'
import { numPersonnelSchema } from '~~/shared/schemas/personnel'
import type { Etudiant } from '~~/generated/prisma/client'

defineRouteMeta({
  openAPI: {
    tags: ['teacher'],
    description: 'Récupère les étudiants suivis par un enseignant pour une année donnée.',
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
      200: {
        description: 'Les étudiants suivit  par l\'enseignant.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  numEtu: { type: 'string', description: 'Numéro étudiant' },
                  nom: { type: 'string', description: 'Nom de l\'étudiant' },
                  prenom: { type: 'string', description: 'Prénom de l\'étudiant' },
                  email: { type: 'string', description: 'Email de l\'étudiant' }
                }
              }
            }
          }
        }
      },
      403: { description: 'Forbidden' }
    }
  }
})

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
  }).then(results => results.map(result => result.Etudiant))

  return followedStudents
})
