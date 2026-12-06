// Shared lists used by the public pages and the admin panel (change names here once).
export const TEAMS = [
  ['management', 'Management Team', 'The people who lead and guide Hindustan Azhari Foundation.'],
  ['education', 'Board of Education', 'Our education board guides our learning and child-development initiatives.'],
  ['advisors', 'Board of Advisors', 'Experienced advisors who support us with their guidance.'],
  ['finance', 'Finance Team', 'The team that looks after our accounts and keeps every rupee accountable.'],
  ['food', 'Food Distribution', 'The team that makes sure meals and essential food support reach families who need it most.'],
  ['healthcare', 'Healthcare & Medical Services', 'The team behind our health check-up camps and medical support for people in need.'],
  ['technology', 'Technology & Digital Operations Department', 'The team that runs our website, social media and digital operations.']
];
export const GAL = [
  ['education', 'Education'], ['art-creativity', 'Art & Creativity'], ['food-distribution', 'Food Distribution'],
  ['vocational-training', 'Vocational Training'], ['sports-games', 'Sports and Games'], ['picnic-excursion', 'Picnic Excursion']
];
// [slug, name, default text (editable from admin), matching gallery slug]
export const WORK = [
  ['education-initiatives', 'Education Initiatives', 'We create opportunities for children through education, learning support and skill-building, so that no child is deprived of education.', 'education'],
  ['healthcare-services', 'Healthcare Services', 'We promote healthcare awareness, organise free health check-up camps and support access to essential healthcare services for people in need.', ''],
  ['food-distribution', 'Food Distribution', 'We provide food and essential support to underprivileged families and needy communities, so that no family goes hungry.', 'food-distribution'],
  ['social-welfare', 'Social Welfare', 'We work for the welfare, dignity and empowerment of communities, including women empowerment and humanitarian assistance.', ''],
  ['art-creativity', 'Art & Creativity', 'We give children and young people a space to express themselves and grow through art and creative activities.', 'art-creativity'],
  ['vocational-training', 'Vocational Training', 'We encourage young people and women towards skills and self-reliance through vocational training.', 'vocational-training'],
  ['sports-games', 'Sports and Games', 'We organise sports and games that build fitness, teamwork and confidence among children and young people.', 'sports-games']
];
export const EVS = [
  ['upcoming', 'Upcoming Programmes', 'Join us at our upcoming programmes.'],
  ['ongoing', 'Ongoing Programmes', 'Programmes that are running right now.'],
  ['completed', 'Completed Programmes', 'A look back at the programmes we have completed.']
];
export const REPORT_TYPES = [['financial', 'Annual Financial Report'], ['audit', 'Annual Audit Report']];
// [key, label, default value]
export const LEGAL = [
  ['trust', 'Trust Registration Number', '050200307'],
  ['pan', 'Organisation PAN', 'AADTH6496E'],
  ['darpan', 'NGO Darpan ID', 'WB/2026/1229177'],
  ['r12a', '12A / 12AB', ''],
  ['r80g', '80G', ''],
  ['csr', 'CSR', ''],
  ['fcra', 'FCRA', '']
];
// Awards & Recognition photos live in the "gallery" collection with this category value
export const AWARDS = 'awards';
