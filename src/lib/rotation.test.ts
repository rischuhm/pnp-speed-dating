import { describe, expect, it } from 'vitest'
import {
  RotationError,
  buildQualityReport,
  checkHardConstraints,
  computeRotation,
} from './rotation'
import type { TableDef } from './types'

function makePlayers(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `spieler-${i + 1}`)
}

function makeTables(specs: [string, number][]): TableDef[] {
  return specs.map(([name, capacity], i) => ({ id: `tisch-${i + 1}`, name, capacity }))
}

const OPTS = { seed: 42, timeBoxMs: 2500 }

describe('computeRotation', () => {
  it('25 Spieler / 5 Tische (Kap. 5) / 5 Runden: harte Constraints erfüllt', () => {
    const players = makePlayers(25)
    const tables = makeTables([
      ['Tisch A', 5],
      ['Tisch B', 5],
      ['Tisch C', 5],
      ['Tisch D', 5],
      ['Tisch E', 5],
    ])
    const result = computeRotation({ playerIds: players, tables, roundCount: 5, ...OPTS })

    expect(result.rounds).toHaveLength(5)
    // Harte Verletzungen müssen 0 sein
    expect(result.report.hardViolations).toHaveLength(0)
    expect(checkHardConstraints(result.rounds, tables)).toHaveLength(0)

    // Jeder Spieler in jeder Runde genau einmal
    for (const round of result.rounds) {
      expect(Object.keys(round).sort()).toEqual(players.slice().sort())
    }
    // Jeder Spieler besucht jeden Tisch maximal einmal
    for (const p of players) {
      const seen = result.rounds.map((r) => r[p])
      expect(new Set(seen).size).toBe(5)
    }
    // Kapazität nie überschritten
    for (const round of result.rounds) {
      const occ = new Map<string, number>()
      for (const t of Object.values(round)) occ.set(t, (occ.get(t) ?? 0) + 1)
      for (const [tid, c] of occ) {
        const cap = tables.find((t) => t.id === tid)!.capacity
        expect(c).toBeLessThanOrEqual(cap)
      }
    }
    // Wiederholungen: Für 25 Spieler auf 5 Tischen à 5 Plätzen und 5 Runden
    // ist 0 Wiederholungen kombinatorisch UNMÖGLICH (25 Tischfolgen = Permutationen
    // von 5 Tischen mit paarweise ≤1 Übereinstimmung wären nötig; die maximale
    // Größe eines solchen Permutationscodes A(5,4) ist 20 < 25). Empirisches
    // Optimum liegt bei ~20–30; die Schranke 40 sichert die Qualität ab.
    expect(result.report.repeatEncounters).toBeLessThanOrEqual(40)
  })

  it('20 Spieler / 5 Tische / 4 Runden: Wiederholungen nahe 0 erreichbar', () => {
    const players = makePlayers(20)
    const tables = makeTables([
      ['Tisch A', 5],
      ['Tisch B', 5],
      ['Tisch C', 5],
      ['Tisch D', 5],
      ['Tisch E', 5],
    ])
    const result = computeRotation({ playerIds: players, tables, roundCount: 4, ...OPTS })
    expect(result.report.hardViolations).toHaveLength(0)
    expect(result.report.repeatEncounters).toBeLessThanOrEqual(2)
  })

  it('ungerader Fall: 17 Spieler / 4 Tische (5,4,4,4) / 3 Runden', () => {
    const players = makePlayers(17)
    const tables = makeTables([
      ['Tisch A', 5],
      ['Tisch B', 4],
      ['Tisch C', 4],
      ['Tisch D', 4],
    ])
    const result = computeRotation({ playerIds: players, tables, roundCount: 3, ...OPTS })
    expect(result.report.hardViolations).toHaveLength(0)
    expect(result.rounds).toHaveLength(3)
    for (const p of players) {
      const seen = result.rounds.map((r) => r[p])
      expect(new Set(seen).size).toBe(3)
    }
    // Empirisches Optimum für diese Konstellation liegt bei ~12
    // (unabhängig per Zufallsstichproben verifiziert).
    expect(result.report.repeatEncounters).toBeLessThanOrEqual(15)
  })

  it('unmachbar: mehr Spieler als Gesamtkapazität', () => {
    const players = makePlayers(21)
    const tables = makeTables([
      ['Tisch A', 5],
      ['Tisch B', 5],
      ['Tisch C', 5],
      ['Tisch D', 5],
    ])
    expect(() =>
      computeRotation({ playerIds: players, tables, roundCount: 3, ...OPTS }),
    ).toThrow(RotationError)
    expect(() =>
      computeRotation({ playerIds: players, tables, roundCount: 3, ...OPTS }),
    ).toThrow(/21 Spieler/)
  })

  it('unmachbar: mehr Runden als Tische', () => {
    const players = makePlayers(8)
    const tables = makeTables([
      ['Tisch A', 4],
      ['Tisch B', 4],
    ])
    expect(() =>
      computeRotation({ playerIds: players, tables, roundCount: 3, ...OPTS }),
    ).toThrow(/3 Runden/)
  })

  it('unmachbar: Kapazität < 1', () => {
    const players = makePlayers(4)
    const tables = makeTables([
      ['Tisch A', 0],
      ['Tisch B', 5],
    ])
    expect(() =>
      computeRotation({ playerIds: players, tables, roundCount: 2, ...OPTS }),
    ).toThrow(/Kapazität/)
  })

  it('gesperrte Runden bleiben unverändert und werden berücksichtigt', () => {
    const players = makePlayers(10)
    const tables = makeTables([
      ['Tisch A', 5],
      ['Tisch B', 5],
      ['Tisch C', 5],
    ])
    const first = computeRotation({ playerIds: players, tables, roundCount: 3, ...OPTS })
    const locked = [first.rounds[0]]
    const second = computeRotation({
      playerIds: players,
      tables,
      roundCount: 3,
      lockedRounds: locked,
      ...OPTS,
    })
    // Gesperrte Runde identisch übernommen
    expect(second.rounds[0]).toEqual(locked[0])
    // Kein Spieler besucht einen Tisch aus Runde 1 erneut
    for (const p of players) {
      const seen = second.rounds.map((r) => r[p])
      expect(new Set(seen).size).toBe(3)
    }
    expect(second.report.hardViolations).toHaveLength(0)
  })

  it('Seed macht Ergebnis reproduzierbar', () => {
    const players = makePlayers(12)
    const tables = makeTables([
      ['Tisch A', 4],
      ['Tisch B', 4],
      ['Tisch C', 4],
    ])
    const a = computeRotation({ playerIds: players, tables, roundCount: 3, seed: 7, timeBoxMs: 300 })
    const b = computeRotation({ playerIds: players, tables, roundCount: 3, seed: 7, timeBoxMs: 300 })
    expect(a.rounds).toEqual(b.rounds)
  })

  it('buildQualityReport zählt Wiederholungsbegegnungen korrekt', () => {
    const players = makePlayers(4)
    const tables = makeTables([
      ['Tisch A', 4],
      ['Tisch B', 4],
    ])
    // Beide Paare wiederholen sich in Runde 2 -> 2 Wiederholungen,
    // außerdem verletzt es Constraint 2 (Tisch doppelt besucht)
    const rounds = [
      { 'spieler-1': 'tisch-1', 'spieler-2': 'tisch-1', 'spieler-3': 'tisch-2', 'spieler-4': 'tisch-2' },
      { 'spieler-1': 'tisch-1', 'spieler-2': 'tisch-1', 'spieler-3': 'tisch-2', 'spieler-4': 'tisch-2' },
    ]
    const report = buildQualityReport(rounds, tables, players)
    expect(report.repeatEncounters).toBe(2)
    expect(report.hardViolations.length).toBeGreaterThan(0)
  })
})
