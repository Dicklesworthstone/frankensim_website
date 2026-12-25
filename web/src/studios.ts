/**
 * Each studio has its own site at frankensim.org/<id>/ and an instrument to play by hand.
 * Most also have a performance to follow in 3D.
 *
 * `line` is what the instrument's own page says you can see there. The pictures are the pages' own share cards, and
 * each picture's alt text is the page's too (`bun run posters`, src/posters.ts).
 */
export interface Studio {
  /** The address, frankensim.org/<id>/. */
  id: string;
  name: string;
  piece: string;
  line: string;
  /** Where to play it by hand, when that has an address of its own; otherwise the instrument's page has a button for it. */
  play?: string;
  accent: string;
}

export const STUDIOS: Studio[] = [
  { id: "violin", name: "Violin", piece: "Bach, Chaconne in D minor, BWV 1004", line: "Paganini's Guarneri, Il Cannone. Follow the bow in 3D and watch the bridge flex as the strings set wood and air in motion.", play: "/violin/live/", accent: "#e8b56a" },
  { id: "piano", name: "Concert grand", piece: "Chopin, Piano Sonata No. 3, Op. 58", line: "A Steinway Model D. Follow the pianist's hands and step through a hammer strike.", accent: "#8fb6e8" },
  { id: "cello", name: "Cello", piece: "Bach, Suite No. 4, Prelude, BWV 1010", line: "Follow the bow, watch the bridge flex in slow motion and switch between three microphones.", play: "/cello/play/", accent: "#e9a66b" },
  { id: "flute", name: "Flute", piece: "Bach, Allemande, BWV 1013", line: "Watch the keys move and the sound spread, then switch from silver to 14K gold.", play: "/flute/play/", accent: "#8fd8d2" },
  { id: "oboe", name: "Oboe", piece: "Bach, Partita in A minor, BWV 1013", line: "Watch the double reed flex in slow motion and trace pressure waves through the bore.", play: "/oboe/oboe-live", accent: "#f0a860" },
  { id: "clarinet", name: "Clarinet", piece: "Puccini, “E lucevan le stelle” from Tosca", line: "Watch the reed in slow motion, follow the waves through the bore and try 14K gold.", play: "/clarinet/?play", accent: "#e88a7a" },
  { id: "trumpet", name: "Trumpet", piece: "Clarke, Trumpet Voluntary", line: "Cut the lips and the tube open, slow one vibration 400 times and follow it from the lungs to the back of a church. Try 14K gold.", accent: "#d88aa4" },
  { id: "duduk", name: "Duduk",piece: "“Only I Will Remain” from Dune: Part Two", line: "Follow the solo from breath to bore to room.", accent: "#e0a070" },
  { id: "tin-whistle", name: "Tin whistle", piece: "“Maid on the Green”, an Irish jig", line: "Slow the air jet to 1/400 speed and follow the pressure waves.", accent: "#6fd6a8" },
  { id: "organ", name: "Pipe organ", piece: "Bach, Trio Sonata in E-flat, BWV 525", line: "Follow the air from key to pipe and watch standing waves form in 164 simulated pipes.", play: "/organ/play/", accent: "#d9b45a" },
  { id: "harpsichord", name: "Harpsichord", piece: "Scarlatti, Sonata in A major, K. 208", line: "Follow both banks of strings, hear two soundboards and inspect each pluck.", accent: "#7fc6a4" },
  { id: "classical-guitar", name: "Classical guitar", piece: "Scarlatti, Sonata K. 146", line: "Ten strings. Catch a nail release and see a braced top breathe.", accent: "#e7a552" },
  { id: "drums", name: "Drums and kettles", piece: "A half-time shuffle, Bach’s Christmas Oratorio and the martillo", line: "A session kit, two kettledrums and a pair of bongos. Stop any stroke and follow it from the stick to the listener.", accent: "#f28d68" },
];
