import { defineEventHandler, getRouterParam, readValidatedBody } from 'nuxt/server'
import { eventSchema } from '~~/shared/utils/schemas'
import { useEditableStore } from '../../utils/store'
import { CalendarEvent, Soutenance, SoutenanceProf, SoutenanceStage } from '~~/shared/types'

export default defineEventHandler(async (event): Promise<CalendarEvent> => {
  const id = getRouterParam(event, 'id')
  // console.log("Id :", id)

  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Event ID is required'
    })
  }

  // const rawBody = await readBody(event)
  // console.log('Body reçu :', rawBody)

  const body = await readValidatedBody(event, eventSchema)

  if (body.id !== id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Event ID does not match request path'
    })
  }

  const data = await $fetch<{ soutenance: Soutenance, soutenanceProf: SoutenanceProf }>(`/api/etu/calendar-event`, {
    method: 'PATCH',
    query: {
      idSalle: body.idSalle, // Passer l'id de la salle
      annee: "2026", // temp
      dateFin: body.end,
      dateDebut: body.start,
      idStage: 1, // a adpater une fois le liens avec la page effectué
      candideUn: body.candideUn,
      candideDeux: body.candideDeux,
      idSoutenance: id.slice(11) // l'id de la soutenance
    }
  });

  useEditableStore(event).events.set(id, body)

  return body
})
