/**
 * The people in the games, matched to Audrey's own family and friends.
 * Audrey is always the child's part. Each game draws people in its own style, but takes
 * names, pronouns and colours from here, so everyone looks like themselves in every game.
 */

/** One light skin tone for everyone, so no game draws attention to it. */
export const SKIN = '#F2D0B1';

const HAIR = {
  goldenBlonde: '#E2BD5F',
  paleBlonde: '#EDCF85',
  blond: '#D2AE58',
  lightBrown: '#A57C55',
  sandy: '#C29A62',
  auburn: '#9C5230',
  chestnut: '#6E4128',
  darkBrown: '#4A3224',
  black: '#211B19',
};

/**
 * style is a hint for each game's own hair shapes: ponytail, long, bun, short or swept.
 * they, them and their are the words a line uses for each person.
 */
export const CAST = {
  audrey: { id: 'audrey', name: 'Audrey', they: 'she', them: 'her', their: 'her', hair: HAIR.goldenBlonde, style: 'ponytail', grownUp: false },
  mommy: { id: 'mommy', name: 'Mommy', they: 'she', them: 'her', their: 'her', hair: HAIR.lightBrown, style: 'long', grownUp: true },
  daddy: { id: 'daddy', name: 'Daddy', they: 'he', them: 'him', their: 'his', hair: HAIR.blond, style: 'short', grownUp: true },
  mia: { id: 'mia', name: 'Mia', they: 'she', them: 'her', their: 'her', hair: HAIR.black, style: 'long', grownUp: false },
  olivia: { id: 'olivia', name: 'Olivia', they: 'she', them: 'her', their: 'her', hair: HAIR.paleBlonde, style: 'bun', grownUp: false },
  bella: { id: 'bella', name: 'Bella', they: 'she', them: 'her', their: 'her', hair: HAIR.chestnut, style: 'long', grownUp: false },
  hugh: { id: 'hugh', name: 'Hugh', they: 'he', them: 'him', their: 'his', hair: HAIR.auburn, style: 'short', grownUp: false },
  luke: { id: 'luke', name: 'Luke', they: 'he', them: 'him', their: 'his', hair: HAIR.darkBrown, style: 'swept', grownUp: false },
  tristan: { id: 'tristan', name: 'Tristan', they: 'he', them: 'him', their: 'his', hair: HAIR.sandy, style: 'short', grownUp: false },
};
