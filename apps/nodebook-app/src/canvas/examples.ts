/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
export const EXAMPLES: { name: string; text: string }[] = [
  {
    name: 'Animals',
    text: `# Dolphin [class]
<is_a> Mammal;
<eats> Fish;
<lives in> Sea;
breathes with: lungs;

# Mammal [class]
<is_a> Animal;

# Fish [class]
<is_a> Animal;
<lives in> Sea;
breathes with: gills;
`
  },
  {
    name: 'पानी',
    text: `# पानी [class]
<मिलता है> नदी;
<मिलता है> कुआँ;
<बनता है> भाप;

# भाप [class]
<बनाती है> बादल;

# बादल [class]
<बरसाता है> पानी;
`
  },
  {
    name: 'A mind map',
    text: `# Water <has>
- Sources
  - Rain
  - Rivers
  - Wells
- Forms
  - Ice
  - Vapour
- Farming
`
  },
  {
    name: 'One thing, two states',
    text: `# Frog [class]
<is_a> Animal;
<lives on> Land;
<breathes with> Lungs;
legs: 4;

## tadpole
<lives in> Water;
<breathes with> Gills;
legs: 0;
`
  }
]
