import { prisma } from '~~/server/utils/prisma'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { z } from 'zod/v4'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Récupère la liste des contacts d\'un dossier de recherche spécifique d\'un étudiant.',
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
    responses: {
      200: {
        description: 'La liste des contacts du dossier de recherche.',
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
  dossierId: dossierIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, schema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student, UserRole.Secretary, UserRole.Teacher, UserRole.Admin])

  const contacts = await prisma.demarcheContact.findMany({
    where: {
      idRecherche: dossierId
    }
  })

  return {
    statusCode: 200,
    data: contacts
  }
})
