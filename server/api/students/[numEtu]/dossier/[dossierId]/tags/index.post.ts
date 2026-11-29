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
              tag: { type: 'string', nullable: true }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Tag ajouté avec succès au dossier.'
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

const addTagSchema = z.object({
  tag: z.string().nonoptional()
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, paramsSchema.parse)
  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])
  const { tag } = await readValidatedBody(event, addTagSchema.parse)

  try {
    // TODO restrict the tag to the department of the student in case
    //  other departments have the same tag name
    const tagId = await prisma.departementTag.findFirst({
      where: {
        nomTag: tag
      },
      select: {
        idTag: true
      }
    })

    if (!tagId) {
      throw new Error('Tag not found')
    }

    await prisma.departementTagRecherche.create({
      data: {
        idRecherche: dossierId,
        idTag: tagId.idTag
      }
    })

    return {
      statusCode: 200,
      message: `Tag : ${tag} Added successfully`
    }
  } catch {
    throw createError({
      statusCode: 404,
      message: `Tag: ${tag} not found`
    })
  }
})
