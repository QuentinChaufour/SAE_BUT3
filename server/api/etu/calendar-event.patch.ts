export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_idSalle = Number(query.idSalle ?? 1);
  const q_annee = String(query.annee ?? "");
  const q_dateFin = String(query.dateFin ?? "");
  const q_dateDebut = String(query.dateDebut ?? "");
  const q_idStage = Number(query.idStage ?? 1);
  const q_numEnseignant = String(query.numEnseignant ?? "")
  const q_numEnseignantOld = String(query.numEnseignantOld ?? "")
  const q_idSoutenance = Number(query.idSoutenance ?? 0)

  const updateSoutenance = await prisma.soutenance.update({
    where: { idSoutenance: q_idSoutenance },
    data: {
      idSalle: q_idSalle,
      annee: q_annee,
      dateFin: new Date(q_dateFin),
      dateDebut: new Date(q_dateDebut),
    },
  });

  if (!updateSoutenance) {
    throw createError({
      statusCode: 404,
      statusMessage: 'updateSoutenance non modifié'
    })
  }

  const profSoutenance = await prisma.enseignantSoutenance.findMany({
    where: {
      idSoutenance: q_idSoutenance,
    }
  })

  console.log(JSON.stringify(profSoutenance, null, 2))

  let updateSoutenanceProf = null
  if(!(profSoutenance.length === 0)) {
    updateSoutenanceProf = await prisma.enseignantSoutenance.update({
      where: {
        idSoutenance_numEnseignant: {
          idSoutenance: q_idSoutenance,
          numEnseignant: q_numEnseignantOld,
        }

      },
      data: {
        numEnseignant: q_numEnseignant,
        idSoutenance: updateSoutenance.idSoutenance,
      },
    });

    if (!updateSoutenanceProf) {
      throw createError({
        statusCode: 404,
        statusMessage: 'updateSoutenanceProf non modifié'
      })
    }
  }

  return { soutenance: updateSoutenance, soutenanceProf: updateSoutenanceProf };
});
