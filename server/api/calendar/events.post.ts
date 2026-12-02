import { defineEventHandler, readValidatedBody, setResponseStatus } from 'nuxt/server'
import { eventSchema } from '~~/shared/utils/schemas'
import { useEditableStore } from '../utils/store'
import { Soutenance, SoutenanceStage, SoutenanceProf} from '../../../shared/types/index'

export default defineEventHandler(async (event): Promise<CalendarEvent> => {

  const rawBody = await readBody(event)
  console.log('Body reçu :', rawBody)

  const body = await readValidatedBody(event, eventSchema) // Valide les données

  // const data = await $fetch<{ soutenance: Soutenance, soutenanceStage: SoutenanceStage, soutenanceProf: SoutenanceProf }>(`../etu/calendar-event`, {
  //   query: {
  //     q_idSalle: "0",
  //     q_annee: 0,
  //     q_dateFin: 0,
  //     q_dateDebut: 0,
  //     q_idStage: "0",
  //     q_numEnseignant: 0,
  //   }
  // });

  // useEditableStore(event).events.set(body.id, body) // Add en mémoire

  // setResponseStatus(event, 201) // Verification de validite des donnee  useEditableStore(event).events.set(body.id, body) // Add en mémoire

  return body
})


