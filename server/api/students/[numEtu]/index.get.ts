import { z } from 'zod/v4'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { prisma } from '~~/server/utils/prisma'
import { studentIdSchema } from '~~/shared/schemas/student'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Obtenir les informations d\'un étudiant.',
    parameters: [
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
        description: 'L\'année de l\'inscription.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'departementId',
        in: 'query',
        description: 'L\'identifiant du département de l\'inscription.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    responses: {
      200: {
        description: 'Les informations de l\'étudiant.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                numEtu: { type: 'string' },
                nom: { type: 'string' },
                prenom: { type: 'string' },
                email: { type: 'string' },
                idInscription: { type: 'number' }
              }
            }
          }
        }
      },
      403: { description: 'Forbidden' },
      404: {
        description: 'L\'étudiant n\'a pas été trouvé ou n\'a pas d\'inscription pour l\'année et le département spécifiés.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                statusCode: { type: 'number' },
                statusMessage: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema
})

const querySchema = z.object({
  year: yearSchema,
  departementId: departementIdSchema
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Teacher, UserRole.Secretary])

  const { numEtu } = await getValidatedRouterParams(event, routeSchema.parse)
  const { year, departementId } = await getValidatedQuery(event, querySchema.parse)

  const student = await prisma.etudiant.findUnique({
    where: {
      numEtu,
      Inscription: {
        some: {
          annee: year,
          Formation: {
            idDepartement: departementId
          }
        }
      }
    },
    select: {
      numEtu: true,
      nom: true,
      prenom: true,
      email: true,
      Inscription: {
        where: {
          annee: year,
          Formation: {
            idDepartement: departementId
          }
        },
        select: {
          idInscription: true
        }
      }
    }
  })

  if (!student) {
    throw createError({
      statusCode: 404,
      statusMessage: `Student with numEtu ${numEtu} not found for year ${year} and departementId ${departementId}`
    })
  }

  const idInscription = student.Inscription[0]?.idInscription

  if (!idInscription) {
    throw createError({
      statusCode: 404,
      statusMessage: `Student with numEtu ${numEtu} has no valid inscription for year ${year} and departementId ${departementId}`
    })
  }

  return {
    numEtu: student.numEtu,
    nom: student.nom,
    prenom: student.prenom,
    email: student.email,
    idInscription: idInscription
  }
})
