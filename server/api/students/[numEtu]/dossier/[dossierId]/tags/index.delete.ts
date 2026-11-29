import { z } from 'zod/v4'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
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
        description: 'La liste des personnels.',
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
      404: { description: 'Tag not found' }
    }
  }
})

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema
})

const deleteTagSchema = z.object({
  tag: z.string().nonoptional()
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const { tag } = await readValidatedBody(event, deleteTagSchema.parse)

  try {
    const tagId = await findTagIdByName(dossierId, tag)
    await prisma.departementTagRecherche.delete({
      where: {
        idRecherche_idTag: {
          idRecherche: dossierId,
          idTag: tagId
        }
      }
    })
  } catch {
    throw createError({
      statusCode: 404,
      message: `Tag: ${tag} not found`
    })
  }

  return {
    statusCode: 200,
    message: `Tag : ${tag} deleted successfully`
  }
})

async function findTagIdByName(dossierId: number, tagName: string) {
  const tag = await prisma.departementTagRecherche.findFirst({
    where: {
      idRecherche: dossierId,
      DepartementTag: {
        nomTag: tagName
      }
    },
    select: {
      idTag: true
    }
  })

  if (!tag) {
    throw new Error('Tag not found')
  }

  return tag.idTag
}
