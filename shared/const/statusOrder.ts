import { Recherche_Stage_Status } from '~~/generated/prisma/enums'

const StatusOrder = [
  Recherche_Stage_Status.Accepte,
  Recherche_Stage_Status.Entretien,
  Recherche_Stage_Status.AttenteReponse,
  Recherche_Stage_Status.AttenteEnvoi,
  Recherche_Stage_Status.Refuse,
  Recherche_Stage_Status.Abandon
]

/**
 * Détermine le status le plus pertinent parmi une liste de status de recherche.
 *
 * @param statuses une liste de status de recherche
 * @returns le status le plus pertinent parmi la liste, ou undefined si la liste est vide
 */
function getMostRelevantStatus(statuses: (Recherche_Stage_Status | undefined)[]): Recherche_Stage_Status | undefined {
  return statuses.reduce((acc, eventStatus) => {
    if (!acc) return eventStatus
    if (!eventStatus) return acc

    const currentStatusOrder = StatusOrder.indexOf(eventStatus)
    const accStatusOrder = StatusOrder.indexOf(acc)

    return accStatusOrder > currentStatusOrder ? eventStatus : acc
  }, statuses[0] ?? undefined)
}

export { StatusOrder, getMostRelevantStatus }
