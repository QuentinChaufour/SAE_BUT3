import { z } from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

const querySchema = z.object({
  departmentId: z.coerce.number().int().positive()
})

defineRouteMeta({
  openAPI: {
    tags: ['classes'],
    description: 'Get the names of all classes in a department.',
    parameters: [
      {
        name: 'departmentId',
        in: 'query',
        description: 'The department identifier.',
        required: true,
        schema: { type: 'integer' }
      }
    ],
    responses: {
      200: {
        description: 'The list of class names.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: { type: 'string' }
            }
          }
        }
      },
      400: { description: 'Invalid department identifier.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  // TODO (deploy): Décomenter le checkAuth
  //await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])
  
  const { departmentId } = await getValidatedQuery(event, querySchema.parse)
  const classes = await prisma.formation.findMany({
    where: { idDepartement: departmentId },
    select: { nomFormation: true },
    orderBy: { nomFormation: 'asc' }
  })

  return classes.map(({ nomFormation }) => nomFormation)
})
