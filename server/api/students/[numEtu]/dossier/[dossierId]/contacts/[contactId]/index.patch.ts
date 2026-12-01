import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { contactIdSchema, contactSchema } from '~~/shared/schemas/contact'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Met à jour un contact pour un dossier de recherche spécifique d\'un étudiant.',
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
      },
      {
        name: 'contactId',
        in: 'path',
        description: 'L\'identifiant du contact à mettre à jour.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    requestBody: {
      description: 'Les informations du contact à mettre à jour.',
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
              fonction: { type: 'string' }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Le contact mis à jour.',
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
                  fonction: { type: 'string' },
                  idRecherche: { type: 'number' }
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

const schema = z.object({
  numEtu: studentIdSchema,
  contactId: contactIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, contactId } = await getValidatedRouterParams(event, schema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const body = await readValidatedBody(event, contactSchema.partial().parse)

  const updatedContact = await prisma.demarcheContact.update({
    where: {
      idContact: contactId
    },
    data: body
  })

  return {
    statusCode: 200,
    data: updatedContact
  }
})
