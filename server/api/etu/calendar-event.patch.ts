export default defineEventHandler(async (event) => {

  const query = getQuery(event); // Ajouter le nombre de candide
  const q_idSalle = Number(query.idSalle ?? 1);
  const q_annee = String(query.annee ?? "");
  const q_dateFin = String(query.dateFin ?? "");
  const q_dateDebut = String(query.dateDebut ?? "");
  const q_idStage = Number(query.idStage ?? 1);
  const q_candideUn = String(query.candideUn ?? "")
  const q_candideDeux = String(query.candideDeux ?? "")
  const q_idSoutenance = Number(query.idSoutenance ?? 0) // N'est pas constant

  const updateSoutenance = await prisma.soutenance.update({
    where: { idSoutenance: q_idSoutenance }, // Non modifiable
    data: {
      idSalle: q_idSalle, // ok
      annee: q_annee, // ok
      dateFin: new Date(q_dateFin), // ok
      dateDebut: new Date(q_dateDebut), // ok
    },
  });

  if (!updateSoutenance) {
    throw createError({
      statusCode: 404,
      statusMessage: 'updateSoutenance non modifié'
    })
  }

  // Get tout les candides de la soutenance
  const profSoutenance = await prisma.enseignantSoutenance.findMany({
    where: {
      idSoutenance: q_idSoutenance,
    }
  })
  console.log(profSoutenance.map(prof => prof.numEnseignant))


  let updateSoutenanceProf = null
  updateSoutenanceProf = await prisma.enseignantSoutenance.deleteMany({
    where: {
      idSoutenance: q_idSoutenance,
    },
  })

  if (q_candideUn && q_candideDeux) {
    updateSoutenanceProf = await prisma.enseignantSoutenance.createMany({
      data: [
        {
          numEnseignant: q_candideUn,
          idSoutenance: updateSoutenance.idSoutenance,
        },
        {
          numEnseignant: q_candideDeux,
          idSoutenance: updateSoutenance.idSoutenance,
        },
      ]
    });
  }
  else if(q_candideUn) {
    updateSoutenanceProf = await prisma.enseignantSoutenance.create({
      data:{
        numEnseignant: q_candideUn,
        idSoutenance: updateSoutenance.idSoutenance,
      },
    });
  }
  else if(q_candideDeux) {
    updateSoutenanceProf = await prisma.enseignantSoutenance.create({
      data:{
        numEnseignant: q_candideDeux,
        idSoutenance: updateSoutenance.idSoutenance,
      },
    });
  }

  return { soutenance: updateSoutenance, soutenanceProf: updateSoutenanceProf };
});
