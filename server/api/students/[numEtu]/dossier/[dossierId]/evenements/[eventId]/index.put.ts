import { z } from 'zod/v4'
import { dossierIdSchema, eventIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { Demarche_Source, Recherche_Stage_Status } from '~~/generated/prisma/enums'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Met a jour un événement.',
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
      },
      {
        name: 'eventId',
        in: 'path',
        required: true,
        description: 'ID de l\'événement.',
        schema: {
          type: 'number'
        }
      },
      {
        name: 'fileId',
        in: 'path',
        required: true,
        description: 'ID du fichier.',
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
              date: { type: 'string', format: 'date-time' },
              source: { type: 'string' },
              status: { type: 'string' },
              contacts: {
                type: 'array',
                items: {
                  type: 'number'
                }
              }
            },
            required: ['titre', 'date', 'source', 'status']
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Event updated successfully.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                statusCode: { type: 'number' },
                data: {
                  type: 'object',
                  properties: {
                    idDemarche: { type: 'number' },
                    titre: { type: 'string' },
                    description: { type: 'string' },
                    date: { type: 'string', format: 'date-time' },
                    source: { type: 'string' },
                    status: { type: 'string' },
                    contacts: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          idContact: { type: 'number' },
                          nomContact: { type: 'string' },
                          prenomContact: { type: 'string' }
                        }
                      }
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
      404: {
        description: 'Event not found.'
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  eventId: eventIdSchema
})

const bodySchema = z.object({
  titre: z.string().trim().min(1, 'Le titre est obligatoire'),
  description: z.string().trim().optional(),
  date: z.string().trim().refine(date => !isNaN(Date.parse(date)), {
    message: 'La date n\'est pas valide'
  }),
  source: z.enum(Demarche_Source),
  status: z.enum(Recherche_Stage_Status),
  contacts: z.array(z.number()).optional().default([])
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId, eventId } = await getValidatedRouterParams(event, routeSchema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const body = await readValidatedBody(event, bodySchema.parse)

  const updatedEvent = await prisma.demarcheEvenement.update({
    where: {
      idRecherche: dossierId,
      idDemarche: eventId
    },
    data: {
      titre: body.titre,
      description: body.description,
      date: new Date(body.date),
      source: body.source,
      status: body.status
    }
  })

  if (!updatedEvent) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'Impossible de trouver l\'événement à mettre à jour'
    }))
  }

  const oldContactsIds = await prisma.demarcheRechercheContact.findMany({
    where: {
      idDemarche: updatedEvent.idDemarche
    },
    select: {
      DemarcheContact: {
        select: {
          idContact: true
        }
      }
    }
  }).then(contacts => contacts.map(c => c.DemarcheContact.idContact))

  // Add new contacts
  await Promise.all(
    body.contacts
      .filter(contactId => !oldContactsIds.includes(contactId))
      .map(contactId =>
        prisma.demarcheRechercheContact.create({
          data: {
            idDemarche: updatedEvent.idDemarche,
            idContact: contactId
          }
        })
      )
  )

  await Promise.all(
    oldContactsIds
      .filter(contactId => !body.contacts.includes(contactId))
      .map(contactId =>
        prisma.demarcheRechercheContact.delete({
          where: {
            idDemarche_idContact: {
              idContact: contactId,
              idDemarche: updatedEvent.idDemarche
            }
          }
        })
      )
  )

  const newEventContacts = await prisma.demarcheRechercheContact.findMany({
    where: {
      idDemarche: updatedEvent.idDemarche
    },
    select: {
      DemarcheContact: true
    }
  }).then(contacts => contacts.map(c => c.DemarcheContact))

  return {
    statusCode: 200,
    data: {
      ...updatedEvent,
      contacts: newEventContacts
    }
  }
})
