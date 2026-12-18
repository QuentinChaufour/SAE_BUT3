import { prisma } from '~~/server/utils/prisma'
import { passwordSchema } from '~~/shared/schemas/login'
import { checkAuth } from '~~/server/utils/middleware'
import z from 'zod'

const bodySchema = z.object({
  password: passwordSchema
})

defineRouteMeta({
  openAPI: {
    tags: ['auth'],
    description: 'Réinitialiser le mot de passe d\'un utilisateur (ayant une réinitialisation requise).',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['password'],
            properties: {
              password: {
                type: 'string',
                format: 'password',
                description: 'Nouveau mot de passe.'
              }
            }
          }
        }
      }
    },
    responses: {
      204: { description: 'Mot de passe réinitialisé avec succès.' },
      400: { description: 'Les données fournies sont invalides.' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const userSession = await checkAuth(event)

  const body = await readValidatedBody(event, bodySchema.parse)
  const hashedPassword = await hashPassword(body.password)

  const user = await prisma.auth.findFirst({ where: { login: userSession.user?.numId, resetPasswordProchainLogin: true } })
  if (!user) {
    throw createError({
      statusCode: 401,
      message: 'Unauthorised'
    })
  }

  await prisma.auth.update({
    where: { login: user.login },
    data: {
      password: hashedPassword,
      resetPasswordProchainLogin: false
    }
  })

  return sendNoContent(event)
})
