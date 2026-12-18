import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['departments-formations'],
    description: 'Récupérer les formations d\'un département.',
    parameters: [
      {
        name: 'departementId',
        in: 'path',
        description: 'Le numéro du département.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    responses: {
      200: {
        description: 'Les formations du département ont été récupérées avec succès.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  idFormation: { type: 'number' },
                  nomFormation: { type: 'string' }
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

const paramsSchema = z.object({
  id: departementIdSchema
})

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, paramsSchema.parse)
  await checkAuthWithDepartmentsCheck(event, params.id, [UserRole.Secretary])

  return prisma.formation.findMany({
    where: { idDepartement: params.id },
    select: {
      idFormation: true,
      nomFormation: true
    }
  })
})
