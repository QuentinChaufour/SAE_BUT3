import { prisma } from '~~/server/utils/prisma'
import { changePasswordSchema } from '~~/shared/schemas/login'
import { checkAuth } from '~~/server/utils/middleware'

defineRouteMeta({
  openAPI: {
    tags: ['auth'],
    description: 'Modifier le mot de passe d\'un utilisateur.',
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['oldPassword', 'newPassword'],
            properties: {
              oldPassword: {
                type: 'string',
                format: 'password',
                description: 'Mot de passe actuel.'
              },
              newPassword: {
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
      200: {
        description: 'Mot de passe modifié avec succès.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', example: true }
              }
            }
          }
        }
      },
      400: {
        description: 'Les données fournies sont invalides.'
      },
      401: {
        description: 'Identifiant ou ancien mot de passe incorrect.'
      }
    }
  }
})

export default defineEventHandler(async (event) => {
  const userSession = await checkAuth(event)

  const body = await readValidatedBody(event, changePasswordSchema.parse)
  const hashedPassword = await hashPassword(body.newPassword)

  const user = await prisma.auth.findFirst({ where: { login: userSession.user?.numId } })
  if (!user) {
    throw createError({
      statusCode: 401,
      message: 'Unauthorised'
    })
  }

  const result = await verifyPassword(user.password, body.oldPassword)
  if (!result) {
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

  // Supprimer la session de l'utilisateur pour forcer la reconnexion
  await clearUserSession(event)

  return { success: true }
})
