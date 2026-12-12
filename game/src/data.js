// data.js — the pass's nouns: regions, gear, beasts, quests. No logic lives here.
export const REGION_NAMES = [
  'Trailhead Pines', 'The Scree Steps', 'Meltwater Ford', 'Crag Hound Hollow',
  'The Broken Span', 'Snowline Shrines', 'The Ice Teeth', 'Lantern Dark', 'The Summit Crown',
];
export const REGION_FLAVOR = [
  'Last pines. The village bell is already far below.',
  'Loose stone under every boot. Move like you mean it.',
  'Meltwater runs cold and fast. Fords are promises, not facts.',
  'Something here hunts by patience.',
  'A chasm. The old bridge is a rumour; rope is not.',
  'Shrines to climbers who turned back. Snow begins.',
  'Ice teeth. Without crampons the pass says no.',
  'No sky here. A lantern turns fear into information.',
  'The crown. Whatever the mountain wants, it wants it here.',
];
export const GEAR = {
  rope:    { glyph: 'R', name: 'Pilgrim Rope',    blurb: 'Cross the chasm; yank a foe off its wind-up (key 4).' },
  crampons:{ glyph: 'C', name: 'Iron Crampons',   blurb: 'No slipping on scree or ice; kick for 3 on ice.' },
  lantern: { glyph: 'L', name: 'Storm Lantern',   blurb: 'See exact damage; break curse-stones; light the Dark.' },
  salt:    { glyph: 'S', name: 'Blessed Salt',    blurb: 'Beasts flinch: throw to halve a beast for 3 turns.' },
  cloak:   { glyph: 'A', name: 'Ash Cloak',       blurb: 'Warmth holds in the high regions.' },
  pick:    { glyph: 'P', name: 'Summit Pick',     blurb: 'Strike +2, and strikes can interrupt a wind-up.' },
};
export const ENEMIES = {
  hound:  { glyph: 'h', name: 'Crag Hound',   hp: 9,  dmg: 3, lunge: 6, speed: 1, note: 'Lunges after a wind-up. Step aside or brace.' },
  crow:   { glyph: 'c', name: 'Carrion Crow', hp: 6,  dmg: 2, lunge: 4, speed: 1, note: 'Dives from pine cover. Cover cuts its damage.' },
  goat:   { glyph: 'g', name: 'Mad Ibex',     hp: 12, dmg: 4, lunge: 7, speed: 1, note: 'Charges in a straight line. Break the line.' },
  wisp:   { glyph: 'w', name: 'Cold Wisp',    hp: 8,  dmg: 3, lunge: 5, speed: 1, note: 'Drains warmth as well as blood.' },
  keeper: { glyph: 'K', name: 'Stone Keeper', hp: 16, dmg: 5, lunge: 8, speed: 1, note: 'Slow, certain, and very hard to interrupt.' },
  beast:  { glyph: 'B', name: 'THE BEAST',    hp: 30, dmg: 6, lunge: 10, speed: 1, note: 'Salt makes it flinch. Nothing else does.' },
};
export const QUESTS = {
  relic: {
    title: 'Recover the Relic',
    goal: 'Take the Sun Relic from the Summit Crown and carry it back down to the Trailhead.',
    clue: (r) => `Clue: the Relic waits in region 9, ${REGION_NAMES[8]}. The way back will not be the way up.`,
  },
  curse: {
    title: 'Break the Curse',
    goal: 'Shatter the three curse-stones in regions 6, 7 and 8 (a lantern shows their seams), then reach the summit gate.',
    clue: () => 'Clue: three stones hum in regions 6, 7, 8. Lantern-light finds the seam; a strike breaks it.',
  },
  beast: {
    title: 'Drive Out the Beast',
    goal: 'Face THE BEAST in the Summit Crown and drive it from the pass. Blessed salt makes it flinch.',
    clue: () => 'Clue: the Beast dens in region 9. Salt first, courage second, retreat never.',
  },
};
export const EPITAPHS = [
  'The mountain keeps what it catches.',
  'Somewhere below, a bell rings once, for no one.',
  'The pass is changed. So, briefly, were you.',
  'Your rope outlasted you. It usually does.',
];
export const LEGEND = [
  ['@', 'you'], ['+', 'gate up'], ['<', 'gate down'], ['^', 'peak'], ['T', 'pine cover'],
  [',', 'scree: may slip'], ['~', 'meltwater'], ['=', 'bridge'], ['%', 'rockfall'],
  ['?', 'gear cache'], ['&', 'shrine: heal'], ['!', 'clue stone'], ['O', 'quest mark'],
];
