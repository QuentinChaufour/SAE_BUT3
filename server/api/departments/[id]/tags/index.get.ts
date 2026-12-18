import { z } from 'zod/v4'
import { prisma } from '~~/server/utils/prisma'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { checkAuth } from '~~/server/utils/middleware'
import { checkDepartmentAccess } from '~~/server/utils/department-access'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['departments-tags'],
    description: 'Récupère les tags d\'un département.',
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
        description: 'Tags récupérés avec succès.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                statusCode: { type: 'number' },
                data: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      nomTag: { type: 'string' },
                      idTag: { type: 'number' }
                    }
                  }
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
  // Validate the route parameters using the schema, or throw an error if validation fails
  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  const session = await checkAuth(event, [UserRole.Student, UserRole.Teacher, UserRole.Admin, UserRole.Secretary])
  if (session.user.role === UserRole.Secretary) await checkDepartmentAccess(session, params.id)

  // Fetch the corresponding department tags
  const departementTags = await prisma.departementTag.findMany({
    where: {
      idDepartement: params.id
    },
    select: {
      nomTag: true,
      idTag: true
    }
  })

  // Return the department tags in the response under the "data" key, along with a success status
  return {
    statusCode: 200,
    data: departementTags
  }
})
