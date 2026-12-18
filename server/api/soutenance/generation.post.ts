import z from 'zod'
import { prisma } from '~~/server/utils/prisma'
import { departementIdSchema } from '~~/shared/schemas/departement'
import { yearSchema } from '~~/shared/schemas/year'
import UserRole from '~~/shared/types/role'
import { checkAuthWithDepartmentsCheck } from '~~/server/utils/middleware'

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  })
  .transform(value => new Date(`${value}T00:00:00.000Z`))

const paramsSchema = z.object({
  departementId: departementIdSchema,
  formationId: z.number().int().positive(),
  currentYear: yearSchema,
  start: dateSchema,
  end: dateSchema,
  durationSlot: z.number().int().positive(),
  presentationDuration: z.number().int().positive(),
  roomId: z.number().int().positive()
})

const DAY_IN_MINUTES = 24 * 60
const FIRST_SLOT_MINUTE = 8 * 60

defineRouteMeta({
  openAPI: {
    tags: ['soutenances'],
    description: 'Générer des créneaux de soutenance pour les stages sans soutenance planifiée d’une formation.',
    parameters: [
      {
        name: 'departementId',
        in: 'query',
        description: 'L\'identifiant du département.',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      },
      {
        name: 'formationId',
        in: 'query',
        description: 'L\'identifiant de la formation.',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      },
      {
        name: 'currentYear',
        in: 'query',
        description: 'Année universitaire (nom de paramètre utilisé par cette route).',
        required: true,
        schema: { type: 'string', example: '2026-2027' }
      },
      {
        name: 'start',
        in: 'query',
        description: 'Premier jour de la période, au format YYYY-MM-DD.',
        required: true,
        schema: { type: 'string', format: 'date' }
      },
      {
        name: 'end',
        in: 'query',
        description: 'Dernier jour de la période, inclus, au format YYYY-MM-DD.',
        required: true,
        schema: { type: 'string', format: 'date' }
      },
      {
        name: 'durationSlot',
        in: 'query',
        description: 'Durée du créneau en minutes (entier strictement positif).',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      },
      {
        name: 'presentationDuration',
        in: 'query',
        description: 'Durée d’une soutenance en minutes, inférieure ou égale à la durée du créneau.',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      },
      {
        name: 'roomId',
        in: 'query',
        description: 'Identifiant de la salle.',
        required: true,
        schema: { type: 'integer', minimum: 1 }
      }
    ],
    responses: {
      200: {
        description: 'Nombre de soutenances créées et soutenances générées.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                created: { type: 'integer' },
                soutenances: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      idSoutenance: { type: 'integer' },
                      dateDebut: { type: 'string', format: 'date-time', nullable: true },
                      dateFin: { type: 'string', format: 'date-time', nullable: true },
                      annee: { type: 'string' },
                      idSalle: { type: 'integer' },
                      Salle: { type: 'object' },
                      SoutenanceStage: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            idSoutenance: { type: 'integer' },
                            idStage: { type: 'integer' },
                            Stage: {
                              type: 'object',
                              description: 'Stage avec les informations de l’étudiant rattaché.'
                            }
                          }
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
      400: { description: 'Invalid parameters or not enough slots in the selected period.' },
      403: { description: 'Forbidden' },
      404: { description: 'Room not found.' }
    }
  }
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedRouterParams(event, paramsSchema.parse)
  await checkAuthWithDepartmentsCheck(event, query.departementId, [UserRole.Secretary])

  const currentYear = query.currentYear
  const start = new Date(query.start)
  const end = new Date(query.end)

  const durationSlot = query.durationSlot
  const presentationDuration = query.presentationDuration

  if (!start || !end || start > end) {
    throw createError({
      statusCode: 400,
      statusMessage: 'start must be before or equal to end'
    })
  }

  if (presentationDuration > durationSlot) {
    throw createError({
      statusCode: 400,
      statusMessage: 'presentationDuration must be less than or equal to durationSlot'
    })
  }

  const slotsPerDay = Math.floor(
    (DAY_IN_MINUTES - FIRST_SLOT_MINUTE) / durationSlot
  )

  if (slotsPerDay === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'duration slot is too long for the day'
    })
  }

  return prisma.$transaction(async (transaction) => {
    const room = await transaction.salle.findUnique({
      where: { idSalle: query.roomId }
    })

    if (!room) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Room not found'
      })
    }

    const stages = await transaction.stage.findMany({
      where: {
        Inscription: {
          is: {
            annee: currentYear,
            Formation: {
              is: {
                idFormation: query.formationId,
                Departement: {
                  idDepartement: query.departementId
                }
              }
            }
          }
        },
        SoutenanceStage: {
          none: {}
        }
      },
      select: {
        idStage: true
      },
      orderBy: {
        idStage: 'asc'
      }
    })

    const dayCount = Math.floor(
      (end.getTime() - start.getTime()) / (DAY_IN_MINUTES * 60 * 1000)
    ) + 1

    if (stages.length > dayCount * slotsPerDay) {
      throw createError({
        statusCode: 400,
        statusMessage: 'The selected period does not contain enough slots for all the stages'
      })
    }

    const soutenances = []

    for (const [index, stage] of stages.entries()) {
      const dayOffset = Math.floor(index / slotsPerDay)
      const slotIndex = index % slotsPerDay
      const startMinute = FIRST_SLOT_MINUTE + slotIndex * durationSlot
      const dateDebut = new Date(
        start.getTime()
        + dayOffset * DAY_IN_MINUTES * 60 * 1000
        + startMinute * 60 * 1000
      )
      const dateFin = new Date(
        dateDebut.getTime() + presentationDuration * 60 * 1000
      )

      const soutenance = await transaction.soutenance.create({
        data: {
          dateDebut,
          dateFin,
          annee: currentYear,
          idSalle: query.roomId,
          SoutenanceStage: {
            create: {
              idStage: stage.idStage
            }
          }
        },
        include: {
          SoutenanceStage: {
            include: {
              Stage: {
                include: {
                  Inscription: {
                    include: {
                      Etudiant: true
                    }
                  }
                }
              }
            }
          },
          Salle: true
        }
      })

      soutenances.push({
        ...soutenance,
        SoutenanceStage: soutenance.SoutenanceStage.map(({ Stage, ...link }) => ({
          ...link,
          Stage: {
            ...Stage,
            Etudiant: Stage.Inscription.Etudiant
          }
        }))
      })
    }

    return {
      created: soutenances.length,
      soutenances
    }
  }, {
    isolationLevel: 'Serializable'
  })
})
