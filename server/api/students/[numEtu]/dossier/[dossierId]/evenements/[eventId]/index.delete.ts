import { z } from 'zod/v4'
import { dossierIdSchema, eventIdSchema } from '~~/shared/schemas/dossier'
import { studentIdSchema } from '~~/shared/schemas/student'
import { prisma } from '~~/server/utils/prisma'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'
import { DemarcheEvenement } from '~~/generated/prisma/client'

defineRouteMeta({
  openAPI: {
    tags: ['students'],
    description: 'Supprimer un événement.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        required: true,
        description: 'Numéro de l\'étudiant.',
        schema: {
          type: 'string'
        }
      },
      {
        name: 'dossierId',
        in: 'path',
        required: true,
        description: 'ID du dossier.',
        schema: {
          type: 'number'
        }
      },
      {
        name: 'eventId',
        in: 'path',
        required: true,
        description: 'ID de l\'événement.',
        schema: {
          type: 'number'
        }
      }
    ],
    responses: {
      204: {
        description: 'Event deleted successfully.'
      },
      403: {
        description: 'Forbidden.'
      },
      404: {
        description: 'Event not found.'
      }
    }
  }
})

const routeSchema = z.object({
  numEtu: studentIdSchema,
  dossierId: dossierIdSchema,
  eventId: eventIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, dossierId, eventId } = (await getValidatedRouterParams(event, routeSchema.parse))

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  // TODO transaction & files
  let updatedEvent: DemarcheEvenement | null = null
  await prisma.$transaction(async (prisma) => {
    await prisma.demarcheRechercheContact.deleteMany({
      where: {
        idDemarche: eventId
      }
    })

    updatedEvent = await prisma.demarcheEvenement.delete({
      where: {
        idRecherche: dossierId,
        idDemarche: eventId
      }
    })
  })

  if (!updatedEvent) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'Impossible de trouver l\'événement à mettre à jour'
    }))
  }

  return {
    statusCode: 204
  }
})
