import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod/v4'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { idDepartementSchema } from '~~/shared/schemas/department'
import { idTagSchema } from '~~/shared/schemas/tag'

const paramsSchema = z.object({
  id: idDepartementSchema,
  idTag: idTagSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['departments-tags'],
    description: 'Supprimer un domaine d\'un département.',
    responses: {
      204: { description: 'Le domaine a été supprimé avec succès.' },
      404: { description: 'Le domaine ou le département n\'existe pas.' },
      400: { description: 'Les paramètres ou les données fournies sont invalides.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithDepartmentsCheck(event, params.id, [UserRole.Admin, UserRole.Secretary])

  const deleted = await prisma.departementTag.delete({ where: { idDepartement: params.id, idTag: params.idTag } })
  if (!deleted) throw createError({ statusCode: 404, message: 'Domain not found' })

  return sendNoContent(event)
})
