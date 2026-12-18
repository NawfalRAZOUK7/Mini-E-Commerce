import type { Seed } from '../types';

interface SampleAssociation {
  name: string;
  slug: string;
  initials: string;
  description: string;
  pickupLocation: string;
}

/** Student associations of the campus (fictional, for the demo). */
export const ASSOCIATIONS: SampleAssociation[] = [
  {
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    description:
      'Le bureau des élèves de la faculté des sciences : soirées, goodies et le fameux sweat du BDE.',
    pickupLocation: 'Local du BDE, bâtiment Sciences',
  },
  {
    name: 'BDS Anglet',
    slug: 'bds-anglet',
    initials: 'BDS',
    description:
      'Le bureau des sports : tournois, sorties surf et équipements.',
    pickupLocation: 'Gymnase du campus, accueil',
  },
  {
    name: 'Gala UPPA',
    slug: 'gala-uppa',
    initials: 'GA',
    description: 'L’équipe qui organise le gala de fin d’année.',
    pickupLocation: 'Maison de l’étudiant',
  },
  {
    name: 'Ciné Club',
    slug: 'cine-club',
    initials: 'CC',
    description: 'Projections, débats et festival du court-métrage.',
    pickupLocation: 'Amphi B, avant chaque séance',
  },
  {
    name: 'Asso Musique',
    slug: 'asso-musique',
    initials: 'MU',
    description: 'Concerts, scènes ouvertes et répétitions.',
    pickupLocation: 'Salle de musique, bâtiment C',
  },
  {
    name: 'Humanitaire',
    slug: 'humanitaire',
    initials: 'HU',
    description: 'Collectes et projets solidaires.',
    pickupLocation: 'Maison de l’étudiant',
  },
];

export const associationsSeed: Seed = {
  name: 'associations',

  async run(dataSource) {
    const associations = dataSource.getRepository('Association');
    let created = 0;

    for (const association of ASSOCIATIONS) {
      // Idempotent: the migration already created "BDE Sciences"
      if (await associations.existsBy({ slug: association.slug })) continue;
      await associations.insert({ ...association, isActive: true });
      created++;
    }

    console.log(
      `  + ${created} created, ${ASSOCIATIONS.length - created} already present`,
    );
  },
};
