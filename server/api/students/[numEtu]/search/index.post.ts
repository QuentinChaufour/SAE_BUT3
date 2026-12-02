import { prisma } from '~~/server/utils/prisma'
import { z } from 'zod/v4'

import { studentIdSchema } from '~~/shared/schemas/student'
import { studentSearchFields } from '~~/shared/schemas/student-search'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

const paramsSchema = z.object({
  numEtu: studentIdSchema
})

const bodySchema = studentSearchFields.extend({
  idInscription: z.number('Le numéro d\'inscription est requis.').positive('Le numéro d\'inscription doit être un nombre positif.').nonoptional()
})

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Créer une recherche de stage pour un étudiant.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        required: true,
        description: 'Numéro de l\'étudiant.',
        schema: {
          type: 'string'
        }
      }
    ],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['titre', 'alternance', 'idEntreprise', 'annee'],
            properties: {
              titre: {
                type: 'string',
                description: 'Titre de la recherche de stage (5 à 100 caractères).'
              },
              description: {
                type: 'string',
                nullable: true,
                description: 'Description de la recherche (2000 caractères maximum).'
              },
              alternance: {
                type: 'boolean',
                description: 'Indique si la recherche concerne une alternance.'
              },
              idEntreprise: {
                type: 'number',
                description: 'Identifiant de l’entreprise ciblée.'
              },
              annee: {
                type: 'string',
                description: 'Année universitaire de la recherche.'
              },
              idInscription: {
                type: 'number',
                description: 'Numéro d\'inscription de l\'étudiant.'
              },
              tags: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    idTag: { type: 'number' },
                    nomTag: { type: 'string' }
                  }
                },
                description: 'Liste des identifiants de tags associés à la recherche.'
              }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'La recherche de stage créée.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                idRecherche: { type: 'number' },
                titre: { type: 'string' },
                description: { type: 'string', nullable: true },
                alternance: { type: 'boolean' },
                idEntreprise: { type: 'number' },
                numEtu: { type: 'string' },
                annee: { type: 'string' },
                dateCreation: { type: 'string', format: 'date-time' },
                dateDerniereModification: { type: 'string', format: 'date-time' },
                status: { type: 'string' }
              }
            }
          }
        }
      },
      400: {
        description: 'Les paramètres ou les données fournies sont invalides.'
      },
      403: {
        description: 'Forbidden'
      }
    }
  }
})

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, paramsSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, params.numEtu, [UserRole.Student, UserRole.Secretary, UserRole.Admin])

  const body = await readValidatedBody(event, bodySchema.parse)

  const inscription = await prisma.inscription.count({
    where: { idInscription: body.idInscription, numEtu: params.numEtu }
  })
  if (!inscription) {
    throw createError({
      statusCode: 400,
      message: 'Le numéro d\'inscription est invalide pour cet étudiant.'
    })
  }

  const created = await prisma.$transaction(async (prisma) => {
    const created = await prisma.rechercheStage.create({
      data: {
        titre: body.titre,
        description: body.description,
        alternance: body.alternance,
        idInscription: body.idInscription,
        idEntreprise: body.idEntreprise
      }
    })

    if (body.tags && body.tags.length > 0) {
      const tagsToConnect = body.tags.map(tag => ({ idTag: tag.idTag }))
      await prisma.departementTagRecherche.createMany({
        data: tagsToConnect.map(tag => ({
          idTag: tag.idTag,
          idRecherche: created!.idRecherche
        })),
        skipDuplicates: true
      })
    }

    return created
  })

  return created
})
