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


// ---------- Interfaces ----------//

export interface Stage {
  TuteurEntreprise: {
    Entreprise: {
      idEntreprise: number
      siret: string | null
      telephone: string | null
      email: string | null
      ville: string | null
      codePostal: string | null
      adresse: string | null
      nom: string
    }
    idEntreprise: number
    idTuteurEntreprise: number
    email: string | null
    telephone: string | null
    prenom: string | null
    nom: string | null
  }
  Enseignant: {
    email: string | null
    prenom: string | null
    nom: string | null
    numEnseignant: string
  }
  Etudiant: {
    numEtu: string
    nom: string | null
    prenom: string | null
    email: string | null
  }
  idStage: number
  annee: string
  confidentielle: boolean
  dateDebut: string | null
  dateFin: string | null
  description: string | null
  idTuteurEntreprise: number
  numEnseignant: string | null
  numEtu: string
  titre: string | null
  type: string | null
}
