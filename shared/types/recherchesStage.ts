import type { Entreprise, RechercheStage, DepartementTag } from '~~/generated/prisma/client'

export type RechercheStageWithEntreprise
  = Pick<RechercheStage, 'idRecherche' | 'titre' | 'dateDerniereModification' | 'alternance' | 'status'> & {
    Entreprise: Pick<Entreprise, 'nom' | 'ville' | 'nomEtab' | 'codePostal' | 'pays'>
  } & { DepartementTagRecherche: { DepartementTag: Pick<DepartementTag, 'nomTag'> }[] }
