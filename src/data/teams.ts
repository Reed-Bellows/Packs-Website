export interface Team {
  id: string
  place: string
  name: string
  primary: string
  secondary: string
  /** SVG path for the team mark, drawn in a 24x24 box. */
  mark: string
}

// Every team here is invented. Keep it that way: no real league names, logos or lookalikes.
export const TEAMS = {
  lanterns: {
    id: 'lanterns', place: 'Harbor City', name: 'Lanterns', primary: '#15406b', secondary: '#ffb347',
    mark: 'M9 2h6v2h-2v2h3l2 4v8l-2 4H8l-2-4v-8l2-4h3V4H9zM12 10c-2 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-3-3-6z',
  },
  marshals: {
    id: 'marshals', place: 'Red Mesa', name: 'Marshals', primary: '#a8321f', secondary: '#f3dfb8',
    mark: 'M12 1.500l3 7 7.500.6-5.700 5 1.800 7.400L12 17.500l-6.600 4 1.800-7.400-5.700-5L9 8.500z',
  },
  glaciers: {
    id: 'glaciers', place: 'Northgate', name: 'Glaciers', primary: '#2b7f95', secondary: '#eaf7fa',
    mark: 'M12 2l10 19H2zM12 7l-3 6 2.500-1 1.500 2.500 2-2z',
  },
  riptide: {
    id: 'riptide', place: 'Vista Bay', name: 'Riptide', primary: '#0b6e5f', secondary: '#ff8f70',
    mark: 'M2 16C3 7 10 3 17 5c3 1 5 4 4 7-2-3-6-3-7 0-1 2 1 4 3 4h5v5H2z',
  },
  ironworks: {
    id: 'ironworks', place: 'Copper Ridge', name: 'Ironworks', primary: '#3b3f46', secondary: '#e07a35',
    mark: 'M12 1.500l9 5.250v10.500l-9 5.250-9-5.250V6.750zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  },
  voltage: {
    id: 'voltage', place: 'Stormhaven', name: 'Voltage', primary: '#38307a', secondary: '#e8f04a',
    mark: 'M14 1L4 14h7l-2 9 11-14h-7z',
  },
  pines: {
    id: 'pines', place: 'Timberline', name: 'Pines', primary: '#1f4d2b', secondary: '#e6d3a3',
    mark: 'M12 1l5 7h-3l5 6h-3l5 5h-7v4h-4v-4H3l5-5H5l5-6H7z',
  },
  comets: {
    id: 'comets', place: 'Neon Flats', name: 'Comets', primary: '#8e1f5c', secondary: '#7ef0e0',
    mark: 'M22 2L11.500 8.200A7 7 0 1 0 15.800 12.500zM8 12a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  },
} satisfies Record<string, Team>

export type TeamId = keyof typeof TEAMS
