import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const page = Number(query.page ?? 1)
  const skpElem = (page - 1) * 20

  const stages = await prisma.stage.findMany({
    skip: skpElem,
    take: 20, // Take the next 20 elements

    include: {
      TuteurEntreprise: {
        include: {
          Entreprise: true
        }
      },
      Enseignant: true,
      Inscription: {
        include: {
          Etudiant: true
        }
      }
    }

  })

  if (!stages) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
  }

  const total = await prisma.stage.count()

  return { listStage: stages, total }
})
