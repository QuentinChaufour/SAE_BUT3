export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_idSalle = Number(query.idSalle ?? 1);
  const q_annee = String(query.annee ?? "");
  const q_dateFin = String(query.dateFin ?? "");
  const q_dateDebut = String(query.dateDebut ?? "");
  const q_idStage = Number(query.idStage ?? 1);
  const q_candideUn = String(query.candideUn ?? "")
  const q_candideDeux = String(query.candideDeux ?? "")

  const newSoutenance = await prisma.soutenance.create({
    data: {
      idSalle: q_idSalle,
      annee: q_annee,
      dateFin: new Date(q_dateFin),
      dateDebut: new Date(q_dateDebut),
    },
  });

  if (!newSoutenance) {
    throw createError({
      statusCode: 404,
      statusMessage: 'newSoutenance non créé'
    })
  }

  const newSoutenanceStage = await prisma.soutenanceStage.create({
    data: {
      idStage: q_idStage,
      idSoutenance: newSoutenance.idSoutenance,
    },
  });

  if (!newSoutenanceStage) {
    throw createError({
      statusCode: 404,
      statusMessage: 'newSoutenanceStage non créé'
    })
  }

  let newSoutenanceProf = null
  if (q_candideUn && q_candideDeux) {
    newSoutenanceProf = await prisma.enseignantSoutenance.createMany({
      data: [
        {
          numEnseignant: q_candideUn,
          idSoutenance: newSoutenance.idSoutenance,
        },
        {
          numEnseignant: q_candideDeux,
          idSoutenance: newSoutenance.idSoutenance,
        },
      ]
    });
  }
  else if(q_candideUn) {
    newSoutenanceProf = await prisma.enseignantSoutenance.create({
      data:{
        numEnseignant: q_candideUn,
        idSoutenance: newSoutenance.idSoutenance,
      },
    });
  }
  else if(q_candideDeux) {
    newSoutenanceProf = await prisma.enseignantSoutenance.create({
      data:{
        numEnseignant: q_candideDeux,
        idSoutenance: newSoutenance.idSoutenance,
      },
    });
  }

  // if (!newSoutenanceProf) {
  //   throw createError({
  //     statusCode: 404,
  //     statusMessage: 'newSoutenanceProf non créé'
  //   })
  // }

  return { soutenance: newSoutenance, soutenanceStage: newSoutenanceStage, soutenanceProf: newSoutenanceProf };
});
