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

export const PLAYERS: readonly Player[] = [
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
]
