import { prisma } from '~~/server/utils/prisma'

const DAY_IN_MINUTES = 24 * 60
const FIRST_SLOT_MINUTE = 8 * 60

function parsePositiveInteger(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return undefined
  }

  const parsedValue = Number(value)
  return Number.isSafeInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : undefined
}

function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : undefined
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const departement = query.departement
  const formation = query.formation
  const currentYear = query.curent_year
  const start = parseDate(query.start)
  const end = parseDate(query.end)
  const dureeCreneau = parsePositiveInteger(query.duree_creneau)
  const dureeSoutenance = parsePositiveInteger(query.duree_soutenance)
  const idSalle = parsePositiveInteger(query.salle)

  if (
    typeof departement !== 'string'
    || typeof formation !== 'string'
    || typeof currentYear !== 'string'
    || !departement.trim()
    || !formation.trim()
    || !currentYear.trim()
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'departement, formation et curent_year sont requis'
    })
  }

  if (!start || !end || start > end) {
    throw createError({
      statusCode: 400,
      statusMessage: 'start et end doivent être des dates valides (YYYY-MM-DD) et start doit précéder end'
    })
  }

  if (!dureeCreneau || !dureeSoutenance || !idSalle) {
    throw createError({
      statusCode: 400,
      statusMessage: 'salle, duree_creneau et duree_soutenance doivent être des entiers positifs'
    })
  }

  if (dureeSoutenance > dureeCreneau) {
    throw createError({
      statusCode: 400,
      statusMessage: 'duree_soutenance ne peut pas dépasser duree_creneau'
    })
  }

  const slotsPerDay = Math.floor(
    (DAY_IN_MINUTES - FIRST_SLOT_MINUTE) / dureeCreneau
  )

  if (slotsPerDay === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'duree_creneau ne permet aucun créneau entre 8h et minuit'
    })
  }

  return prisma.$transaction(async (transaction) => {
    const salle = await transaction.salle.findUnique({
      where: { idSalle }
    })

    if (!salle) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Salle introuvable'
      })
    }

    const stages = await transaction.stage.findMany({
      where: {
        Inscription: {
          is: {
            annee: currentYear,
            Formation: {
              is: {
                nomFormation: formation,
                Departement: {
                  is: {
                    nom: departement
                  }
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
        statusMessage: 'La période sélectionnée ne contient pas assez de créneaux pour tous les stages'
      })
    }

    const soutenances = []

    for (const [index, stage] of stages.entries()) {
      const dayOffset = Math.floor(index / slotsPerDay)
      const slotIndex = index % slotsPerDay
      const startMinute = FIRST_SLOT_MINUTE + slotIndex * dureeCreneau
      const dateDebut = new Date(
        start.getTime()
        + dayOffset * DAY_IN_MINUTES * 60 * 1000
        + startMinute * 60 * 1000
      )
      const dateFin = new Date(
        dateDebut.getTime() + dureeSoutenance * 60 * 1000
      )

      const soutenance = await transaction.soutenance.create({
        data: {
          dateDebut,
          dateFin,
          annee: currentYear,
          idSalle,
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
