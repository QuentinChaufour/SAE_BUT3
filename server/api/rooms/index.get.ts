import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['rooms'],
    description: 'Get the names of all rooms.',
    responses: {
      200: {
        description: 'The list of room names.',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: { type: 'string' }
            }
          }
        }
      }
    }
  }
})

export default defineEventHandler(async (event) => {
  // TODO (deploy): Décomenter le checkAuth
  //await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])
  const rooms = await prisma.salle.findMany({
    select: { nomSalle: true },
    orderBy: { nomSalle: 'asc' }
  })

  return rooms.map(room => room.nomSalle)
})
