import type { Connection, ConnectionSource } from '../types'

/** Display names of the places meetings can come from (see the questionnaire's second question). */
export const SOURCE_NAMES: Record<ConnectionSource, string> = {
  google: 'Google Calendar',
  readai: 'Read AI',
  fireflies: 'Fireflies.ai',
  granola: 'Granola',
  otter: 'Otter.ai',
  api: 'Another tool, by API',
}

export const connectionLabel = (c: Connection) => (c.source === 'api' ? `API${c.tool ? ` (${c.tool})` : ''}` : SOURCE_NAMES[c.source])
