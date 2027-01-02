/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
export const EXAMPLES: { name: string; text: string }[] = [
  {
    name: 'A concept map: animals',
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
    name: 'हिंदी में: पानी',
    text: `# पानी [class]
<का स्रोत है> नदी;
<का स्रोत है> कुआँ;
<बनता है> भाप;

# भाप [class]
<बनाती है> बादल;

# बादल [class]
<बरसाता है> पानी;
`
  },
  {
    name: 'A mind map: water',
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
    name: 'A process map: photosynthesis',
    text: `# Photosynthesis [Transition]
<input> 6 CO2;
<input> 6 H2O;
<input> Sunlight;
<output> Glucose;
<output> 6 O2;
`
  },
  {
    name: 'A life cycle that runs: frog',
    text: `# Hatching [Transition]
<input> Egg;
<output> Tadpole;

# Metamorphosis [Transition]
<input> Tadpole;
<output> Adult frog;
`
  },
  {
    name: 'One thing, two states: frog',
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
