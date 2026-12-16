import type UserRole from './role'

declare module '#app' {

  /**
   * Interface enrichissant l'utilisateur de auth-utils
   *
   * Un utilisateur est identifié possède un numéro identifiant,
   * un role définissant ses actions au sein de
   * l'application, ainsi que son nom/prénom
   */
  interface PageMeta {
    role?: UserRole | UserRole[]
  }
}

export {}


//---------- Calendar ----------//

export type CalendarView = 'day' | 'week' | 'month' | 'year'

export interface DateRange {
  start: Date
  end: Date
}

export interface Calendar {
  id: string
  name: string
  color: 'info' | 'success' | 'warning' | 'error' | 'primary' | 'secondary'
}

// export interface CalendarEvent {
//   id: string
//   calendarId: string
//   title: string
//   description?: string
//   start: string
//   end: string
//   allDay?: boolean
// }

export interface CalendarEvent {
  // Ids
  id: string
  calendarId: string

  // Event data
  title: string
  description?: string
  allDay?: boolean
  start: string
  end: string

  // Details data
  salle: string
  etu: string
  tuteur: string
  candideUn?: string
  candideDeux?: string

  // Ids
  idSalle?: number
}

export interface Soutenance {
  idSoutenance: number
}

export interface SoutenanceStage {

}

export interface SoutenanceProf {

}
