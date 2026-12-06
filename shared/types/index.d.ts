import type UserRole from './role'
import type { Prisma } from '../../generated/prisma/client'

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

// ---------- Interfaces ----------//

export type Stage = Prisma.StageGetPayload<{
  include: {
    TuteurEntreprise: {
      include: {
        Entreprise: true
      }
    }
    Enseignant: true
    Inscription: {
      include: {
        Etudiant: true
      }
    }
  }
}>

export type EtudiantStage = Omit<Stage, 'Inscription' | 'type'> & {
  annee: string
  numEtu: string
  type: 'Alternance' | 'Stage'
  Etudiant: Omit<Stage['Inscription']['Etudiant'], 'nom' | 'prenom'> & {
    nom: string | null
    prenom: string | null
  }
}
