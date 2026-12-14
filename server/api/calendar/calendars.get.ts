import { defineEventHandler } from 'nuxt/server'
import { useStore } from '../utils/store'
import { Calendar } from '~~/shared/types'

export default defineEventHandler((event): Calendar[] => {
  return useStore(event).calendars
})
