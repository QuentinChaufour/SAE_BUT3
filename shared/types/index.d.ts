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
  etu?: string // Optionel au remplissage
  tuteur?: string // Optionel au remplissage
  candideUn?: string // Optionel en bdd
  candideDeux?: string // Optionel en bdd

  // Ids
  idSalle?: number
  idStage?: number
}

export interface Soutenance {
  idSoutenance: number
}

export interface SoutenanceStage {

}

export interface SoutenanceProf {

}


//---------- DB Model ----------//

export interface Stage {
  TuteurEntreprise: {
      Entreprise: {
      idEntreprise: number,
      siret: string | null,
      telephone: string | null,
      email: string | null,
      ville: string | null,
      codePostal: string | null,
      adresse: string | null,
      nom: string,
    }
    idEntreprise: number,
    idTuteurEntreprise: number,
    email: string | null,
    telephone: string | null,
    prenom: string | null,
    nom: string | null,
  }
  Enseignant: {
    email: string | null,
    prenom: string | null,
    nom: string | null,
    numEnseignant: string,
  }
  Etudiant: {
    numEtu: string,
    nom: string | null,
    prenom: string | null,
    email: string | null,
  }
  idStage: number;
  annee: string;
  confidentielle: boolean;
  dateDebut: string | null,
  dateFin: string | null,
  description: string | null,
  idTuteurEntreprise: number;
  numEnseignant: string | null,
  numEtu: string;
  titre: string | null,
  type: string | null,
}
