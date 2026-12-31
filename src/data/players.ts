import type { TeamId } from './teams'

export type Position = 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'DL' | 'LB' | 'CB' | 'S' | 'K'

/** The four stats that matter for each position, in the order stored on a player. */
export const POSITION_STATS: Record<Position, readonly [string, string, string, string]> = {
  QB: ['THR', 'ACC', 'SPD', 'AWR'],
  RB: ['SPD', 'AGI', 'STR', 'CAT'],
  WR: ['SPD', 'CAT', 'RTE', 'AGI'],
  TE: ['CAT', 'BLK', 'STR', 'SPD'],
  OL: ['BLK', 'STR', 'AWR', 'AGI'],
  DL: ['STR', 'RSH', 'TKL', 'SPD'],
  LB: ['TKL', 'COV', 'SPD', 'STR'],
  CB: ['COV', 'SPD', 'AGI', 'TKL'],
  S: ['COV', 'TKL', 'SPD', 'AWR'],
  K: ['PWR', 'ACC', 'AWR', 'SPD'],
}

/** A person in the league. Cards point at players, so one player can have several cards. */
export interface Player {
  id: string
  first: string
  last: string
  number: number
  position: Position
  team: TeamId
  /** Play style: reserved for lineup chemistry. */
  style: string
  overall: number
  stats: readonly [number, number, number, number]
}

const p = (
  id: string, first: string, last: string, number: number, position: Position,
  team: TeamId, style: string, overall: number, stats: Player['stats'],
): Player => ({ id, first, last, number, position, team, style, overall, stats })

/** Typical height (inches) and weight (pounds) ranges by position. */
const BUILD: Record<Position, { height: [number, number]; weight: [number, number] }> = {
  QB: { height: [73, 77], weight: [210, 235] },
  RB: { height: [68, 72], weight: [195, 225] },
  WR: { height: [70, 76], weight: [180, 210] },
  TE: { height: [75, 78], weight: [240, 262] },
  OL: { height: [76, 79], weight: [300, 330] },
  DL: { height: [74, 78], weight: [270, 312] },
  LB: { height: [72, 75], weight: [230, 252] },
  CB: { height: [69, 73], weight: [180, 200] },
  S: { height: [70, 74], weight: [195, 215] },
  K: { height: [70, 74], weight: [180, 210] },
}

/** A number from 0 to 1 that's always the same for the same text. */
function hash(text: string): number {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0) / 4294967296
}

/**
 * A player's height and weight. Worked out from their position, so nobody had to type in
 * 89 of them, and the same every time: stronger players come out heavier.
 */
export function bodyOf(player: Player): { height: number; weight: number } {
  const { height: [hLo, hHi], weight: [wLo, wHi] } = BUILD[player.position]
  const height = hLo + Math.floor(hash(`${player.id}:h`) * (hHi - hLo + 1))
  const s = POSITION_STATS[player.position].indexOf('STR')
  const strength = s >= 0 ? (player.stats[s] - 60) / 40 : hash(`${player.id}:s`)
  const tall = (height - hLo) / Math.max(1, hHi - hLo)
  const mix = Math.min(1, Math.max(0, 0.45 * strength + 0.35 * tall + 0.2 * hash(`${player.id}:w`)))
  return { height, weight: Math.round(wLo + mix * (wHi - wLo)) }
}

export const formatHeight = (inches: number) => `${Math.floor(inches / 12)}' ${inches % 12}"`

/** Players introduced in Series One. */
export const SERIES_ONE_PLAYERS: readonly Player[] = [
  p('crowhurst', 'Dashiell', 'Crowhurst', 7, 'QB', 'voltage', 'Gunslinger', 93, [97, 91, 84, 92]),
  p('okonma', 'Teo', 'Okonma-Reyes', 12, 'QB', 'lanterns', 'Field General', 82, [81, 87, 70, 88]),
  p('vandersloot', 'Mick', 'Vandersloot', 4, 'QB', 'pines', 'Scrambler', 71, [70, 68, 83, 66]),
  p('bramblett', 'Jory', 'Bramblett', 28, 'RB', 'marshals', 'Power', 85, [84, 80, 92, 68]),
  p('quillfeather', 'Zeke', 'Quillfeather', 21, 'RB', 'comets', 'Elusive', 77, [88, 86, 62, 74]),
  p('dunmarrow', 'Ansel', 'Dunmarrow', 33, 'RB', 'ironworks', 'Power', 67, [68, 64, 79, 55]),
  p('lachance', 'Remy', 'Lachancier', 11, 'WR', 'riptide', 'Deep Threat', 94, [98, 92, 90, 95]),
  p('sato', 'Kenzo', 'Satterwhite', 84, 'WR', 'glaciers', 'Route Artist', 83, [82, 88, 91, 80]),
  p('pettibone', 'Cal', 'Pettiborne', 17, 'WR', 'voltage', 'Deep Threat', 74, [89, 69, 67, 78]),
  p('ferro', 'Nico', 'Ferrowick', 80, 'WR', 'pines', 'Possession', 66, [65, 74, 68, 64]),
  p('halvorsen', 'Bo', 'Halvergaard', 88, 'TE', 'glaciers', 'Mauler', 78, [74, 86, 85, 64]),
  p('tuiasina', 'Malo', 'Tuiavaine', 85, 'TE', 'marshals', 'Possession', 69, [76, 65, 72, 66]),
  p('grubb', 'Otis', 'Grubbstone', 72, 'OL', 'ironworks', 'Anchor', 75, [82, 88, 72, 52]),
  p('stonebridge', 'Cassius', 'Stonebraker', 99, 'DL', 'ironworks', 'Pocket Crusher', 90, [95, 93, 88, 76]),
  p('mbeki', 'Tau', 'Mbekwe', 91, 'DL', 'lanterns', 'Run Stuffer', 68, [80, 60, 72, 51]),
  p('rourke', 'Declan', 'Rourkewell', 54, 'LB', 'pines', 'Enforcer', 84, [92, 74, 80, 86]),
  p('ashdown', 'Silas', 'Ashdowne', 50, 'LB', 'riptide', 'Coverage', 65, [66, 72, 70, 60]),
  p('delacroix', 'Ivo', 'Delacourt-Shaw', 24, 'CB', 'comets', 'Lockdown', 89, [94, 92, 91, 66]),
  p('winterbourne', 'Ezra', 'Winterbow', 31, 'S', 'glaciers', 'Ball Hawk', 76, [80, 70, 79, 81]),
  p('pickering', 'Gus', 'Pickerling', 3, 'K', 'lanterns', 'Big Leg', 64, [78, 66, 60, 38]),
  p('ostrander', 'Felix', 'Ostrander', 6, 'K', 'marshals', 'Big Leg', 79, [86, 82, 75, 40]),
  p('thistlewood', 'Corin', 'Thistlewood', 9, 'QB', 'riptide', 'Field General', 77, [75, 82, 66, 83]),
  p('marchbrook', 'Enzo', 'Marchbrook', 26, 'RB', 'lanterns', 'Elusive', 84, [91, 90, 66, 79]),
  p('odurante', 'Kwesi', 'Odurante', 34, 'RB', 'glaciers', 'Power', 70, [69, 66, 82, 58]),
  p('falconbury', 'Tripp', 'Falconbury', 81, 'WR', 'marshals', 'Deep Threat', 86, [95, 83, 80, 86]),
  p('iwalahu', 'Keoni', 'Iwalahu', 13, 'WR', 'comets', 'Route Artist', 76, [74, 78, 84, 75]),
  p('spragley', 'Dell', 'Spragley', 19, 'WR', 'lanterns', 'Possession', 68, [64, 77, 70, 63]),
  p('broadmere', 'Hank', 'Broadmere', 87, 'TE', 'ironworks', 'Mauler', 72, [65, 80, 81, 58]),
  p('kowalenth', 'Anton', 'Kowalenth', 64, 'OL', 'voltage', 'Anchor', 83, [88, 90, 81, 60]),
  p('maddoxon', 'Lyle', 'Maddoxon', 70, 'OL', 'riptide', 'Road Grader', 71, [75, 84, 64, 55]),
  p('bellwether', 'Rufus', 'Bellwether', 77, 'OL', 'pines', 'Anchor', 78, [84, 86, 78, 54]),
  p('gravestock', 'Knox', 'Gravestock', 97, 'DL', 'marshals', 'Pocket Crusher', 94, [96, 98, 90, 82]),
  p('zielonbeck', 'Pavel', 'Zielonbeck', 93, 'DL', 'comets', 'Run Stuffer', 75, [86, 66, 81, 57]),
  p('haskinford', 'Monty', 'Haskinford', 90, 'DL', 'pines', 'Pocket Crusher', 66, [70, 71, 64, 62]),
  p('santavelli', 'Rocco', 'Santavelli', 52, 'LB', 'voltage', 'Enforcer', 90, [96, 81, 87, 92]),
  p('tanabori', 'Riku', 'Tanabori', 58, 'LB', 'lanterns', 'Coverage', 77, [75, 84, 82, 68]),
  p('whitlocke', 'Jeb', 'Whitlocke', 44, 'LB', 'marshals', 'Enforcer', 69, [77, 58, 66, 75]),
  p('abaranta', 'Chidi', 'Abaranta', 22, 'CB', 'ironworks', 'Lockdown', 85, [90, 88, 87, 63]),
  p('fairwen', 'Lark', 'Fairwen', 29, 'CB', 'voltage', 'Press', 67, [68, 74, 69, 57]),
  p('corriganne', 'Finn', 'Corriganne', 36, 'S', 'riptide', 'Enforcer', 79, [74, 88, 78, 77]),
  p('novachend', 'Milo', 'Novachend', 40, 'S', 'pines', 'Ball Hawk', 65, [69, 60, 71, 62]),
  // Bosses: 98 and up, High Stakes packs only.
  p('vexmoor', 'Dorian', 'Vexmoor', 1, 'QB', 'comets', 'Gunslinger', 99, [99, 98, 90, 99]),
  p('thornefield', 'Ajax', 'Thornefield', 92, 'DL', 'riptide', 'Pocket Crusher', 98, [99, 99, 96, 88]),
  p('swiftwater', 'Jericho', 'Swiftwater', 18, 'WR', 'ironworks', 'Deep Threat', 98, [99, 97, 95, 98]),
]

/** Players introduced in Frozen Field. */
export const FROZEN_FIELD_PLAYERS: readonly Player[] = [
  p('solbergson', 'Leif', 'Solbergson', 10, 'QB', 'glaciers', 'Gunslinger', 95, [98, 93, 81, 96]),
  p('pemberwick', 'Archie', 'Pemberwick', 5, 'QB', 'ironworks', 'Scrambler', 73, [71, 69, 85, 68]),
  p('lindqvarn', 'Nils', 'Lindqvarn', 23, 'RB', 'pines', 'Power', 88, [86, 82, 95, 71]),
  p('baptistin', 'Jules', 'Baptistin', 30, 'RB', 'riptide', 'Elusive', 75, [85, 84, 61, 72]),
  p('frostvik', 'Soren', 'Frostvik', 14, 'WR', 'comets', 'Deep Threat', 91, [97, 89, 86, 91]),
  p('hollowick', 'Dez', 'Hollowick', 82, 'WR', 'marshals', 'Possession', 70, [66, 79, 72, 65]),
  p('ogleby', 'Quinn', 'Ogleby', 15, 'WR', 'glaciers', 'Route Artist', 79, [77, 81, 87, 76]),
  p('karhula', 'Timo', 'Karhula', 89, 'TE', 'lanterns', 'Possession', 84, [91, 78, 80, 75]),
  p('stubbington', 'Walt', 'Stubbington', 86, 'TE', 'comets', 'Mauler', 67, [60, 76, 77, 54]),
  p('brandvoll', 'Gunnar', 'Brandvoll', 76, 'OL', 'glaciers', 'Road Grader', 89, [93, 97, 85, 66]),
  p('peckworth', 'Amos', 'Peckworth', 66, 'OL', 'ironworks', 'Anchor', 69, [74, 79, 68, 49]),
  p('volkarov', 'Dmitri', 'Volkarov', 95, 'DL', 'riptide', 'Run Stuffer', 78, [89, 69, 84, 58]),
  p('tuttlesby', 'Boone', 'Tuttlesby', 96, 'DL', 'voltage', 'Pocket Crusher', 72, [76, 78, 69, 66]),
  p('eriksholm', 'Magnus', 'Eriksholm', 55, 'LB', 'ironworks', 'Enforcer', 93, [98, 85, 88, 95]),
  p('drayburn', 'Colt', 'Drayburn', 51, 'LB', 'pines', 'Coverage', 76, [74, 83, 80, 69]),
  p('snowmere', 'Percy', 'Snowmere', 25, 'CB', 'voltage', 'Press', 83, [86, 87, 84, 70]),
  p('lapointeau', 'Luc', 'Lapointeau', 27, 'CB', 'lanterns', 'Lockdown', 71, [76, 77, 72, 52]),
  p('winsmoor', 'Theo', 'Winsmoor', 42, 'S', 'marshals', 'Ball Hawk', 86, [92, 77, 86, 88]),
  p('hailstrom', 'Gabe', 'Hailstrom', 32, 'S', 'comets', 'Enforcer', 77, [71, 87, 76, 74]),
  p('icenhaur', 'Otto', 'Icenhaur', 2, 'K', 'glaciers', 'Ice Veins', 68, [72, 80, 76, 35]),
  // Bosses: 98 and up, High Stakes packs only.
  p('stormvald', 'Ragnar', 'Stormvald', 20, 'RB', 'voltage', 'Power', 98, [95, 94, 99, 90]),
  p('hrimstad', 'Valko', 'Hrimstad', 21, 'CB', 'pines', 'Lockdown', 99, [99, 99, 98, 90]),
]

/**
 * Players introduced in Molten. Its stars sit at the spots the earlier sets left short:
 * tight end, offensive line, linebacker, safety, kicker and a second receiver.
 */
export const MOLTEN_PLAYERS: readonly Player[] = [
  p('vulkanis', 'Brandt', 'Vulkanis', 85, 'TE', 'comets', 'Mauler', 96, [94, 97, 95, 84]),
  p('pyrewood', 'Jace', 'Pyrewood', 1, 'WR', 'lanterns', 'Deep Threat', 96, [98, 95, 94, 96]),
  p('obsidiak', 'Tor', 'Obsidiak', 64, 'OL', 'pines', 'Anchor', 96, [98, 97, 94, 70]),
  p('calderwood', 'Mateo', 'Calderwood', 52, 'LB', 'riptide', 'Enforcer', 95, [97, 92, 91, 96]),
  p('ashwell', 'Desmond', 'Ashwell', 31, 'S', 'voltage', 'Ball Hawk', 95, [97, 92, 95, 94]),
  p('scorchfield', 'Nils', 'Scorchfield', 3, 'K', 'glaciers', 'Big Leg', 95, [98, 96, 90, 45]),
  p('ashcombe', 'Wes', 'Ashcombe', 10, 'QB', 'ironworks', 'Gunslinger', 91, [95, 90, 80, 90]),
  p('slagmore', 'Hector', 'Slagmore', 97, 'DL', 'comets', 'Pocket Crusher', 90, [92, 94, 88, 80]),
  p('kilnsworth', 'Dario', 'Kilnsworth', 33, 'RB', 'marshals', 'Elusive', 86, [92, 91, 80, 82]),
  p('hotchkin', 'Pell', 'Hotchkin', 9, 'K', 'voltage', 'Big Leg', 85, [90, 86, 80, 42]),
  p('sulfaro', 'Lio', 'Sulfaro', 23, 'CB', 'lanterns', 'Press', 84, [87, 88, 85, 72]),
  p('flintrock', 'Cal', 'Flintrock', 81, 'TE', 'riptide', 'Possession', 83, [86, 80, 82, 78]),
  p('smeltzer', 'Gus', 'Smeltzer', 66, 'OL', 'marshals', 'Anchor', 80, [84, 86, 76, 60]),
  p('cinderby', 'Remy', 'Cinderby', 17, 'WR', 'pines', 'Route Artist', 79, [83, 80, 84, 81]),
  p('charwell', 'Otis', 'Charwell', 38, 'S', 'comets', 'Enforcer', 77, [76, 82, 79, 75]),
  p('bellowes', 'Ike', 'Bellowes', 14, 'QB', 'voltage', 'Scrambler', 75, [76, 74, 88, 72]),
  p('emberton', 'Tad', 'Emberton', 84, 'WR', 'riptide', 'Possession', 71, [72, 76, 70, 68]),
  p('scorio', 'Abe', 'Scorio', 92, 'DL', 'lanterns', 'Run Stuffer', 70, [76, 66, 72, 60]),
  p('tephra', 'Nico', 'Tephra', 30, 'RB', 'glaciers', 'Power', 68, [70, 66, 74, 60]),
  p('pumiceau', 'Lou', 'Pumiceau', 47, 'LB', 'glaciers', 'Coverage', 66, [64, 70, 68, 62]),
  // Bosses
  p('forgeheart', 'Ignatius', 'Forgeheart', 70, 'OL', 'ironworks', 'Road Grader', 98, [99, 99, 96, 74]),
  p('cindervane', 'Rook', 'Cindervane', 50, 'LB', 'marshals', 'Enforcer', 99, [99, 97, 95, 98]),
]

export const PLAYERS: readonly Player[] = [...SERIES_ONE_PLAYERS, ...FROZEN_FIELD_PLAYERS, ...MOLTEN_PLAYERS]
