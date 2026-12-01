import { z } from 'zod/v4'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Supprimer un tag d\'un dossier de recherche spécifique d\'un étudiant.',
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
        name: 'tagId',
        in: 'path',
        description: 'Filtrer un tag spécifique du dossier de recherche.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    responses: {
      200: { description: 'Tag supprimé avec succès.' },
      403: { description: 'Forbidden' },
      404: { description: 'Tag not found' }
    }
  }
})

const paramsSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  tagId: z.string().transform(Number).nonoptional()
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId, tagId } = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  try {
    await prisma.departementTagRecherche.delete({
      where: {
        idRecherche_idTag: {
          idRecherche: dossierId,
          idTag: tagId
        }
      }
    })

    return {
      statusCode: 200,
      message: `Tag deleted successfully`
    }
  } catch {
    throw createError({
      statusCode: 404,
      message: `Tag not found`
    })
  }
})
