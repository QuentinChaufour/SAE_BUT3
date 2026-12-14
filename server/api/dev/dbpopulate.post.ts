import { prisma } from '~~/server/utils/prisma'

import {
  type Enseignant,
  type Etudiant,
  type Formation,
  type Inscription,
  type Personnel,
  type Entreprise,
  type TuteurEntreprise,
  type RechercheStage,
  type DepartementTag,
  type Stage,
  type DemarcheContact,
  Personnel_Role,
  Recherche_Stage_Status,
  Demarche_Source
} from '~~/generated/prisma/client'

const ANNEE = '2026-2027'
const ANNEES = ['2024-2025', '2025-2026', ANNEE] as const
const ETUDIANTS_BUT_INFO = [
  { numEtu: 'o20000001', nom: 'NomETU', prenom: 'BUT1 2024-2025 01', formation: 'BUT1', annee: '2024-2025' },
  { numEtu: 'o20000002', nom: 'NomETU', prenom: 'BUT1 2024-2025 02', formation: 'BUT1', annee: '2024-2025' },
  { numEtu: 'o20000003', nom: 'NomETU', prenom: 'BUT2 2024-2025 01', formation: 'BUT2', annee: '2024-2025' },

  { numEtu: 'o20000004', nom: 'NomETU', prenom: 'BUT1 2025-2026 01', formation: 'BUT1', annee: '2025-2026' },
  { numEtu: 'o20000005', nom: 'NomETU', prenom: 'BUT1 2025-2026 02', formation: 'BUT1', annee: '2025-2026' },
  { numEtu: 'o20000006', nom: 'NomETU', prenom: 'BUT1 2025-2026 03', formation: 'BUT1', annee: '2025-2026' },
  { numEtu: 'o20000007', nom: 'NomETU', prenom: 'BUT2 2025-2026 01', formation: 'BUT2', annee: '2025-2026' },
  { numEtu: 'o20000008', nom: 'NomETU', prenom: 'BUT2 2025-2026 02', formation: 'BUT2', annee: '2025-2026' },

  { numEtu: 'o20000009', nom: 'NomETU', prenom: 'BUT1 2026-2027 01', formation: 'BUT1', annee: '2026-2027' },
  { numEtu: 'o20000010', nom: 'NomETU', prenom: 'BUT1 2026-2027 02', formation: 'BUT1', annee: '2026-2027' },
  { numEtu: 'o20000011', nom: 'NomETU', prenom: 'BUT1 2026-2027 03', formation: 'BUT1', annee: '2026-2027' },
  { numEtu: 'o20000012', nom: 'NomETU', prenom: 'BUT1 2026-2027 04', formation: 'BUT1', annee: '2026-2027' },
  { numEtu: 'o20000013', nom: 'NomETU', prenom: 'BUT2 2026-2027 01', formation: 'BUT2', annee: '2026-2027' },
  { numEtu: 'o20000014', nom: 'NomETU', prenom: 'BUT2 2026-2027 02', formation: 'BUT2', annee: '2026-2027' },
  { numEtu: 'o20000015', nom: 'NomETU', prenom: 'BUT2 2026-2027 03', formation: 'BUT2', annee: '2026-2027' }
] as const
const DATE_DEBUT = new Date('2026-09-01T00:00:00.000Z')

defineRouteMeta({
  openAPI: {
    tags: ['dev'],
    description: 'Peupler la base de données avec des données de développement.',
    responses: {
      204: { description: 'OK' },
      403: { description: 'Forbidden' }
    }
  }
})

export default defineEventHandler(async (event) => {
  if (process.env.NODE_ENV !== 'development') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }

  await Promise.all(ANNEES.map(annee => createYear(annee)))
  const departements = await createDepartements()
  const departement = departements[0]!
  const departementReseaux = departements[1]!
  const departementGestion = departements[2]!
  const formations = await createFormations(departement.idDepartement)
  const formationReseaux = await createFormation(
    departementReseaux.idDepartement,
    'BUT Réseaux et Télécommunications 3 - Initiaux',
    false
  )
  const formationGestion = await createFormation(
    departementGestion.idDepartement,
    'BUT Gestion des Entreprises et des Administrations 3 - Initiaux',
    false
  )
  const enseignants = await createEnseignants()
  const etudiants = await createEtudiants()
  const personnels = await createPersonnels()

  await createAuth(enseignants, etudiants, personnels)
  await createAppartenances([
    { numPersonnel: 'p9002', idDepartement: departement.idDepartement },
    { numPersonnel: 'p9007', idDepartement: departement.idDepartement },
    { numPersonnel: 'p9005', idDepartement: departementReseaux.idDepartement },
    { numPersonnel: 'p9008', idDepartement: departementReseaux.idDepartement },
    { numPersonnel: 'p9006', idDepartement: departementGestion.idDepartement }
  ])
  await Promise.all([
    createAnneeEnseignants(departement.idDepartement, enseignants.slice(0, 3)),
    createAnneeEnseignants(departementReseaux.idDepartement, enseignants.slice(3, 5)),
    createAnneeEnseignants(departementGestion.idDepartement, enseignants.slice(5, 6))
  ])
  await Promise.all([
    createQuotas(departement.idDepartement, formations[2]!.idFormation, enseignants.slice(0, 3)),
    createQuotas(departementReseaux.idDepartement, formationReseaux.idFormation, enseignants.slice(3, 5)),
    createQuotas(departementGestion.idDepartement, formationGestion.idFormation, enseignants.slice(5, 6))
  ])
  const inscriptions = await createInscriptions(formations, etudiants)
  await createStudentBUTInfo(formations)
  await createFavoris(enseignants, etudiants)

  const tags = await createTags(departement.idDepartement)
  const entreprises = await createEntreprises()
  const tuteurs = await createTuteurs(entreprises)
  const recherches = await createRecherches(entreprises, inscriptions)

  await createDepartementTagRecherches(recherches, tags)
  await createDemarches(recherches.map(({ recherche }) => recherche))

  const stages = await createStages(tuteurs, enseignants, inscriptions)
  await createSoutenances(stages, enseignants)

  return sendNoContent(event)
})

async function ensure<T>(
  find: () => Promise<T | null>,
  create: () => Promise<T>
): Promise<T> {
  const existing = await find()
  if (existing) return existing

  return create()
}

async function createYear(annee: string) {
  return prisma.anneeUniversitaire.upsert({
    where: { annee },
    create: { annee },
    update: {}
  })
}

async function createDepartements() {
  const noms = [
    'Informatique',
    'Réseaux et Télécommunications',
    'Gestion des Entreprises et des Administrations'
  ]
  return Promise.all(noms.map(async (nom) => {
    const data = { nom, anneeActuelle: ANNEE }
    return ensure(
      () => prisma.departement.findFirst({ where: { nom } }),
      () => prisma.departement.create({ data })
    )
  }))
}

async function createFormation(idDepartement: number, nomFormation: string, alternance: boolean) {
  const data = { nomFormation, idDepartement, alternance }
  return ensure(
    () => prisma.formation.findFirst({ where: data }),
    () => prisma.formation.create({ data })
  )
}

async function createFormations(idDepartement: number) {
  const noms = [
    'BUT Informatique 1 - Initiaux',
    'BUT Informatique 2 - Alternance',
    'BUT Informatique 3 - Alternance'
  ]
  return Promise.all(noms.map((nomFormation, index) =>
    createFormation(idDepartement, nomFormation, index > 0)
  ))
}

async function createEnseignants() {
  const data = [
    { numEnseignant: 'p1001', nom: 'Martin', prenom: 'Claire', email: 'claire.martin@mail.fr' },
    { numEnseignant: 'p1002', nom: 'Bernard', prenom: 'Thomas', email: 'thomas.bernard@mail.fr' },
    { numEnseignant: 'p1003', nom: 'Petit', prenom: 'Sophie', email: 'sophie.petit@mail.fr' },
    { numEnseignant: 'p1004', nom: 'Benali', prenom: 'Amira', email: 'amira.benali@mail.fr' },
    { numEnseignant: 'p1005', nom: 'Caron', prenom: 'Julien', email: 'julien.caron@mail.fr' },
    { numEnseignant: 'p1006', nom: 'Fontaine', prenom: 'Nora', email: 'nora.fontaine@mail.fr' }
  ]

  return Promise.all(data.map(item => prisma.enseignant.upsert({
    where: { numEnseignant: item.numEnseignant },
    create: item,
    update: item
  })))
}

async function createEtudiants() {
  const data = [
    { numEtu: 'o12345678', nom: 'Durand', prenom: 'Lucas', email: 'lucas.durand@mail.fr' },
    { numEtu: 'o12345679', nom: 'Leroy', prenom: 'Emma', email: 'emma.leroy@mail.fr' },
    { numEtu: 'o12345670', nom: 'Moreau', prenom: 'Hugo', email: 'hugo.moreau@mail.fr' }
  ]

  return Promise.all(data.map(item => prisma.etudiant.upsert({
    where: { numEtu: item.numEtu },
    create: item,
    update: item
  })))
}

async function createPersonnels() {
  const data = [
    { numPersonnel: 'p9001', nom: 'Lefevre', prenom: 'Julie', email: 'julie.lefevre@mail.fr', role: Personnel_Role.admin },
    { numPersonnel: 'p9002', nom: 'Garcia', prenom: 'Paul', email: 'paul.garcia@mail.fr', role: Personnel_Role.secretariat },
    { numPersonnel: 'p9003', nom: 'Rousseau', prenom: 'Nadia', email: 'nadia.rousseau@mail.fr', role: Personnel_Role.admin },
    { numPersonnel: 'p9004', nom: 'Lemoine', prenom: 'Alexandre', email: 'alexandre.lemoine@mail.fr', role: Personnel_Role.admin },
    { numPersonnel: 'p9005', nom: 'Faure', prenom: 'Élodie', email: 'elodie.faure@mail.fr', role: Personnel_Role.secretariat },
    { numPersonnel: 'p9006', nom: 'Garnier', prenom: 'Mehdi', email: 'mehdi.garnier@mail.fr', role: Personnel_Role.secretariat },
    { numPersonnel: 'p9007', nom: 'Blanc', prenom: 'Aïcha', email: 'aicha.blanc@mail.fr', role: Personnel_Role.secretariat },
    { numPersonnel: 'p9008', nom: 'Lopez', prenom: 'Hugo', email: 'hugo.lopez@mail.fr', role: Personnel_Role.secretariat }
  ]

  return Promise.all(data.map(item => prisma.personnel.upsert({
    where: { numPersonnel: item.numPersonnel },
    create: item,
    update: item
  })))
}

async function createAuth(enseignants: Enseignant[], etudiants: Etudiant[], personnels: Personnel[]) {
  const accounts = [
    ...enseignants.map(person => ({ login: person.numEnseignant, numEnseignant: person.numEnseignant })),
    ...etudiants.map(person => ({ login: person.numEtu, numEtu: person.numEtu })),
    ...personnels.map(person => ({ login: person.numPersonnel, numPersonnel: person.numPersonnel }))
  ]

  const password = await hashPassword('password')
  for (const account of accounts) {
    await prisma.auth.upsert({
      where: { login: account.login },
      create: { ...account, password },
      update: {}
    })
  }
}

async function createAppartenances(assignments: { numPersonnel: string, idDepartement: number }[]) {
  for (const assignment of assignments) {
    const data = { ...assignment, dateDebut: DATE_DEBUT }
    await ensure(
      () => prisma.appartenir.findFirst({ where: data }),
      () => prisma.appartenir.create({ data })
    )
  }
}

async function createAnneeEnseignants(idDepartement: number, enseignants: Enseignant[]) {
  for (const enseignant of enseignants) {
    const data = { numEnseignant: enseignant.numEnseignant, idDepartement, annee: ANNEE }
    await prisma.anneeEnseignant.upsert({
      where: { numEnseignant_idDepartement_annee: data },
      create: data,
      update: {}
    })
  }
}

async function createQuotas(
  idDepartement: number,
  idFormation: number,
  enseignants: Enseignant[]
) {
  for (const [index, enseignant] of enseignants.entries()) {
    await prisma.quotaEnseignant.upsert({
      where: {
        numEnseignant_idDepartement_annee_idFormation: {
          numEnseignant: enseignant.numEnseignant,
          idDepartement,
          annee: ANNEE,
          idFormation
        }
      },
      create: {
        numEnseignant: enseignant.numEnseignant,
        idDepartement,
        annee: ANNEE,
        idFormation,
        quotaTuteurs: 5,
        quotaCandides: 8 + index * 2
      },
      update: { quotaTuteurs: 5, quotaCandides: 8 + index * 2 }
    })
  }
}

async function createInscriptions(formations: Formation[], etudiants: Etudiant[]) {
  const result: Inscription[] = []
  const anciennesFormations = await prisma.formation.findMany({
    where: {
      idDepartement: formations[0]!.idDepartement,
      nomFormation: { in: ['BUT Informatique 2 - Initiaux', 'BUT Informatique 3 - Initiaux'] }
    }
  })

  for (const [index, etudiant] of etudiants.entries()) {
    for (const [formationIndex, formation] of formations.entries()) {
      const annee = ANNEES[formationIndex]!
      const data = { numEtu: etudiant.numEtu, idFormation: formation.idFormation, annee }
      let inscription = await prisma.inscription.findUnique({
        where: { numEtu_idFormation_annee: data }
      })

      if (!inscription) {
        const ancienneFormation = anciennesFormations.find(
          item => item.nomFormation === `BUT Informatique ${formationIndex + 1} - Initiaux`
        )
        const ancienneInscription = ancienneFormation
          ? await prisma.inscription.findUnique({
              where: {
                numEtu_idFormation_annee: {
                  numEtu: etudiant.numEtu,
                  idFormation: ancienneFormation.idFormation,
                  annee
                }
              }
            })
          : null

        inscription = ancienneInscription
          ? await prisma.inscription.update({
              where: { idInscription: ancienneInscription.idInscription },
              data: { idFormation: formation.idFormation }
            })
          : await prisma.inscription.create({
              data: {
                ...data,
                dateInscription: new Date(`${annee.slice(0, 4)}-09-0${index + 1}T00:00:00.000Z`)
              }
            })
      }

      if (annee === ANNEE) result.push(inscription)
    }
  }
  return result
}

async function createStudentBUTInfo(formations: Formation[]) {
  const [but1, but2] = formations
  const formationsLevels = { BUT1: but1, BUT2: but2 }

  for (const { formation: level, annee, ...studentData } of ETUDIANTS_BUT_INFO) {
    const formation = formationsLevels[level]

    await prisma.etudiant.upsert({
      where: { numEtu: studentData.numEtu },
      create: { ...studentData },
      update: { nom: studentData.nom, prenom: studentData.prenom }
    })

    const data = {
      numEtu: studentData.numEtu,
      idFormation: formation!.idFormation,
      annee
    }
    const dateInscription = new Date(`${annee.slice(0, 4)}-09-01T00:00:00.000Z`)

    await prisma.inscription.upsert({
      where: { numEtu_idFormation_annee: data },
      create: { ...data, dateInscription },
      update: { dateInscription }
    })
  }
}

async function createFavoris(enseignants: Enseignant[], etudiants: Etudiant[]) {
  const pairs = [
    [enseignants[0], etudiants[0]],
    [enseignants[1], etudiants[1]],
    [enseignants[2], etudiants[2]]
  ] as const

  for (const [enseignant, etudiant] of pairs) {
    const data = { numEnseignant: enseignant!.numEnseignant, numEtu: etudiant!.numEtu, annee: ANNEE }
    await prisma.enseignantEtuFavori.upsert({
      where: { numEnseignant_numEtu_annee: data },
      create: data,
      update: {}
    })
  }
}

async function createTags(idDepartement: number) {
  const tags: DepartementTag[] = []
  const domaines = [
    'Développement web',
    'Frontend',
    'Backend',
    'Systèmes et réseaux',
    'Cybersécurité',
    'Data',
    'Cloud et DevOps',
    'Mobile',
    'UX/UI',
    'Qualité logicielle',
    'Développement logiciel',
    'Support informatique',
    'Gestion de projet',
    'Jeux vidéo',
    'Applications métier',
    'IoT et embarqué',
    'Automatisation'
  ]
  for (const nomTag of domaines) {
    const data = { nomTag, idDepartement }
    tags.push(await ensure(
      () => prisma.departementTag.findFirst({ where: data }),
      () => prisma.departementTag.create({ data })
    ))
  }
  return tags
}

async function createDepartementTagRecherches(
  recherches: { recherche: RechercheStage, domaines: string[] }[],
  tags: DepartementTag[]
) {
  const tagsByName = new Map(tags.map(tag => [tag.nomTag, tag]))

  for (const { recherche, domaines } of recherches) {
    for (const nomTag of domaines) {
      const tag = tagsByName.get(nomTag)
      if (!tag) throw new Error(`Le domaine "${nomTag}" n'a pas été créé.`)

      const data = { idRecherche: recherche.idRecherche, idTag: tag.idTag }
      await prisma.departementTagRecherche.upsert({
        where: { idRecherche_idTag: data },
        create: data,
        update: {}
      })
    }
  }
}

async function createEntreprises() {
  const data = [
    {
      nom: 'Université d\'Orléans',
      nomEtab: 'IUT d\'Orléans',
      adresse: 'Rue d\'Issoudun',
      codePostal: '45100',
      ville: 'Orléans',
      pays: 'France',
      siret: null
    },
    {
      nom: 'TechPrise',
      nomEtab: null,
      adresse: '4 avenue de l’Europe',
      codePostal: '80000',
      ville: 'Amiens',
      pays: 'France',
      siret: '1'.repeat(14)
    },
    {
      nom: 'HexaNova',
      nomEtab: 'HexaNova Studio',
      adresse: '12 rue des Carmes',
      codePostal: '45000',
      ville: 'Orléans',
      pays: 'France',
      siret: null
    },
    {
      nom: 'DataLoire',
      nomEtab: null,
      adresse: '8 boulevard Alexandre Martin',
      codePostal: '45000',
      ville: 'Orléans',
      pays: 'France',
      siret: null
    },
    {
      nom: 'NetSecure',
      nomEtab: null,
      adresse: '17 rue de la République',
      codePostal: '37000',
      ville: 'Tours',
      pays: 'France',
      siret: null
    },
    {
      nom: 'Pixel et Plume',
      nomEtab: null,
      adresse: '5 place du Châtelet',
      codePostal: '45000',
      ville: 'Orléans',
      pays: 'France',
      siret: null
    },
    {
      nom: 'CloudRivage',
      nomEtab: null,
      adresse: '22 quai de la Fosse',
      codePostal: '44000',
      ville: 'Nantes',
      pays: 'France',
      siret: null
    },
    {
      nom: 'Mobitask',
      nomEtab: null,
      adresse: '3 rue de la Houssinière',
      codePostal: '44300',
      ville: 'Nantes',
      pays: 'France',
      siret: null
    },
    {
      nom: 'GreenStack',
      nomEtab: null,
      adresse: '19 rue Jeanne d’Arc',
      codePostal: '76000',
      ville: 'Rouen',
      pays: 'France',
      siret: null
    },
    {
      nom: 'AlgoCampus',
      nomEtab: null,
      adresse: '2 avenue de la Recherche',
      codePostal: '59650',
      ville: 'Villeneuve-d’Ascq',
      pays: 'France',
      siret: null
    },
    {
      nom: 'InfraLink',
      nomEtab: null,
      adresse: '41 rue des Canonniers',
      codePostal: '59000',
      ville: 'Lille',
      pays: 'France',
      siret: null
    },
    {
      nom: 'OpenMinds',
      nomEtab: null,
      adresse: '6 rue de la Paix',
      codePostal: '80000',
      ville: 'Amiens',
      pays: 'France',
      siret: null
    },
    {
      nom: 'BlueCircuit',
      nomEtab: null,
      adresse: '14 avenue Jean Jaurès',
      codePostal: '69007',
      ville: 'Lyon',
      pays: 'France',
      siret: null
    },
    {
      nom: 'Atelier Numérique',
      nomEtab: null,
      adresse: '9 rue Saint-Pierre',
      codePostal: '14000',
      ville: 'Caen',
      pays: 'France',
      siret: null
    },
    {
      nom: 'ByteForge',
      nomEtab: null,
      adresse: '28 rue des Filatures',
      codePostal: '76000',
      ville: 'Rouen',
      pays: 'France',
      siret: null
    }
  ]

  const result: Entreprise[] = []
  for (const item of data) {
    result.push(await ensure(
      () => prisma.entreprise.findFirst({ where: { nom: item.nom, ville: item.ville } }),
      () => prisma.entreprise.create({ data: item })
    ))
  }
  return result
}

async function createTuteurs(entreprises: Entreprise[]) {
  const data = [
    { nom: 'Roux', prenom: 'Nicolas', telephone: '0600000001', email: 'nicolas.roux@mail.fr', idEntreprise: entreprises[0]!.idEntreprise },
    { nom: 'Leroy', prenom: 'Pauline', telephone: '0600000002', email: 'pauline.leroy@mail.fr', idEntreprise: entreprises[1]!.idEntreprise }
  ]

  const result: TuteurEntreprise[] = []
  for (const item of data) {
    result.push(await ensure(
      () => prisma.tuteurEntreprise.findFirst({ where: { email: item.email } }),
      () => prisma.tuteurEntreprise.create({ data: item })
    ))
  }
  return result
}

async function createRecherches(entreprises: Entreprise[], inscriptions: Inscription[]) {
  const offres = [
    {
      titre: 'Développeur back-end',
      domaines: ['Backend', 'Développement logiciel'],
      description: 'Développement d\'une API REST en TypeScript',
      alternance: false,
      entrepriseIndex: 0,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Développeur web',
      domaines: ['Développement web', 'Frontend'],
      description: 'Développement d\'une application web en Vue.js',
      alternance: false,
      entrepriseIndex: 1,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Stage conception BDD',
      domaines: ['Backend', 'Cybersécurité'],
      description: 'Conception et sécurisation d\'une base de données.',
      alternance: true,
      entrepriseIndex: 0,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Développeur full-stack TypeScript',
      domaines: ['Développement web', 'Backend'],
      description: 'Contribuer à une application SaaS, de la conception d’API Node.js aux interfaces Vue.',
      alternance: true,
      entrepriseIndex: 2,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Développeur front-end Vue.js',
      domaines: ['Frontend', 'UX/UI'],
      description: 'Créer des interfaces accessibles et optimiser les performances d’un portail client.',
      alternance: false,
      entrepriseIndex: 5,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Développeur mobile React Native',
      domaines: ['Mobile', 'Développement logiciel'],
      description: 'Participer à la réalisation d’une application mobile de suivi des déplacements.',
      alternance: true,
      entrepriseIndex: 7,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Administrateur systèmes et réseaux',
      domaines: ['Systèmes et réseaux', 'Cloud et DevOps'],
      description: 'Automatiser les déploiements Linux et contribuer au maintien en conditions opérationnelles.',
      alternance: false,
      entrepriseIndex: 8,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Technicien cybersécurité SOC',
      domaines: ['Cybersécurité', 'Systèmes et réseaux'],
      description: 'Analyser des alertes de sécurité, qualifier les incidents et documenter les procédures.',
      alternance: true,
      entrepriseIndex: 4,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Data analyst junior',
      domaines: ['Data', 'Applications métier'],
      description: 'Préparer des jeux de données et concevoir des tableaux de bord pour les équipes métier.',
      alternance: false,
      entrepriseIndex: 3,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Ingénieur DevOps junior',
      domaines: ['Cloud et DevOps', 'Automatisation'],
      description: 'Améliorer les pipelines CI/CD et les outils de supervision d’une plateforme cloud.',
      alternance: true,
      entrepriseIndex: 6,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Développeur logiciel Java',
      domaines: ['Développement logiciel', 'Qualité logicielle'],
      description: 'Ajouter des fonctionnalités à un logiciel de gestion et écrire des tests automatisés.',
      alternance: false,
      entrepriseIndex: 13,
      status: Recherche_Stage_Status.Refuse
    },
    {
      titre: 'Développeur Python et automatisation',
      domaines: ['Automatisation', 'Backend'],
      description: 'Développer des scripts de traitement et fiabiliser des tâches récurrentes.',
      alternance: true,
      entrepriseIndex: 9,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Concepteur UX/UI',
      domaines: ['UX/UI', 'Développement web'],
      description: 'Prototyper et tester des parcours utilisateurs pour une application de services publics.',
      alternance: false,
      entrepriseIndex: 12,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Testeur QA automatisation',
      domaines: ['Qualité logicielle', 'Automatisation'],
      description: 'Élaborer des scénarios de tests et automatiser les tests de non-régression.',
      alternance: true,
      entrepriseIndex: 2,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Analyste sécurité applicative',
      domaines: ['Cybersécurité', 'Développement logiciel'],
      description: 'Participer aux revues de code et vérifier la sécurité d’applications web.',
      alternance: false,
      entrepriseIndex: 4,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Technicien support informatique',
      domaines: ['Support informatique', 'Systèmes et réseaux'],
      description: 'Assister les utilisateurs, diagnostiquer les incidents et améliorer la base de connaissances.',
      alternance: true,
      entrepriseIndex: 10,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Assistant chef de projet numérique',
      domaines: ['Gestion de projet', 'Applications métier'],
      description: 'Suivre un projet de refonte d’outils internes et coordonner les phases de recette.',
      alternance: false,
      entrepriseIndex: 11,
      status: Recherche_Stage_Status.Abandon
    },
    {
      titre: 'Développeur cloud AWS',
      domaines: ['Cloud et DevOps', 'Backend'],
      description: 'Concevoir des fonctions serverless et contribuer à l’observabilité des services.',
      alternance: true,
      entrepriseIndex: 6,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Gestionnaire de parc informatique',
      domaines: ['Support informatique', 'Systèmes et réseaux'],
      description: 'Inventorier le matériel et développer des outils de suivi du parc informatique.',
      alternance: false,
      entrepriseIndex: 10,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Développeur jeux vidéo Unity',
      domaines: ['Jeux vidéo', 'Développement logiciel'],
      description: 'Prototyper des mécaniques de jeu et intégrer des outils de sauvegarde des parties.',
      alternance: true,
      entrepriseIndex: 13,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Consultant intégration ERP',
      domaines: ['Applications métier', 'Gestion de projet'],
      description: 'Paramétrer des échanges de données et développer des extensions d’un ERP.',
      alternance: false,
      entrepriseIndex: 11,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Développeur API et microservices',
      domaines: ['Backend', 'Cloud et DevOps'],
      description: 'Concevoir des services HTTP documentés et participer à leur mise en production.',
      alternance: true,
      entrepriseIndex: 3,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Chargé de qualité des données',
      domaines: ['Data', 'Qualité logicielle'],
      description: 'Détecter les incohérences dans les bases de données et proposer des règles de contrôle.',
      alternance: false,
      entrepriseIndex: 9,
      status: Recherche_Stage_Status.Refuse
    },
    {
      titre: 'Technicien réseau et télécoms',
      domaines: ['Systèmes et réseaux', 'Support informatique'],
      description: 'Documenter une infrastructure réseau et contribuer au déploiement de nouveaux équipements.',
      alternance: true,
      entrepriseIndex: 8,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Développeur outils internes',
      domaines: ['Développement logiciel', 'Applications métier'],
      description: 'Créer des outils web pour simplifier les tâches des équipes opérationnelles.',
      alternance: false,
      entrepriseIndex: 5,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Analyste fonctionnel SI',
      domaines: ['Gestion de projet', 'Applications métier'],
      description: 'Recueillir les besoins, formaliser des spécifications et accompagner la recette.',
      alternance: true,
      entrepriseIndex: 12,
      status: Recherche_Stage_Status.Entretien
    },
    {
      titre: 'Intégrateur web accessible',
      domaines: ['Développement web', 'Frontend', 'UX/UI'],
      description: 'Intégrer des pages web responsives en respectant les bonnes pratiques d’accessibilité.',
      alternance: false,
      entrepriseIndex: 5,
      status: Recherche_Stage_Status.AttenteReponse
    },
    {
      titre: 'Développeur embarqué IoT',
      domaines: ['IoT et embarqué', 'Développement logiciel'],
      description: 'Réaliser un prototype de collecte de données sur microcontrôleur et tester sa connectivité.',
      alternance: true,
      entrepriseIndex: 14,
      status: Recherche_Stage_Status.AttenteEnvoi
    },
    {
      titre: 'Ingénieur SRE junior',
      domaines: ['Cloud et DevOps', 'Systèmes et réseaux'],
      description: 'Améliorer la disponibilité des services avec des alertes et des procédures de diagnostic.',
      alternance: false,
      entrepriseIndex: 6,
      status: Recherche_Stage_Status.Abandon
    },
    {
      titre: 'Développeur d’applications métiers',
      domaines: ['Applications métier', 'Développement logiciel'],
      description: 'Analyser un processus métier et réaliser une application de gestion adaptée.',
      alternance: true,
      entrepriseIndex: 7,
      status: Recherche_Stage_Status.AttenteReponse
    }
  ]

  const data = offres.flatMap((offre, index) => {
    const premiereInscription = inscriptions[index % inscriptions.length]!
    const inscriptionsOrdonnees = [
      premiereInscription,
      ...inscriptions.filter(inscription => inscription.idInscription !== premiereInscription.idInscription)
    ]

    return inscriptionsOrdonnees.map(inscription => ({
      titre: offre.titre,
      domaines: offre.domaines,
      description: offre.description,
      alternance: offre.alternance,
      idEntreprise: entreprises[offre.entrepriseIndex]!.idEntreprise,
      idInscription: inscription.idInscription,
      status: offre.status
    }))
  })

  const result: { recherche: RechercheStage, domaines: string[] }[] = []
  for (const item of data) {
    const { domaines, ...rechercheData } = item
    const recherche = await ensure(
      () => prisma.rechercheStage.findFirst({ where: { titre: rechercheData.titre, idInscription: rechercheData.idInscription } }),
      () => prisma.rechercheStage.create({ data: rechercheData })
    )
    result.push({ recherche, domaines })
  }
  return result
}

async function createDemarches(recherches: RechercheStage[]) {
  const evenements = [
    { idRecherche: recherches[0]!.idRecherche, titre: 'Envoi candidature par mail', description: 'Envoi candidature par mail', status: Recherche_Stage_Status.AttenteReponse, source: Demarche_Source.Email },
    { idRecherche: recherches[0]!.idRecherche, titre: 'Entretien Teams', description: 'Entretien Teams', status: Recherche_Stage_Status.Entretien, source: Demarche_Source.Telephone },
    { idRecherche: recherches[1]!.idRecherche, titre: 'Dépôt candidature en main propre', description: 'Dépôt candidature en main propre', status: Recherche_Stage_Status.AttenteReponse, source: Demarche_Source.Presentiel }
  ]

  const contacts = [
    { nom: 'Roux', prenom: 'Nicolas', fonction: 'Gérant', email: 'contact@entreprise.fr', telephone: '0607080910', idRecherche: recherches[0]!.idRecherche },
    { nom: 'Dubois', prenom: 'Marie', fonction: 'Responsable RH', email: 'rh@entreprise.fr', telephone: '0607080911', idRecherche: recherches[1]!.idRecherche },
    { nom: 'Martin', prenom: 'Pierre', fonction: 'Directeur', email: 'directeur@entreprise.fr', telephone: '0607080912', idRecherche: recherches[2]!.idRecherche }
  ]

  const createdContacts: DemarcheContact[] = []
  for (const contact of contacts) {
    const createdContact = await ensure(
      () => prisma.demarcheContact.findFirst({
        where: {
          nom: contact.nom,
          email: contact.email,
          idRecherche: contact.idRecherche
        }
      }),
      () => prisma.demarcheContact.create({
        data: contact
      })
    )
    createdContacts.push(createdContact)
  }

  for (const [index, item] of evenements.entries()) {
    const evenement = await ensure(
      () => prisma.demarcheEvenement.findFirst({ where: { idRecherche: item.idRecherche, description: item.description } }),
      () => prisma.demarcheEvenement.create({ data: item })
    )

    const data = { idDemarche: evenement.idDemarche, idContact: createdContacts[index]!.idContact }
    await prisma.demarcheRechercheContact.upsert({
      where: { idDemarche_idContact: data },
      create: data,
      update: {}
    })
  }
}

async function createStages(tuteurs: TuteurEntreprise[], enseignants: Enseignant[], inscriptions: Inscription[]) {
  const data = [
    {
      titre: 'Application de gestion de stages',
      description: 'Conception et développement d\'une application web pour la gestion des stages.',
      dateDebut: new Date('2027-04-05T00:00:00.000Z'),
      dateFin: new Date('2027-06-25T00:00:00.000Z'),
      type: false,
      confidentielle: false,
      idInscription: inscriptions[0]!.idInscription,
      idTuteurEntreprise: tuteurs[0]!.idTuteurEntreprise,
      numEnseignant: enseignants[0]!.numEnseignant
    },
    {
      titre: 'Site web vitrine',
      description: 'Réalisation d\'un site web vitrine pour une entreprise du numérique.',
      dateDebut: new Date('2027-04-05T00:00:00.000Z'),
      dateFin: new Date('2027-06-25T00:00:00.000Z'),
      type: false,
      confidentielle: false,
      idInscription: inscriptions[1]!.idInscription,
      idTuteurEntreprise: tuteurs[1]!.idTuteurEntreprise,
      numEnseignant: enseignants[1]!.numEnseignant
    }
  ]

  const result: Stage[] = []
  for (const item of data) {
    const stage = await ensure(
      () => prisma.stage.findFirst({ where: { titre: item.titre, idInscription: item.idInscription } }),
      () => prisma.stage.create({ data: item })
    )
    result.push(stage)

    const data = { idStage: stage.idStage, numEnseignant: item.numEnseignant }
    await prisma.propositionTuteurUniv.upsert({
      where: { idStage_numEnseignant: data },
      create: data,
      update: {}
    })
  }
  return result
}

async function createSoutenances(stages: Stage[], enseignants: Enseignant[]) {
  const data = { nomSalle: 'I001', batiment: 'Bâtiment Info' }
  const salle = await ensure(
    () => prisma.salle.findFirst({ where: data }),
    () => prisma.salle.create({ data })
  )

  const soutenance = await ensure(
    () => prisma.soutenance.findFirst({ where: { annee: ANNEE, idSalle: salle.idSalle, dateDebut: new Date('2027-06-28T00:00:00.000Z') } }),
    () => prisma.soutenance.create({
      data: {
        dateDebut: new Date('2027-06-28T00:00:00.000Z'),
        dateFin: new Date('2027-06-28T00:00:00.000Z'),
        idSalle: salle.idSalle,
        annee: ANNEE
      }
    })
  )

  for (const enseignant of enseignants.slice(0, 2)) {
    const data = { idSoutenance: soutenance.idSoutenance, numEnseignant: enseignant.numEnseignant }
    await prisma.enseignantSoutenance.upsert({
      where: { idSoutenance_numEnseignant: data },
      create: data,
      update: {}
    })
  }

  for (const stage of stages) {
    const data = { idSoutenance: soutenance.idSoutenance, idStage: stage.idStage }
    await prisma.soutenanceStage.upsert({
      where: { idSoutenance_idStage: data },
      create: data,
      update: {}
    })
  }
}
