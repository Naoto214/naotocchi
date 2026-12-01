// Coordinates are fractions of the full painting, with the origin at its upper left.
// Size is the nominal wingspan or body length in pixels on the 1024 × 1536 master.
// A secondTrack habitat can be occupied while a visitor crosses the first track.
const daylight = ['morning', 'day', 'evening'];
const warmSeasons = ['spring', 'summer', 'autumn'];

export const habitats = {
  home: [
    // Clear sky between the garden tree and the right edge of the open window.
    {kind: 'bird', zone: [[.442, .128], [.555, .133], [.555, .150], [.431, .159]], size: 7, depth: .02, hours: daylight}
  ],
  forest: [
    {kind: 'butterfly', zone: [[.145, .628], [.355, .602], [.465, .683], [.403, .776], [.210, .750]], size: 15, depth: .69, seasons: warmSeasons, hours: daylight},
    // A small opening appears between the bare branches in winter.
    {kind: 'bird', zone: [[.480, .108], [.550, .110], [.560, .132], [.473, .134]], size: 8, depth: .05, seasons: ['winter'], hours: daylight}
  ],
  river_lake: [
    // The swimming corridor angles away from the gravel bank, below the rapids.
    {kind: 'fish', zone: [[.311, .289], [.668, .296], [.920, .343], [.910, .399], [.495, .365]], size: 15, depth: .43},
    {kind: 'dragonfly', secondTrack: true, zone: [[.185, .279], [.485, .279], [.507, .318], [.305, .317]], size: 10, depth: .40, seasons: warmSeasons, hours: daylight}
  ],
  city: [
    {kind: 'bird', zone: [[.468, .023], [.816, .026], [.790, .081], [.488, .092]], size: 9, depth: .10, hours: daylight}
  ],
  countryside: [
    {kind: 'bird', secondTrack: true, zone: [[.280, .022], [.626, .021], [.612, .066], [.287, .081]], size: 9, depth: .08, hours: daylight},
    {kind: 'butterfly', zone: [[.317, .476], [.492, .455], [.517, .540], [.417, .619], [.299, .570]], size: 13, depth: .61, seasons: warmSeasons, hours: daylight},
    // Follow the irrigation channel at the base of the right-hand paddy.
    {kind: 'dragonfly', zone: [[.756, .378], [.860, .390], [.963, .426], [.962, .455], [.836, .429], [.758, .402]], size: 12, depth: .49, seasons: ['summer', 'autumn'], hours: daylight}
  ],
  mountain: [
    {kind: 'bird', secondTrack: true, zone: [[.099, .042], [.558, .025], [.520, .092], [.105, .122]], size: 10, depth: .04, hours: daylight},
    {kind: 'butterfly', zone: [[.216, .545], [.443, .505], [.511, .563], [.350, .640], [.204, .615]], size: 14, depth: .58, seasons: ['spring', 'summer'], hours: daylight}
  ],
  snow: [
    {kind: 'bird', zone: [[.206, .072], [.615, .031], [.587, .074], [.267, .126]], size: 8, depth: .04, hours: daylight}
  ],
  sea: [
    {kind: 'bird', secondTrack: true, zone: [[.079, .127], [.871, .083], [.889, .151], [.156, .184]], size: 11, depth: .10, hours: daylight},
    // Clear shallows between the left-hand rocks and the reef on the right.
    {kind: 'fish', zone: [[.330, .371], [.545, .354], [.706, .384], [.684, .431], [.425, .456], [.352, .423]], size: 16, depth: .52}
  ],
  jungle: [
    // Open water in front of the little island and behind the near fringe of ferns.
    {kind: 'fish', secondTrack: true, zone: [[.520, .477], [.699, .469], [.739, .491], [.626, .514], [.563, .501]], size: 9, depth: .27},
    {kind: 'dragonfly', zone: [[.471, .473], [.662, .468], [.661, .493], [.517, .496]], size: 10, depth: .36, hours: daylight},
    {kind: 'butterfly', zone: [[.211, .634], [.423, .610], [.474, .704], [.310, .798], [.201, .748]], size: 17, depth: .72, hours: daylight}
  ],
  desert: [
    {kind: 'bird', zone: [[.139, .104], [.844, .073], [.871, .136], [.179, .187]], size: 9, depth: .05, hours: daylight}
  ],
  deepsea: [
    // The distant channel narrows between the coral walls; the near lane crosses the sandy bottom.
    {kind: 'fish', zone: [[.475, .140], [.670, .104], [.731, .147], [.665, .226], [.522, .242], [.470, .208]], size: 11, depth: .19},
    {kind: 'fish', secondTrack: true, zone: [[.247, .455], [.693, .417], [.761, .467], [.634, .558], [.296, .567]], size: 22, depth: .59},
    {kind: 'jelly', zone: [[.534, .065], [.696, .049], [.714, .126], [.643, .203], [.543, .180]], size: 26, depth: .43}
  ],
  star_stop: [
    // Luminous butterflies drift over the terrace between the border and the inlaid star.
    {kind: 'butterfly', zone: [[.175, .565], [.390, .534], [.463, .598], [.326, .704], [.169, .662]], size: 17, depth: .64}
  ],
  memory_lake: [
    {kind: 'bird', zone: [[.614, .059], [.906, .042], [.912, .119], [.618, .158]], size: 8, depth: .05, hours: daylight},
    // Near the middle reflection, clear of the willow and the spring shoreline tree.
    {kind: 'fish', secondTrack: true, zone: [[.449, .343], [.619, .337], [.650, .362], [.607, .411], [.456, .399]], size: 13, depth: .35},
    {kind: 'dragonfly', zone: [[.451, .313], [.640, .310], [.662, .339], [.472, .353]], size: 10, depth: .40, seasons: warmSeasons, hours: daylight},
    // On the near bank, over spring blossom and the summer grass to its right.
    {kind: 'butterfly', zone: [[.708, .424], [.836, .413], [.930, .436], [.925, .475], [.769, .479], [.700, .458]], size: 14, depth: .57, seasons: ['spring', 'summer'], hours: daylight}
  ]
};
