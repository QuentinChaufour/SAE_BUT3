import { defineEventHandler, getValidatedQuery } from 'nuxt/server'
import { z } from 'zod'
import { millisecondsInDay } from 'date-fns/constants'
import { localDatetime } from '~~/shared/utils/schemas'
import { prisma } from '~~/server/utils/prisma'
import { CalendarEvent } from '~~/shared/types'

// The widest client fetch is the month view's twelve-week window (the grid
// plus the fallback rows below it), so with a bit of slack anything larger
// is a misuse of the endpoint
const MAX_RANGE = 90 * millisecondsInDay

const querySchema = z.object({
  start: localDatetime,
  end: localDatetime
}).refine(query => new Date(query.end).getTime() - new Date(query.start).getTime() <= MAX_RANGE, 'Range too large')

export default defineEventHandler(async (event): Promise<CalendarEvent[]> => {
  const query = await getValidatedQuery(event, querySchema)
  // Query bounds are floating local datetimes; widen by a day to avoid
  // missing timestamped rows when the database and viewer use different zones.
  const rangeStart = new Date(query.start)
  rangeStart.setDate(rangeStart.getDate() - 1)
  const rangeEnd = new Date(query.end)
  rangeEnd.setDate(rangeEnd.getDate() + 1)

  const soutenances = await prisma.soutenance.findMany({
    where: {
      dateDebut: { not: null, lt: rangeEnd },
      OR: [
        { dateFin: null },
        { dateFin: { gte: rangeStart } }
      ]
    },
    include: {
      Salle: true,
      SoutenanceStage: {
        include: {
          Stage: {
            include: {
              Etudiant: true
            }
          }
        }
      },
      EnseignantSoutenance: {
        include: {
          Enseignant: true
        }
      }
    }
  })

  return soutenances.flatMap((soutenance) => {
    if (!soutenance.dateDebut) {
      return []
    }

    const stages = soutenance.SoutenanceStage.map(item => item.Stage)
    const students = stages.map(stage => stage.Etudiant)
    const teachers = soutenance.EnseignantSoutenance.map(item => item.Enseignant)
    const title = students
      .map(student => [student.prenom, student.nom].filter(Boolean).join(' '))
      .filter(Boolean)
      .join(', ') || `Soutenance ${soutenance.idSoutenance}`

    return [{
      id: `soutenance-${soutenance.idSoutenance}`,
      calendarId: 'work',
      title,
      start: soutenance.dateDebut.toISOString(),
      end: soutenance.dateFin?.toISOString()
        ?? new Date(soutenance.dateDebut.getTime() + 60 * 60 * 1000).toISOString(),
      salle: soutenance.Salle.nomSalle,
      etu: students.map(student => student.numEtu).join(', '),
      tuteur: stages.map(stage => stage.numEnseignant).filter(Boolean).join(', '),
      candideUn: teachers[0]?.numEnseignant,
      candideDeux: teachers[1]?.numEnseignant,
      idSalle: soutenance.Salle.idSalle,
    }]
  })
})
