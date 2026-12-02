import { email } from "zod/v4";

export default defineEventHandler(async (event) => {

  const query = getQuery(event);
  const q_idSalle = Number(query.idSalle ?? 1);
  const q_annee = String(query.annee ?? "");
  const q_dateFin = String(query.dateFin ?? "");
  const q_dateDebut = String(query.dateDebut ?? "");
  const q_idStage = Number(query.dateDebut ?? 1);
  const q_numEnseignant = String(query.numEnseignant ?? "")

  const newSoutenance = await prisma.soutenance.create({
    data: {
      idSalle: q_idSalle,
      annee: q_annee,
      dateFin: q_dateFin,
      dateDebut: q_dateDebut,
    },
  });

  const newSoutenanceStage = await prisma.soutenanceStage.create({
    data: {
      idStage: q_idStage,
      idSoutenance: newSoutenance.idSoutenance,
    },
  });

  const newSoutenanceProf = await prisma.enseignantSoutenance.create({
    data: {
      numEnseignant: q_numEnseignant,
      idSoutenance: newSoutenance.idSoutenance,
    },
  });
  
  return { soutenance: newSoutenance, soutenanceStage: newSoutenanceStage, soutenanceProf: newSoutenanceProf };
});
