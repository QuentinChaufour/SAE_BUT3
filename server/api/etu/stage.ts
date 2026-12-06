import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const etu = String(query.elem)
  // const currentYear = String(query.year);

  const latestYear = await prisma.anneeUniversitaire.findFirst({
    orderBy: {
      annee: 'desc'
    }
  })

  if (!latestYear) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Year not found'
    })
  }

  const stages = await prisma.stage.findMany({
    where: {
      Inscription: {
        is: {
          numEtu: etu,
          annee: latestYear.annee
        }
      }
    },

    include: {
      TuteurEntreprise: {
        include: {
          Entreprise: true
        }
      },
      Enseignant: true,
      Inscription: {
        include: {
          AnneeUniversitaire: true,
          Etudiant: true
        }
      }
    }
  })

  if (stages.length === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
  }

  return {
    leStage: stages.map(({ Inscription, ...stage }) => ({
      ...stage,
      annee: Inscription.annee,
      numEtu: Inscription.numEtu,
      type: stage.type ? 'Alternance' : 'Stage',
      AnneeUniversitaire: Inscription.AnneeUniversitaire,
      Etudiant: Inscription.Etudiant
    }))
  }
})
