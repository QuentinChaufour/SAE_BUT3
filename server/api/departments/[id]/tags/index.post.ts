import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod/v4'
import { checkAuth } from '~~/server/utils/middleware'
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
    description: 'Créer un domaine pour un département.',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              nom: {
                type: 'string',
                description: 'Nom du domaine'
              },
              annee: {
                type: 'string',
                description: 'Année universitaire du département'
              }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Le domaine créé.',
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
      409: { description: 'Un domaine avec ce nom existe déjà pour ce département.' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Admin])

  const params = await getValidatedRouterParams(event, paramsSchema.parse)
  const body = await readValidatedBody(event, bodySchema.parse)

  const count = await prisma.departementTag.count({
    where: { idDepartement: params.id, nomTag: body.nomTag }
  })

  if (count) throw createError({
    statusCode: 409,
    message: 'Un domaine avec ce nom existe déjà pour ce département.'
  })

  const created = await prisma.departementTag.create({
    data: { nomTag: body.nomTag, idDepartement: params.id! },
    select: { idTag: true, nomTag: true }
  })

  return created
})
