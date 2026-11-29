import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { contactSchema } from '~~/shared/schemas/contact'
import { studentIdSchema } from '~~/shared/schemas/student'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Crée un contact pour un dossier de recherche spécifique d\'un étudiant lié a aucun événement.',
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
              nom: { type: 'string' },
              prenom: { type: 'string' },
              email: { type: 'string' },
              telephone: { type: 'string' },
              fonction: { type: 'string' },
              idRecherche: { type: 'number' }
            },
            required: ['nom', 'idRecherche']
          }
        }
      }
    },
    responses: {
      201: {
        description: 'Le contact crée.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'number' },
                  nom: { type: 'string' },
                  prenom: { type: 'string' },
                  email: { type: 'string' },
                  telephone: { type: 'string' },
                  fonction: { type: 'string' }
                }
              }
            }
          }
        }

      },
      403: { description: 'Forbidden' },
      500: { description: 'Erreur lors de la création du contact' }
    }
  }
})

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  // Validate the request body against the contactSchema
  const body = await readValidatedBody(event, contactSchema.parse)

  const contact = await prisma.demarcheContact.create({
    data: {
      nom: body.nom!,
      prenom: body.prenom,
      email: body.email,
      telephone: body.telephone,
      fonction: body.fonction,
      idRecherche: dossierId
    }
  })

  // Check if the demarcheRechercheContact was created successfully
  // If not, return an error response (e.g., if the event does not exist)
  if (!contact) {
    return sendError(event, createError({
      statusCode: 500,
      message: 'Erreur lors de la création du contact'
    }))
  }

  return {
    statusCode: 201,
    data: contact
  }
})
