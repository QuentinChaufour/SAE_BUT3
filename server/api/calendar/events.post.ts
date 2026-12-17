import { defineEventHandler, readValidatedBody, setResponseStatus, getQuery, readBody } from 'nuxt/server'
import { eventSchema } from '~~/shared/utils/schemas'
import { useEditableStore } from '../utils/store'
import { Soutenance, SoutenanceStage, SoutenanceProf, CalendarEvent} from '../../../shared/types/index'

export default defineEventHandler(async (event): Promise<CalendarEvent> => {

  const rawBody = await readBody(event)
  console.log('Body reçu :', rawBody)

  const body = await readValidatedBody(event, eventSchema) // Valide les données
  // console.log('Date D:', body.start, ' ;  Date F:', body.end)

  const currentIdStage = body.idStage

  console.log("L'id du stage :", currentIdStage)

  const data = await $fetch<{ soutenance: Soutenance, soutenanceStage: SoutenanceStage, soutenanceProf: SoutenanceProf }>(`/api/etu/calendar-event`, {
    method: 'POST',
    query: {
      idSalle: body.salle, // Passer l'id de la salle
      annee: "2026", // temp
      dateFin: body.end,
      dateDebut: body.start,
      idStage: currentIdStage, // a adpater une fois le liens avec la page effectué
      candideUn: body.candideUn,
      candideDeux: body.candideDeux,
    }
  });

  body.id=String(data.soutenance.idSoutenance) // redéfinition de l'id de l'event

  useEditableStore(event).events.set(body.id, body) // Add en mémoire

  setResponseStatus(event, 201) // Verification de validite des donnee  useEditableStore(event).events.set(body.id, body) // Add en mémoire

  return body
})


