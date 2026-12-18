import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Modifier un dossier de recherche spécifique d\'un étudiant.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        description: 'Le numéro d\'étudiant.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'dossierId',
        in: 'path',
        description: 'Filtrer un dossier de recherche spécifique de l\'étudiant.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              description: { type: 'string', nullable: true },
              titre: { type: 'string', nullable: true },
              alternance: { type: 'boolean', nullable: true }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Le dossier modifié.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  description: { type: 'string', nullable: true },
                  titre: { type: 'string' },
                  alternance: { type: 'boolean' },
                  status: { type: 'string' },
                  idEntreprise: { type: 'number' },
                  idRecherche: { type: 'number' },
                  dateCreation: { type: 'string', format: 'date-time' },
                  dateModification: { type: 'string', format: 'date-time' },
                  idInscription: { type: 'number' }
                }
              }
            }
          }
        }

      },
      403: { description: 'Forbidden' },
      404: { description: 'Dossier not found' }
    }
  }
})

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema
})

const bodySchema = z.object({
  description: z.string().max(500, { message: 'La description ne peut pas dépasser 500 caractères' }).optional(),
  titre: z.string().max(100, { message: 'Le titre ne peut pas dépasser 100 caractères' }).optional(),
  alternance: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const body = await readValidatedBody(event, bodySchema.parse)

  if (Object.keys(body).length === 0) {
    return {
      statusCode: 200
    }
  }

  // récupérer le dossier de recherche
  const dossier = await prisma.rechercheStage.update({
    where: {
      idRecherche: dossierId
    },
    data: {
      ...body,
      dateDerniereModification: new Date().toISOString()
    }
  })

  if (!dossier) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'Dossier not found'
    }))
  }

  return {
    statusCode: 200,
    data: dossier
  }
})
