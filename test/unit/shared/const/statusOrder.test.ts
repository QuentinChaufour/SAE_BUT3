import { describe, expect, it } from 'vitest'
import { Recherche_Stage_Status } from '~~/generated/prisma/enums'
import { StatusOrder, getMostRelevantStatus } from '~~/shared/const/statusOrder'

describe('statusOrder', () => {
  it('exposes the status priority from most to least relevant', () => {
    expect(StatusOrder).toEqual([
      Recherche_Stage_Status.Accepte,
      Recherche_Stage_Status.Entretien,
      Recherche_Stage_Status.AttenteReponse,
      Recherche_Stage_Status.AttenteEnvoi,
      Recherche_Stage_Status.Refuse,
      Recherche_Stage_Status.Abandon
    ])
  })

  it('returns the status with the highest priority', () => {
    expect(getMostRelevantStatus([
      Recherche_Stage_Status.AttenteEnvoi,
      Recherche_Stage_Status.Entretien,
      Recherche_Stage_Status.Refuse
    ])).toBe(Recherche_Stage_Status.Entretien)
  })

  it('handles undefined statuses and empty lists', () => {
    expect(getMostRelevantStatus([])).toBeUndefined()
    expect(getMostRelevantStatus([undefined, Recherche_Stage_Status.AttenteReponse])).toBe(Recherche_Stage_Status.AttenteReponse)
  })

  it('keeps the accepted status above interview status', () => {
    expect(getMostRelevantStatus([
      Recherche_Stage_Status.Entretien,
      Recherche_Stage_Status.Accepte
    ])).toBe(Recherche_Stage_Status.Accepte)
  })
})
