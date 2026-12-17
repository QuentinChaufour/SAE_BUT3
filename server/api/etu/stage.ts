import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_etu = String(query.etudiant ?? "");
  const q_idStage = Number(query.idStage ?? 0);

  let stage = null
  if(q_etu != ""){
    const latestYear = await prisma.anneeUniversitaire.findFirst({
      orderBy: {
        annee: 'desc',
      },
    })

    if (!latestYear) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Year not found'
      })
    }

    stage = await prisma.stage.findMany({
      where : {
        numEtu: q_etu,
        annee: latestYear.annee,
      },

      include: {
        TuteurEntreprise: {
          include: {
            Entreprise: true,
          }
        },
        Enseignant: true,
        AnneeUniversitaire: true,
        Etudiant: true
      }
    })
  }
  else if(q_idStage != 0){
    stage = await prisma.stage.findMany({
      where : {
        idStage: q_idStage
      },

      include: {
        TuteurEntreprise: {
          include: {
            Entreprise: true,
          }
        },
        Enseignant: true,
        AnneeUniversitaire: true,
        Etudiant: true
      }
    })
  }

  if (!stage || stage == null) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Stage not found'
    })
  }

  return { leStage: stage }
})
