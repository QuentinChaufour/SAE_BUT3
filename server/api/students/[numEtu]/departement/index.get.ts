import { z } from 'zod/v4'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import UserRole from '~~/shared/types/role'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'

// TODO a refaire avec gestion des années etc ...

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Récupère le département universitaire d\'un étudiant.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        description: 'Le numéro d\'étudiant.',
        required: true,
        schema: { type: 'string' }
      }
    ],
    responses: {
      200: {
        description: 'Département récupéré avec succès.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                statusCode: { type: 'number' },
                data: {
                  type: 'object',
                  properties: {
                    idDepartement: { type: 'string' },
                    nomDepartement: { type: 'string' }
                  }
                }
              }
            }
          }
        }
      },
      403: { description: 'Forbidden' },
      404: { description: 'Département non trouvé pour l\'étudiant donné' }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu } = routeSchema.parse(event.context.params)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student, UserRole.Secretary, UserRole.Teacher, UserRole.Admin])

  const departementId = await prisma.etudiant.findFirst({
    where: {
      numEtu
    },
    select: {
      Inscription: {
        select: {
          Formation: {
            select: {
              idDepartement: true
            }
          }
        }
      }
    }
  })

  if (!departementId || !departementId.Inscription || departementId.Inscription.length === 0) {
    throw createError({
      statusCode: 404,
      message: 'Departement not found for the given studentId'
    })
  }

  const departement = await prisma.departement.findUnique({
    where: {
      idDepartement: departementId.Inscription[0]?.Formation.idDepartement
    }
  })

  return {
    statusCode: 200,
    data: departement
  }
})
