import type {
  DemarcheContact,
  DemarcheEvenement,
  DepartementTag,
  Entreprise,
  PieceJointe,
  RechercheStage
} from '~~/generated/prisma/client'
import type { APIResponse } from '~~/shared/types/apiResponse'
import type { EventInfo } from '~~/shared/types/event'
import type { ContactInfo } from '~~/shared/types/contact'

type DossierFull = Pick<
  RechercheStage,
  'idRecherche' | 'titre' | 'description' | 'alternance' | 'status'
> & {
  Entreprise: Pick<
    Entreprise,
    'nom' | 'adresse' | 'codePostal' | 'ville' | 'nomEtab'
  >

  DemarcheEvenement: Array<
    Pick<DemarcheEvenement, 'description' | 'titre' | 'status' | 'source' | 'idDemarche'> & {
      // Date values are serialized as strings by the API.
      date: string

      LienPj: Array<{
        PieceJointe: Pick<PieceJointe, 'nom' | 'idPieceJointe' | 'taille' | 'type'>
      }>

      DemarcheRechercheContact: Array<{
        DemarcheContact: DemarcheContact
      }>
    }
  >

  DepartementTagRecherche: Array<{
    DepartementTag: DepartementTag
  }>
}

interface StoreState {
  dossier: DossierFull | null
  events: EventInfo[]
  contacts: DemarcheContact[]
  dossierTags: Omit<DepartementTag, 'idDepartement'>[]
}

export const useDossierStore = defineStore('dossier', {
  state: (): StoreState => ({
    dossier: null,
    events: [],
    contacts: [],
    dossierTags: []
  }),

  getters: {
    /**
     * Get the ID of the current dossier.
     * @param state the store State
     * @returns The ID of the current dossier, or null if no dossier is selected.
     */
    getDossierId: state => state.dossier?.idRecherche,
  },

  actions: {
    async initState(numEtu: string, idDossier: number) {
      const response = await $fetch<APIResponse<DossierFull>>(
        `/api/students/${numEtu}/dossier/${idDossier}`,
        { method: 'GET' }
      )

      if (response.statusCode !== 200 || !response.data) {
        return
      }
      this.dossier = response.data
      this.events = []
      this.dossierTags = []

      // populate the dossierTags array with the tags from the dossier
      for (const tag of this.dossier?.DepartementTagRecherche ?? []) {
        this.dossierTags.push({
          idTag: tag.DepartementTag.idTag,
          nomTag: tag.DepartementTag.nomTag
        })
      }

      // populate the timeline items with the events from the dossier
      for (const event of this.dossier?.DemarcheEvenement ?? []) {
        this.events.push({
          date: event.date,
          idDemarche: event.idDemarche,
          titre: event.titre || 'Pas de titre',
          description: event.description || '',
          status: event.status,
          source: event.source,
          contacts: event.DemarcheRechercheContact.map(c => c.DemarcheContact),
          files: event.LienPj.map((pj) => {
            return {
              id: pj.PieceJointe.idPieceJointe.toString(),
              name: pj.PieceJointe.nom!,
              size: pj.PieceJointe.taille || undefined,
              type: pj.PieceJointe.type || undefined
            }
          })
        })
      }

      this.contacts = await this.fetchContacts(numEtu)
    },
    refreshDossierStatus(){
      if (!this.dossier || !(this.events.length > 1)) return

      const lastEvent = this.events.reduce((latest, current) => {
        if (!latest) return current

        const latestDate = new Date(latest.date)
        const currentDate = new Date(current.date)
        return currentDate > latestDate ? current : latest
      }, this.events[0])

      if (lastEvent) {
        this.dossier.status = lastEvent.status
      }
    },
    async updateDossier(numEtu: string, state: { description: string, titre: string, alternance: boolean }) {
      if (!this.dossier) throw new Error('No dossier selected')

      try {
        const response = await $fetch<APIResponse<null>>(`/api/students/${numEtu}/dossier/${this.getDossierId}`, {
          method: 'PATCH',
          body: state
        })

        if (response.statusCode !== 200) {
          throw new Error('Failed to update dossier')
        }

        this.dossier.description = state.description
        this.dossier.titre = state.titre
        this.dossier.alternance = state.alternance
      } catch (error) {
        console.error('Error updating dossier:', error)
        throw error
      }
    },
    async deleteTag(numEtu: string, tagToDelete: { idTag: number, nomTag: string }) {
      try {
        const index = this.dossierTags.indexOf(tagToDelete)
        const response = await $fetch<APIResponse<null>>(`/api/students/${numEtu}/dossier/${this.getDossierId}/tags/${tagToDelete.idTag}`, {
          method: 'DELETE'
        })

        if (index !== -1) {
          this.dossierTags.splice(index, 1)
        }

        if (!response.statusCode || response.statusCode !== 200) {
          throw new Error('Failed to add tag')
        }
      } catch (error) {
        console.error('Error deleting tag:', error)
        throw error
      }
    },
    async addTag(numEtu: string, newTag: { idTag: number, nomTag: string }) {
      if (!this.dossierTags.find(tag => tag.idTag === newTag.idTag)) {
        this.dossierTags.push(newTag)
      }

      try {
        const response = await $fetch<APIResponse<null>>(`/api/students/${numEtu}/dossier/${this.getDossierId}/tags`, {
          method: 'POST',
          body: { tag: newTag.idTag }
        })

        if (!response.statusCode || response.statusCode !== 200) {
          throw new Error('Failed to add tag')
        }
      } catch (error) {
        console.error('Error adding tag:', error)
        throw error
      }
    },
    async createEvent(numEtu: string, event: EventInfo) {
      try {
        const response = await $fetch<APIResponse<EventInfo>>(`/api/students/${numEtu}/dossier/${this.getDossierId}/evenements`, {
          method: 'POST',
          body: {
            ...event,
            idDemarche: undefined,
            contacts: event.contacts?.map(contact => contact.idContact)
          }
        })

        if (!response.data || response.statusCode !== 201) {
          throw new Error('Erreur lors de la création de l\'événement')
        }
        this.events.push({
          date: response.data.date,
          idDemarche: response.data.idDemarche,
          titre: response.data.titre || 'Pas de titre',
          description: response.data.description || '',
          status: response.data.status,
          source: response.data.source,
          contacts: response.data.contacts,
          files: response.data.files
        })

        this.contacts = await this.fetchContacts(numEtu)
        this.orderEvents()
        this.refreshDossierStatus()

        return response.data
      } catch (error) {
        console.error('Error creating event:', error)
        throw error
      }
    },
    async updateEvent(numEtu: string, event: EventInfo) {
      const dossierId = this.getDossierId
      try {
        const response = await $fetch<APIResponse<EventInfo>>(`/api/students/${numEtu}/dossier/${dossierId}/evenements/${event.idDemarche}`, {
          method: 'PUT',
          body: {
            ...event,
            contacts: event.contacts?.map(contact => contact.idContact)
          }
        })

        if (!response.data || response.statusCode !== 200) {
          throw new Error('Erreur lors de la mise à jour de l\'événement')
        }

        const existingEvent = this.events.findIndex(e => e.idDemarche === event.idDemarche)

        if (existingEvent === -1 || !this.events[existingEvent]) {
          throw new Error('Événement introuvable dans le store')
        }

        Object.assign(this.events[existingEvent], {
          titre: response.data.titre,
          description: response.data.description,
          status: response.data.status,
          source: response.data.source,
          date: response.data.date,
          contacts: response.data.contacts,
          title: response.data.titre || 'Pas de titre'
        })

        this.contacts = await this.fetchContacts(numEtu)
        this.orderEvents()
        this.refreshDossierStatus()
      } catch (error) {
        console.error('Error updating event:', error)
        throw error
      }
    },
    async deleteEvent(numEtu: string, event: EventInfo) {
      try {
        const response = await $fetch<APIResponse<EventInfo>>(`/api/students/${numEtu}/dossier/${this.getDossierId}/evenements/${event.idDemarche}`, {
          method: 'DELETE'
        })

        if (response.statusCode !== 204) {
          throw new Error(response.message || 'Erreur lors de la suppression de l\'événement')
        }

        this.events = this.events.filter(e => e.idDemarche !== event.idDemarche)
        this.contacts = await this.fetchContacts(numEtu)
        this.refreshDossierStatus()
        
      } catch (error) {
        console.error('Error deleting event:', error)
        throw error
      }
    },
    updateContacts(contact: ContactInfo) {
      const contactIndex = this.contacts.findIndex(c => c.idContact === contact.idContact)
      if (contactIndex === -1 || !this.contacts[contactIndex]) {
        throw new Error(`No contact found for ID ${contact.idContact}`)
      }

      Object.assign(this.contacts[contactIndex], {
        label: `${contact.prenom} ${contact.nom}`,
        idContact: contact.idContact,
        nom: contact.nom || '',
        prenom: contact.prenom || '',
        fonction: contact.fonction || '',
        email: contact.email || '',
        telephone: contact.telephone || ''
      })

      // Update the contact information in all events that reference this contact
      this.events.forEach((event) => {
        if (event.contacts) {
          const eventContactIndex = event.contacts.findIndex(c => c.idContact === contact.idContact)
          if (eventContactIndex !== -1 && event.contacts[eventContactIndex]) {
            Object.assign(event.contacts[eventContactIndex], {
              label: `${contact.nom} ${contact.prenom}`,
              idContact: contact.idContact,
              nom: contact.nom || '',
              prenom: contact.prenom || '',
              fonction: contact.fonction || '',
              email: contact.email || '',
              telephone: contact.telephone || ''
            })
          }
        }
      })
    },
    createContact(contact: DemarcheContact) {
      this.contacts.push(contact)
    },
    deleteContact(idContact: number) {
      this.contacts = this.contacts.filter(c => c.idContact !== idContact)
      this.events.forEach((event) => {
        if (event.contacts) {
          event.contacts = event.contacts.filter(c => c.idContact !== idContact)
        }
      })
    },

    async fetchContacts(numEtu: string) {
      const response = await $fetch<APIResponse<DemarcheContact[]>>(`/api/students/${numEtu}/dossier/${this.getDossierId}/contacts`, {
        method: 'GET'
      })
      return response.data ?? []
    },

    async uploadFiles(files: File[], numEtu: string, eventId: number, dossierId: number) {
      if (files.length === 0) return

      const formData = new FormData()
      files.forEach((file) => {
        formData.append('files', file)
      })

      const response = await $fetch<APIResponse<EventFile[]>>(`/api/students/${numEtu}/dossier/${dossierId}/evenements/${eventId}/files/upload`,
        {
          method: 'POST',
          body: formData
        }
      )

      if (!response.statusCode || response.statusCode !== 200) {
        throw createError({
          statusCode: response.statusCode || 500,
          statusMessage: response.message || 'Erreur lors de l\'upload des fichiers'
        })
      }
      const event = this.events.find(e => e.idDemarche === eventId)
      if (event) {
        event.files = [...(event.files || []), ...(response.data || [])]
      }
    },

    async downloadFile(file: EventFile, numEtu: string, eventId: number, dossierId: number) {
      const response = await $fetch<Blob>(`/api/students/${numEtu}/dossier/${dossierId}/evenements/${eventId}/files/${file.id}/download`, {
        method: 'GET',
        responseType: 'blob'
      })

      if (!response) {
        throw new Error('Erreur lors du téléchargement du fichier')
      }

      return response
    },

    async deleteFile(file: EventFile, numEtu: string, eventId: number, dossierId: number) {
      const response = await $fetch<APIResponse<null>>(`/api/students/${numEtu}/dossier/${dossierId}/evenements/${eventId}/files/${file.id}`, {
        method: 'DELETE'
      })

      if (!response.statusCode || response.statusCode !== 204) {
        throw createError({
          statusCode: response.statusCode || 500,
          statusMessage: response.message || 'Erreur lors de la suppression du fichier'
        })
      }

      const event = this.events.find(e => e.idDemarche === eventId)
      if (event && event.files) {
        event.files = event.files.filter(f => f.id !== file.id)
      }
    },

    /**
        * Sort the events array by date in descending order (most recent first).
        * @param state the store State
        * @returns void
      */
    orderEvents() {
      this.events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }
  }
})
