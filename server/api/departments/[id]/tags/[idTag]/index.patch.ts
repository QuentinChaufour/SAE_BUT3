import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod/v4'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { idDepartementSchema } from '~~/shared/schemas/department'
import { idTagSchema, nomTagSchema } from '~~/shared/schemas/tag'

const bodySchema = z.object({
  nomTag: nomTagSchema
})

const paramsSchema = z.object({
  id: idDepartementSchema,
  idTag: idTagSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['departments-tags'],
    description: 'Modifier un domaine existant d\'un département.',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              nomTag: {
                type: 'string',
                description: 'Nom du domaine'
              }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Le domaine modifié.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                idTag: { type: 'number' },
                nomTag: { type: 'string' }
              }
            }
          }
        }
      },
      400: { description: 'Les paramètres ou les données fournies sont invalides.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithDepartmentsCheck(event, params.id, [UserRole.Admin, UserRole.Secretary])

  const body = await readValidatedBody(event, bodySchema.parse)

  const updated = await prisma.departementTag.update({
    where: { idDepartement: params.id, idTag: params.idTag },
    data: { nomTag: body.nomTag },
    select: { idTag: true, nomTag: true }
  })

  return updated
})
