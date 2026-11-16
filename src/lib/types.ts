/** Zentrale Typen der PnP-Speed-Dating-Rotation */

export interface TableDef {
  id: string
  name: string
  capacity: number
}

export interface Player {
  id: string
  nickname: string
  present: boolean
  token: string
}

export interface RoundDef {
  /** Dauer der Runde in Minuten */
  durationMinutes: number
}

/** Zuordnung einer Runde: playerId -> tableId */
export type RoundAssignment = Record<string, string>

export interface QualityReport {
  /** Anzahl Wiederholungsbegegnungen (Paare, die mehr als einmal am selben Tisch sitzen) */
  repeatEncounters: number
  /** Maximale Abweichung der Tischbelegung vom Durchschnitt (pro Runde) */
  maxOccupancyDeviation: number
  /** Liste harter Constraint-Verletzungen – muss leer sein */
  hardViolations: string[]
}

export interface Rotation {
  /** rounds[r] = Zuordnung der Runde r (0-basiert) */
  rounds: RoundAssignment[]
  report: QualityReport
  createdAt: string
}

export interface AdminState {
  version: 1
  /** SHA-256-Hash des Admin-Passcodes, null = noch nicht gesetzt */
  passcodeHash: string | null
  eventName: string
  tables: TableDef[]
  rounds: RoundDef[]
  players: Player[]
  rotation: Rotation | null
  /** 1-basiert; 0 = Veranstaltung noch nicht gestartet */
  currentRound: number
}

/** Veröffentlichte Daten (statische JSON-Dateien) */

export interface PublishedEvent {
  eventName: string
  tables: { name: string }[]
  rounds: { number: number; durationMinutes: number }[]
  currentRound: number
  publishedAt: string
}

export interface PublishedCard {
  nickname: string
  schedule: { round: number; table: string }[]
}

export const DEFAULT_TABLE_NAMES = ['Tisch A', 'Tisch B', 'Tisch C', 'Tisch D', 'Tisch E']
export const DEFAULT_CAPACITY = 5
export const DEFAULT_ROUND_MINUTES = 20

export function defaultAdminState(): AdminState {
  return {
    version: 1,
    passcodeHash: null,
    eventName: 'PnP-Speed-Dating',
    tables: DEFAULT_TABLE_NAMES.map((name, i) => ({
      id: `tisch-${i + 1}`,
      name,
      capacity: DEFAULT_CAPACITY,
    })),
    rounds: [
      { durationMinutes: DEFAULT_ROUND_MINUTES },
      { durationMinutes: DEFAULT_ROUND_MINUTES },
      { durationMinutes: DEFAULT_ROUND_MINUTES },
      { durationMinutes: DEFAULT_ROUND_MINUTES },
      { durationMinutes: DEFAULT_ROUND_MINUTES },
    ],
    players: [],
    rotation: null,
    currentRound: 0,
  }
}
