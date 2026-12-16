import { z } from 'zod/v4'
import { dossierIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { Demarche_Source, Recherche_Stage_Status } from '~~/generated/prisma/enums'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { getMostRelevantStatus } from '~~/shared/const/statusOrder'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Crée un nouvel événement.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        required: true,
        description: 'Numéro de l\'étudiant.',
        schema: {
          type: 'string'
        }
      },
      {
        name: 'dossierId',
        in: 'path',
        required: true,
        description: 'ID du dossier.',
        schema: {
          type: 'number'
        }
      }
    ],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              titre: { type: 'string' },
              description: { type: 'string' },
              date: { type: 'string', format: 'date' },
              source: { type: 'string', enum: Object.values(Demarche_Source) },
              status: { type: 'string', enum: Object.values(Recherche_Stage_Status) },
              contacts: {
                type: 'array',
                items: { type: 'number' },
                description: 'Liste des IDs des contacts associés à l\'événement.'
              }
            },
            required: ['files']
          }
        }
      }
    },
    responses: {
      201: {
        description: 'Event created successfully.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                idDemarche: { type: 'number' },
                idRecherche: { type: 'number' },
                titre: { type: 'string' },
                description: { type: 'string' },
                date: { type: 'string', format: 'date' },
                source: { type: 'string', enum: Object.values(Demarche_Source) },
                status: { type: 'string', enum: Object.values(Recherche_Stage_Status) },
                contacts: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      idContact: { type: 'number' },
                      nomContact: { type: 'string' },
                      prenomContact: { type: 'string' },
                      emailContact: { type: 'string' }
                    }
                  }
                }
              }
            }
          }
        }
      },
      403: {
        description: 'Forbidden.'
      },
      500: {
        description: 'Could not create the event.'
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema
})

const bodySchema = z.object({
  titre: z.string().trim().min(1, 'Le titre est obligatoire'),
  description: z.string().trim().optional(),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La date doit être au format YYYY-MM-DD'
  }),
  source: z.enum(Demarche_Source).optional().default(Demarche_Source.Email),
  status: z.enum(Recherche_Stage_Status).nonoptional(),
  contacts: z.array(z.number()).optional().default([])
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId } = await getValidatedRouterParams(event, routeSchema.parse)
  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])
  const body = await readValidatedBody(event, bodySchema.parse)

  const [newEvent,newEventContacts] = await prisma.$transaction(async (ctx) => { 
    const newEvent = await ctx.demarcheEvenement.create({
      data: {
        idRecherche: dossierId,
        titre: body.titre,
        description: body.description,
        date: new Date(`${body.date}T00:00:00.000Z`),
        source: body.source,
        status: body.status,
        DemarcheRechercheContact: {
          create: body.contacts.map(contactId => ({
            idContact: contactId
          }))
        }
      }
    })

    if (!newEvent) {
      throw createError({
        statusCode: 500,
        message: 'Erreur lors de la création de l\'événement'
      })
    }

    const newEventContacts = await ctx.demarcheRechercheContact.findMany({
      where: {
        idDemarche: newEvent.idDemarche
      },
      select: {
        DemarcheContact: true
      }
    }).then(contacts => contacts.map(c => c.DemarcheContact))

    const lastEventStatus = await ctx.demarcheEvenement.findMany({
      where: {
        idRecherche: dossierId,
      },
      select: {
        status: true
      },
      orderBy: {
        date: 'desc'
      },
      take: 1
    }).then(events => events?.[0]?.status)

    await ctx.rechercheStage.update({
      where: {
        idRecherche: dossierId
      },
      data: {
        status: lastEventStatus,
        dateDerniereModification: new Date().toISOString()
      }
    })
    return [newEvent, newEventContacts]
  })

  return {
    statusCode: 201,
    data: {
      ...newEvent,
      contacts: newEventContacts
    }
  }
})
