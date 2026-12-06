import { prisma } from '~~/server/utils/prisma'
import { checkAuth } from '~~/server/utils/middleware'
import UserRole from '~~/shared/types/role'

export default defineEventHandler(async (event) => {
  await checkAuth(event, [UserRole.Secretary, UserRole.Teacher])

  // TODO add filters
  const students = await prisma.etudiant.findMany({
    select: {
      numEtu: true,
      nom: true,
      prenom: true,
      email: true,
      Inscription: {
        select: {
          idInscription: true
        }
      }
    }
  })

  return {
    statusCode: 200,
    data: students
  }
})
