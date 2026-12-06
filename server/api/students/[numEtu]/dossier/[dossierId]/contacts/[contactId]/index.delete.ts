import { z } from 'zod/v4'
import { contactIdSchema } from '~~/shared/schemas/contact'
import { prisma } from '~~/server/utils/prisma'
import { studentIdSchema } from '~~/shared/schemas/student'
import { checkAuthWithOnlySelfStudentData } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

defineRouteMeta({
  openAPI: {
    tags: ['student'],
    description: 'Supprime un contact pour un dossier de recherche spécifique d\'un étudiant et tout ses liens avec des démarches de recherche.',
    parameters: [
      {
        name: 'numEtu',
        in: 'path',
        description: 'Le numéro d\'étudiant.',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'dossierId',
        in: 'path',
        description: 'Filtrer un dossier de recherche spécifique de l\'étudiant.',
        required: true,
        schema: { type: 'number' }
      },
      {
        name: 'contactId',
        in: 'path',
        description: 'L\'identifiant du contact à mettre à jour.',
        required: true,
        schema: { type: 'number' }
      }
    ],
    responses: {
      204: { description: 'Contact supprimé.' },
      403: { description: 'Forbidden' },
      404: { description: 'Contact not found' }
    }
  }
})

const schema = z.object({
  numEtu: studentIdSchema,
  contactId: contactIdSchema
})

export default defineEventHandler(async (event) => {
  const { numEtu, contactId } = await getValidatedRouterParams(event, schema.parse)

  await checkAuthWithOnlySelfStudentData(event, numEtu, [UserRole.Student])

  const deletedContact = await prisma.$transaction(async (tx) => {
    await tx.demarcheRechercheContact.deleteMany({
      where: {
        idContact: contactId
      }
    })
    return await tx.demarcheContact.delete({
      where: {
        idContact: contactId
      }
    })
  })

  if (!deletedContact) {
    return sendError(event, createError({
      statusCode: 404,
      message: 'Contact not found'
    }))
  }
  return {
    statusCode: 204
  }
})
