export default defineEventHandler(async () => {
  if (!import.meta.dev) {
    throw createError({ statusCode: 404 });
  }

  const etudiantsNoms = [
    { prenom: 'Emma', nom: 'Leroy' },
    { prenom: 'Gabriel', nom: 'Moreau' },
    { prenom: 'Jade', nom: 'Simon' },
    { prenom: 'Louis', nom: 'Laurent' },
    { prenom: 'Alice', nom: 'Michel' },
    { prenom: 'Hugo', nom: 'Garcia' },
    { prenom: 'Lina', nom: 'David' },
    { prenom: 'Arthur', nom: 'Bertrand' },
    { prenom: 'Chloé', nom: 'Roux' },
    { prenom: 'Nathan', nom: 'Vincent' },
  ]

  const enseignantsNoms = [
    { prenom: 'Sophie', nom: 'Robert' },
    { prenom: 'Thomas', nom: 'Richard' },
    { prenom: 'Isabelle', nom: 'Petit' },
    { prenom: 'Nicolas', nom: 'Durand' },
    { prenom: 'Claire', nom: 'Leroy' },
    { prenom: 'Julien', nom: 'Moreau' },
    { prenom: 'Émilie', nom: 'Simon' },
    { prenom: 'Laurent', nom: 'Laurent' },
    { prenom: 'Marion', nom: 'Michel' },
    { prenom: 'David', nom: 'Garcia' },
  ]

  const stages = [
    {
      entreprise: { nom: 'Atelier Numérique', ville: 'Lyon', adresse: '12 rue de la République', codePostal: '69002' },
      maitre: { prenom: 'Marc', nom: 'Fournier' },
      titre: 'Développement d’une application web',
      description: 'Participation à la conception et au développement d’une application web pour les clients de l’agence.',
    },
    {
      entreprise: { nom: 'Studio Pixel', ville: 'Grenoble', adresse: '8 avenue Alsace-Lorraine', codePostal: '38000' },
      maitre: { prenom: 'Julie', nom: 'Mercier' },
      titre: 'Développement d’interfaces web',
      description: 'Création et amélioration d’interfaces web accessibles et adaptées aux besoins des clients.',
    },
    {
      entreprise: { nom: 'Data Alpes', ville: 'Chambéry', adresse: '21 rue de Boigne', codePostal: '73000' },
      maitre: { prenom: 'Antoine', nom: 'Blanc' },
      titre: 'Développement d’outils de traitement de données',
      description: 'Réalisation d’outils internes pour importer, traiter et visualiser des données.',
    },
    {
      entreprise: { nom: 'Réseaux du Rhône', ville: 'Villeurbanne', adresse: '5 rue des Charmettes', codePostal: '69100' },
      maitre: { prenom: 'Élodie', nom: 'Garnier' },
      titre: 'Automatisation des outils internes',
      description: 'Développement de scripts et d’outils pour automatiser les tâches de l’équipe informatique.',
    },
    {
      entreprise: { nom: 'Lumière Logiciels', ville: 'Lyon', adresse: '34 cours Lafayette', codePostal: '69003' },
      maitre: { prenom: 'Pierre', nom: 'Chevalier' },
      titre: 'Développement d’un outil de gestion',
      description: 'Conception de fonctionnalités pour un outil de gestion utilisé par les équipes de l’entreprise.',
    },
    {
      entreprise: { nom: 'Mont-Blanc Informatique', ville: 'Annecy', adresse: '17 avenue du Rhône', codePostal: '74000' },
      maitre: { prenom: 'Nathalie', nom: 'François' },
      titre: 'Maintenance et évolution d’applications',
      description: 'Correction d’anomalies et ajout de fonctionnalités à des applications métier.',
    },
    {
      entreprise: { nom: 'Studio Connecté', ville: 'Valence', adresse: '6 rue Madier de Montjau', codePostal: '26000' },
      maitre: { prenom: 'Olivier', nom: 'Legrand' },
      titre: 'Création d’un site web',
      description: 'Contribution à la réalisation d’un site web et à son intégration avec les services de l’entreprise.',
    },
    {
      entreprise: { nom: 'Savoie Solutions', ville: 'Aix-les-Bains', adresse: '10 boulevard Wilson', codePostal: '73100' },
      maitre: { prenom: 'Caroline', nom: 'Faure' },
      titre: 'Développement d’une application métier',
      description: 'Développement et tests de fonctionnalités pour une application utilisée par les équipes opérationnelles.',
    },
    {
      entreprise: { nom: 'Forez Applications', ville: 'Saint-Étienne', adresse: '19 place Jean-Jaurès', codePostal: '42000' },
      maitre: { prenom: 'Benoît', nom: 'Rousseau' },
      titre: 'Amélioration d’une plateforme web',
      description: 'Ajout de fonctionnalités et amélioration de l’expérience utilisateur d’une plateforme web.',
    },
    {
      entreprise: { nom: 'Alpina Développement', ville: 'Bourg-en-Bresse', adresse: '3 rue Victor-Basch', codePostal: '01000' },
      maitre: { prenom: 'Sandrine', nom: 'Gauthier' },
      titre: 'Développement d’un portail client',
      description: 'Participation à la conception et à la réalisation d’un portail web destiné aux clients.',
    },
  ]

  const etudiants = Array.from({ length: 10 }, (_, index) => {
    const numero = String(index + 1).padStart(2, '0')

    return {
      numEtu: `test-etu-${numero}`,
      ...etudiantsNoms[index],
      email: `test-etu-${numero}@example.com`,
    }
  })

  const enseignants = Array.from({ length: 10 }, (_, index) => {
    const numero = String(index + 1).padStart(2, '0')

    return {
      numEnseignant: `test-ens-${numero}`,
      ...enseignantsNoms[index],
      email: `test-ens-${numero}@example.com`,
    }
  })

  const result = await prisma.$transaction(async (tx) => {
    const stagesExistants = await tx.stage.findMany({
      where: {
        numEtu: { in: etudiants.map(etudiant => etudiant.numEtu) },
        titre: { in: stages.map(stage => `Test - ${stage.titre}`) },
        annee: '2026',
      },
      select: {
        idStage: true,
        idTuteurEntreprise: true,
      },
    })
    const idsStagesExistants = stagesExistants.map(stage => stage.idStage)
    const idsMaitresExistants = stagesExistants.map(stage => stage.idTuteurEntreprise)

    if (idsStagesExistants.length > 0) {
      await tx.soutenanceStage.deleteMany({
        where: { idStage: { in: idsStagesExistants } },
      })
      await tx.propositionTuteurUniv.deleteMany({
        where: { idStage: { in: idsStagesExistants } },
      })
      await tx.stage.deleteMany({
        where: { idStage: { in: idsStagesExistants } },
      })
    }

    if (idsMaitresExistants.length > 0) {
      const maitresSupprimables = await tx.tuteurEntreprise.findMany({
        where: {
          idTuteurEntreprise: { in: idsMaitresExistants },
          Stage: { none: {} },
        },
        select: { idTuteurEntreprise: true, idEntreprise: true },
      })
      const idsMaitresSupprimables = maitresSupprimables.map(maitre => maitre.idTuteurEntreprise)
      const idsEntreprisesExistantes = maitresSupprimables.map(maitre => maitre.idEntreprise)

      await tx.tuteurEntreprise.deleteMany({
        where: { idTuteurEntreprise: { in: idsMaitresSupprimables } },
      })

      if (idsEntreprisesExistantes.length > 0) {
        await tx.entreprise.deleteMany({
          where: {
            idEntreprise: { in: idsEntreprisesExistantes },
            TuteurEntreprise: { none: {} },
            RechercheStage: { none: {} },
          },
        })
      }
    }

    await tx.$queryRaw`
      SELECT setval(
        pg_get_serial_sequence('"Entreprise"', 'idEntreprise'),
        COALESCE(MAX("idEntreprise"), 1),
        COUNT(*) > 0
      )
      FROM "Entreprise"
    `
    await tx.$queryRaw`
      SELECT setval(
        pg_get_serial_sequence('"TuteurEntreprise"', 'idTuteurEntreprise'),
        COALESCE(MAX("idTuteurEntreprise"), 1),
        COUNT(*) > 0
      )
      FROM "TuteurEntreprise"
    `
    await tx.$queryRaw`
      SELECT setval(
        pg_get_serial_sequence('"Stage"', 'idStage'),
        COALESCE(MAX("idStage"), 1),
        COUNT(*) > 0
      )
      FROM "Stage"
    `

    const [etudiantsCrees, enseignantsCrees] = await Promise.all([
      tx.etudiant.createMany({
        data: etudiants,
        skipDuplicates: true,
      }),
      tx.enseignant.createMany({
        data: enseignants,
        skipDuplicates: true,
      }),
    ])

    let stagesCrees = 0
    let entreprisesCreees = 0
    let maitresCrees = 0

    for (const [index, etudiant] of etudiants.entries()) {
      const stage = stages[index]
      const titre = `Test - ${stage.titre}`

      const entreprise = await tx.entreprise.create({
        data: {
          ...stage.entreprise,
          email: `contact${index + 1}@example.com`,
        },
      })
      entreprisesCreees += 1

      const maitre = await tx.tuteurEntreprise.create({
        data: {
          ...stage.maitre,
          email: `maitre${index + 1}@example.com`,
          telephone: `06000000${String(index + 1).padStart(2, '0')}`,
          idEntreprise: entreprise.idEntreprise,
        },
      })
      maitresCrees += 1

      await tx.stage.create({
        data: {
          numEtu: etudiant.numEtu,
          idTuteurEntreprise: maitre.idTuteurEntreprise,
          numEnseignant: enseignants[index].numEnseignant,
          annee: '2026',
          titre,
          description: stage.description,
          type: 'stage',
          confidentielle: false,
          dateDebut: new Date('2026-04-06'),
          dateFin: new Date('2026-06-26'),
        },
      })
      stagesCrees += 1
    }

    return {
      etudiants: etudiantsCrees.count,
      enseignants: enseignantsCrees.count,
      stages: stagesCrees,
      entreprises: entreprisesCreees,
      maitresDeStage: maitresCrees,
    }
  })

  return result
})
