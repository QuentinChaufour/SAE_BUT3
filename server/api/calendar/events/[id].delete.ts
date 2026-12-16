import { defineEventHandler, getRouterParam } from 'nuxt/server'
import { useEditableStore } from '../../utils/store'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Event ID is required'
    })
  }

  const data = await $fetch<{ del: Boolean }>(`/api/etu/calendar-event`, {
    method: 'DELETE',
    query: {
      idSoutenance: id.slice(11) // l'id de la soutenance
    }
  });

  useEditableStore(event).events.delete(id)

  return { success: true }
})
