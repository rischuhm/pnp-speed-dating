import type { QualityReport, RoundAssignment, TableDef } from './types'

/**
 * Rotationsalgorithmus für das PnP-Speed-Dating (World-Café-Rotation).
 *
 * Harte Constraints (Priorität):
 *  1. Jeder Spieler sitzt pro Runde an genau einem Tisch.
 *  2. Jeder Spieler besucht jeden Tisch maximal einmal über alle Runden
 *     (gesperrte Vergangenheits-Runden eingerechnet).
 *  3. Tischkapazität wird nie überschritten.
 * Weiche Ziele:
 *  4. Tische gleichmäßig besetzen.
 *  5. Wiederholungsbegegnungen minimieren.
 *
 * Verfahren: mehrere Random-Restarts; pro Restart rundenweise randomisierte
 * bipartite Zuordnung (Spieler -> freie Tischplätze) über Augmenting-Paths
 * mit Backtracking; danach Hill-Climbing mit Swap-Moves innerhalb einer Runde.
 * Time-Box ca. 3 s; bestes Ergebnis gewinnt. Optionaler Seed für
 * Reproduzierbarkeit.
 */

export interface RotationInput {
  /** IDs der anwesenden Spieler */
  playerIds: string[]
  tables: TableDef[]
  roundCount: number
  /**
   * Gesperrte Zuordnungen vergangener Runden (Index = Runde, 0-basiert).
   * Diese Runden werden nicht verändert, aber für Constraint 2 berücksichtigt.
   */
  lockedRounds?: RoundAssignment[]
  seed?: number
  timeBoxMs?: number
}

export interface RotationOutput {
  /** Alle Runden: gesperrte zuerst, dann die neu berechneten */
  rounds: RoundAssignment[]
  report: QualityReport
}

export class RotationError extends Error {}

// ---------- Seeded RNG (mulberry32) ----------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---------- Validierung ----------

function validate(input: RotationInput): void {
  const { playerIds, tables, roundCount, lockedRounds = [] } = input
  if (playerIds.length === 0) {
    throw new RotationError('Es sind keine anwesenden Spieler eingetragen.')
  }
  if (tables.length === 0) {
    throw new RotationError('Es sind keine Tische definiert.')
  }
  for (const t of tables) {
    if (!Number.isInteger(t.capacity) || t.capacity < 1) {
      throw new RotationError(
        `Der Tisch „${t.name}" hat eine ungültige Kapazität (${t.capacity}). Sie muss mindestens 1 betragen.`,
      )
    }
  }
  const totalCapacity = tables.reduce((s, t) => s + t.capacity, 0)
  if (playerIds.length > totalCapacity) {
    throw new RotationError(
      `Es sind ${playerIds.length} Spieler anwesend, aber alle Tische zusammen bieten nur ${totalCapacity} Plätze. Bitte Kapazitäten erhöhen oder Spieler abmelden.`,
    )
  }
  if (!Number.isInteger(roundCount) || roundCount < 1) {
    throw new RotationError('Die Rundenzahl muss mindestens 1 betragen.')
  }
  if (roundCount > tables.length) {
    throw new RotationError(
      `Es sind ${roundCount} Runden geplant, aber nur ${tables.length} Tische vorhanden. Jeder Spieler kann jeden Tisch nur einmal besuchen – bitte Rundenzahl senken oder Tische hinzufügen.`,
    )
  }
  if (lockedRounds.length >= roundCount) {
    throw new RotationError(
      'Alle Runden sind bereits gesperrt – es gibt keine zukünftige Runde zum Neuberechnen.',
    )
  }
  const tableIds = new Set(tables.map((t) => t.id))
  const playerSet = new Set(playerIds)
  lockedRounds.forEach((round, r) => {
    for (const [pid, tid] of Object.entries(round)) {
      if (!playerSet.has(pid)) {
        throw new RotationError(
          `Die gesperrte Runde ${r + 1} enthält eine unbekannte Spieler-ID. Bitte Daten prüfen.`,
        )
      }
      if (!tableIds.has(tid)) {
        throw new RotationError(
          `Die gesperrte Runde ${r + 1} enthält eine unbekannte Tisch-ID. Bitte Daten prüfen.`,
        )
      }
    }
  })
  // Hard-Constraint-Prüfung der gesperrten Runden
  const violations = checkHardConstraints(lockedRounds, tables)
  if (violations.length > 0) {
    throw new RotationError(
      `Die gesperrten Runden verletzen harte Regeln: ${violations[0]}`,
    )
  }
}

// ---------- Constraint-Prüfung & Qualitätsreport ----------

export function checkHardConstraints(
  rounds: RoundAssignment[],
  tables: TableDef[],
): string[] {
  const violations: string[] = []
  const cap = new Map(tables.map((t) => [t.id, t.capacity]))
  const tname = new Map(tables.map((t) => [t.id, t.name]))
  const visited = new Map<string, Set<string>>() // playerId -> tableIds

  rounds.forEach((round, r) => {
    const occ = new Map<string, number>()
    for (const [pid, tid] of Object.entries(round)) {
      occ.set(tid, (occ.get(tid) ?? 0) + 1)
      if ((occ.get(tid) ?? 0) > (cap.get(tid) ?? 0)) {
        violations.push(
          `Runde ${r + 1}: Kapazität von „${tname.get(tid) ?? tid}" überschritten.`,
        )
      }
      const v = visited.get(pid) ?? new Set<string>()
      if (v.has(tid)) {
        violations.push(
          `Spieler ${pid} besucht „${tname.get(tid) ?? tid}" mehrfach (Runde ${r + 1}).`,
        )
      }
      v.add(tid)
      visited.set(pid, v)
    }
  })
  return violations
}

export function buildQualityReport(
  rounds: RoundAssignment[],
  tables: TableDef[],
  playerIds: string[],
): QualityReport {
  const hardViolations = checkHardConstraints(rounds, tables)

  // Wiederholungsbegegnungen: Paare, die mehr als einmal am selben Tisch sitzen
  const pairCount = new Map<string, number>()
  for (const round of rounds) {
    const byTable = new Map<string, string[]>()
    for (const [pid, tid] of Object.entries(round)) {
      const arr = byTable.get(tid) ?? []
      arr.push(pid)
      byTable.set(tid, arr)
    }
    for (const group of byTable.values()) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const key = group[i] < group[j] ? `${group[i]}|${group[j]}` : `${group[j]}|${group[i]}`
          pairCount.set(key, (pairCount.get(key) ?? 0) + 1)
        }
      }
    }
  }
  let repeatEncounters = 0
  for (const c of pairCount.values()) {
    if (c > 1) repeatEncounters += c - 1
  }

  // Belegungsabweichung
  let maxOccupancyDeviation = 0
  const avg = playerIds.length / tables.length
  for (const round of rounds) {
    const occ = new Map<string, number>()
    for (const tid of Object.values(round)) occ.set(tid, (occ.get(tid) ?? 0) + 1)
    for (const t of tables) {
      const dev = Math.abs((occ.get(t.id) ?? 0) - avg)
      if (dev > maxOccupancyDeviation) maxOccupancyDeviation = dev
    }
  }

  return { repeatEncounters, maxOccupancyDeviation, hardViolations }
}

// ---------- Konstruktion: bipartite Zuordnung pro Runde ----------

interface SolveContext {
  playerIds: string[]
  tables: TableDef[]
  slots: { tableIndex: number }[] // jeder Tischplatz ein Slot
  visited: boolean[][] // [playerIndex][tableIndex]
}

/**
 * Findet für eine Runde eine vollständige Zuordnung per randomisiert-greedy
 * Konstruktion mit Repair: Jeder Spieler wird auf einen noch nicht besuchten
 * Tisch mit freier Kapazität gesetzt; unter den Kandidaten wird derjenige
 * gewählt, der die wenigsten neuen Wiederholungsbegegnungen erzeugt.
 * Bei voller Blockade versucht ein Repair-Schritt, einen bereits platzierten
 * Spieler umzusetzen (Backtracking). Gibt null zurück, wenn nichts klappt.
 */
function assignRound(
  ctx: SolveContext,
  rng: () => number,
  metCount: number[][],
): number[] | null {
  const { playerIds, tables, visited } = ctx
  const n = playerIds.length
  const caps = tables.map((t) => t.capacity)
  const occ = new Array<number>(tables.length).fill(0)
  const seat = new Array<number>(n).fill(-1) // playerIndex -> tableIndex
  const atTable: number[][] = tables.map(() => []) // tableIndex -> playerIndices

  const addedRepeats = (p: number, ti: number): number => {
    let c = 0
    for (const q of atTable[ti]) c += metCount[p][q]
    return c
  }

  const feasibleTables = (p: number, requireFree: boolean): number[] =>
    tables
      .map((_, ti) => ti)
      .filter((ti) => !visited[p][ti] && (!requireFree || occ[ti] < caps[ti]))

  const pickMin = (p: number, candidates: number[]): number => {
    let bestScore = Infinity
    let best: number[] = []
    for (const ti of candidates) {
      const sc = addedRepeats(p, ti)
      if (sc < bestScore) {
        bestScore = sc
        best = [ti]
      } else if (sc === bestScore) {
        best.push(ti)
      }
    }
    return best[Math.floor(rng() * best.length)]
  }

  const placePlayer = (p: number, ti: number) => {
    seat[p] = ti
    occ[ti]++
    atTable[ti].push(p)
  }
  const unplacePlayer = (p: number) => {
    const ti = seat[p]
    seat[p] = -1
    occ[ti]--
    atTable[ti].splice(atTable[ti].indexOf(p), 1)
  }

  for (const p of shuffled(playerIds.map((_, i) => i), rng)) {
    const free = feasibleTables(p, true)
    if (free.length > 0) {
      placePlayer(p, pickMin(p, free))
      continue
    }
    // Repair: alle für p erlaubten Tische sind voll. Suche einen Tisch ta
    // (für p erlaubt), dessen Besetzer q auf einen freien, für q erlaubten
    // Tisch umziehen kann. Wähle die Variante mit den wenigsten Wiederholungen.
    const options = feasibleTables(p, false)
    let bestGain = Infinity
    let bestMove: { ta: number; q: number; tb: number } | null = null
    for (const ta of shuffled(options, rng)) {
      for (const q of shuffled(atTable[ta].slice(), rng)) {
        const targets = feasibleTables(q, true)
        for (const tb of targets) {
          const gain = addedRepeats(p, ta) + addedRepeats(q, tb) - addedRepeats(q, ta)
          if (gain < bestGain) {
            bestGain = gain
            bestMove = { ta, q, tb }
          }
        }
      }
    }
    if (!bestMove) return null
    unplacePlayer(bestMove.q)
    placePlayer(bestMove.q, bestMove.tb)
    placePlayer(p, bestMove.ta)
  }
  return seat
}

// ---------- Simulated Annealing mit inkrementellem Scoring ----------

/**
 * Strafterm-Gewichte. Tisch-Mehrfachbesuche sind teuer, aber überquerbar,
 * damit Tausch-Moves immer möglich sind und der Suchraum zusammenhängend
 * bleibt; am Ende zählt nur der beste verletzungsfreie Zustand.
 */
const VIOLATION_WEIGHT = 40
const REPEAT_WEIGHT = 10

/** Interne SA-Parameter (für Tests/Tuning überschreibbar) */
export const SA_TUNING = { T0: 150, Tend: 0.5 }

interface WorkingState {
  /** assignments[r][playerIndex] = tableIndex (nur neu berechnete Runden) */
  assignments: number[][]
  /** Besuchszähler inkl. gesperrter Runden: [playerIndex][tableIndex] -> Anzahl */
  visitCount: number[][]
  /** Paar-Begegnungszähler inkl. gesperrter Runden (flach, n*n) */
  pairCount: Uint16Array
  /** Summe aller Wiederholungsbegegnungen: Σ max(0, pairCount-1) */
  repeatsTotal: number
  /** Summe aller Mehrfachbesuche: Σ max(0, visitCount-1) */
  violationsTotal: number
  /** Belegung pro neuer Runde und Tisch: occ[r][tableIndex] */
  occ: number[][]
  /** Summe der Belegungsabweichungen über alle neuen Runden/Tische */
  devTotal: number
  /** Ziel-Belegung pro Tisch (Spieler / Tische) */
  avgOcc: number
}

/** f(v) = max(0, v-1): Beitrag eines Zählers zur jeweiligen Strafsumme */
const excess = (v: number): number => (v > 1 ? v - 1 : 0)

function initWorkingState(
  assignments: number[][],
  lockedRounds: RoundAssignment[],
  tables: TableDef[],
  playerIds: string[],
  playerIndexById: Map<string, number>,
  tableIndexById: Map<string, number>,
): WorkingState {
  const n = playerIds.length
  const T = tables.length
  const pairCount = new Uint16Array(n * n)
  const visitCount: number[][] = playerIds.map(() => tables.map(() => 0))
  const occ: number[][] = assignments.map(() => tables.map(() => 0))

  for (const round of lockedRounds) {
    const byTable = new Map<number, number[]>()
    for (const [pid, tid] of Object.entries(round)) {
      const pi = playerIndexById.get(pid)!
      const ti = tableIndexById.get(tid)!
      visitCount[pi][ti]++
      const arr = byTable.get(ti) ?? []
      arr.push(pi)
      byTable.set(ti, arr)
    }
    for (const group of byTable.values()) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          pairCount[group[i] * n + group[j]]++
          pairCount[group[j] * n + group[i]]++
        }
      }
    }
  }
  assignments.forEach((row, r) => {
    row.forEach((ti, pi) => {
      visitCount[pi][ti]++
      occ[r][ti]++
    })
    const byTable = new Map<number, number[]>()
    row.forEach((ti, pi) => {
      const arr = byTable.get(ti) ?? []
      arr.push(pi)
      byTable.set(ti, arr)
    })
    for (const group of byTable.values()) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          pairCount[group[i] * n + group[j]]++
          pairCount[group[j] * n + group[i]]++
        }
      }
    }
  })

  let repeatsTotal = 0
  for (let p = 0; p < n; p++) {
    for (let q = p + 1; q < n; q++) {
      repeatsTotal += excess(pairCount[p * n + q])
    }
  }
  let violationsTotal = 0
  for (let p = 0; p < n; p++) {
    for (let t = 0; t < T; t++) {
      violationsTotal += excess(visitCount[p][t])
    }
  }
  const avgOcc = n / T
  let devTotal = 0
  for (const row of occ) {
    for (let t = 0; t < T; t++) devTotal += Math.abs(row[t] - avgOcc)
  }
  return {
    assignments,
    visitCount,
    pairCount,
    repeatsTotal,
    violationsTotal,
    occ,
    devTotal,
    avgOcc,
  }
}

function totalScore(st: WorkingState): number {
  return (
    st.violationsTotal * VIOLATION_WEIGHT +
    st.repeatsTotal * REPEAT_WEIGHT +
    st.devTotal
  )
}

/**
 * Simulated Annealing über konfliktgesteuerte Tausch-, Zeilen-Swap- und
 * Verschiebe-Moves. Iterationsbasiert (deterministisch bei gesetztem Seed),
 * merkt sich den besten verletzungsfreien Zustand und stellt ihn am Ende
 * wieder her. Konfliktpaare werden inkrementell mitgeführt, damit gezielte
 * Reparatur-Moves in jeder Iteration verfügbar sind.
 */
function hillClimb(
  st: WorkingState,
  nPlayers: number,
  nTables: number,
  rng: () => number,
  deadline: number | null,
  maxIter: number,
): void {
  const { assignments, pairCount, visitCount, occ } = st
  const n = nPlayers
  const newRounds = assignments.length

  // Konfliktverfolgung: repPartners[p] = Anzahl Partner q mit pairCount[p][q] >= 2
  const repPartners = new Array<number>(n).fill(0)
  for (let p = 0; p < n; p++) {
    for (let q = 0; q < n; q++) {
      if (p !== q && pairCount[p * n + q] >= 2) repPartners[p]++
    }
  }
  let conflictedPlayers = repPartners.filter((c) => c > 0).length

  /** Aktualisiert pairCount und Konfliktzähler für das Paar (p, q). */
  const bumpPair = (p: number, q: number, delta: 1 | -1): void => {
    const k = p * n + q
    const before = pairCount[k]
    const after = before + delta
    pairCount[k] = after
    pairCount[q * n + p] = after
    if (before < 2 && after >= 2) {
      if (repPartners[p]++ === 0) conflictedPlayers++
      if (repPartners[q]++ === 0) conflictedPlayers++
    } else if (before >= 2 && after < 2) {
      if (--repPartners[p] === 0) conflictedPlayers--
      if (--repPartners[q] === 0) conflictedPlayers--
    }
  }

  let currentScore = totalScore(st)
  let bestFeasibleRepeats = st.violationsTotal === 0 ? st.repeatsTotal : Infinity
  let bestFeasibleDev = st.violationsTotal === 0 ? st.devTotal : Infinity
  let bestAssignments =
    st.violationsTotal === 0 ? assignments.map((row) => row.slice()) : null
  const T0 = SA_TUNING.T0
  const Tend = SA_TUNING.Tend

  /** Tausch von a und c in Runde r (a: ta -> tc, c: tc -> ta).
   *  Selbstinvers: erneuter Aufruf macht ihn rückgängig. */
  const applySwap = (r: number, a: number, c: number): number => {
    const row = assignments[r]
    const ta = row[a]
    const tc = row[c]
    let dRep = 0
    let dViol = 0
    const na = a * n
    const nc = c * n
    for (let x = 0; x < n; x++) {
      if (x === a || x === c) continue
      if (row[x] === ta) {
        // a verlässt ta / c kommt zu ta
        dRep -= excess(pairCount[na + x]) - excess(pairCount[na + x] - 1)
        bumpPair(a, x, -1)
        dRep += excess(pairCount[nc + x] + 1) - excess(pairCount[nc + x])
        bumpPair(c, x, 1)
      } else if (row[x] === tc) {
        // a kommt zu tc / c verlässt tc
        dRep += excess(pairCount[na + x] + 1) - excess(pairCount[na + x])
        bumpPair(a, x, 1)
        dRep -= excess(pairCount[nc + x]) - excess(pairCount[nc + x] - 1)
        bumpPair(c, x, -1)
      }
    }
    // Besuchszähler
    dViol -= excess(visitCount[a][ta]) - excess(visitCount[a][ta] - 1)
    visitCount[a][ta]--
    dViol += excess(visitCount[a][tc] + 1) - excess(visitCount[a][tc])
    visitCount[a][tc]++
    dViol -= excess(visitCount[c][tc]) - excess(visitCount[c][tc] - 1)
    visitCount[c][tc]--
    dViol += excess(visitCount[c][ta] + 1) - excess(visitCount[c][ta])
    visitCount[c][ta]++
    row[a] = tc
    row[c] = ta
    st.repeatsTotal += dRep
    st.violationsTotal += dViol
    return dRep * REPEAT_WEIGHT + dViol * VIOLATION_WEIGHT
  }

  /** Verschiebe-Move: a zieht in Runde r von ta nach tc (freier Platz). */
  const applyRelocate = (r: number, a: number, tc: number): number => {
    const row = assignments[r]
    const ta = row[a]
    let dRep = 0
    let dViol = 0
    const na = a * n
    for (let x = 0; x < n; x++) {
      if (x === a) continue
      if (row[x] === ta) {
        dRep -= excess(pairCount[na + x]) - excess(pairCount[na + x] - 1)
        bumpPair(a, x, -1)
      } else if (row[x] === tc) {
        dRep += excess(pairCount[na + x] + 1) - excess(pairCount[na + x])
        bumpPair(a, x, 1)
      }
    }
    dViol -= excess(visitCount[a][ta]) - excess(visitCount[a][ta] - 1)
    visitCount[a][ta]--
    dViol += excess(visitCount[a][tc] + 1) - excess(visitCount[a][tc])
    visitCount[a][tc]++
    row[a] = tc
    // Belegungsabweichung nur dieser Runde neu
    const before =
      Math.abs(occ[r][ta] - st.avgOcc) + Math.abs(occ[r][tc] - st.avgOcc)
    occ[r][ta]--
    occ[r][tc]++
    const after =
      Math.abs(occ[r][ta] - st.avgOcc) + Math.abs(occ[r][tc] - st.avgOcc)
    const dDev = after - before
    st.devTotal += dDev
    st.repeatsTotal += dRep
    st.violationsTotal += dViol
    return dRep * REPEAT_WEIGHT + dViol * VIOLATION_WEIGHT + dDev
  }

  for (let iter = 0; iter < maxIter; iter++) {
    if (deadline !== null && (iter & 1023) === 0 && Date.now() >= deadline) break
    const frac = iter / maxIter
    const T = T0 * Math.pow(Tend / T0, frac)
    const roll = rng()

    const accept = (dScore: number): boolean => {
      if (dScore <= 0 || rng() < Math.exp(-dScore / T)) {
        currentScore += dScore
        if (
          st.violationsTotal === 0 &&
          (st.repeatsTotal < bestFeasibleRepeats ||
            (st.repeatsTotal === bestFeasibleRepeats &&
              st.devTotal < bestFeasibleDev))
        ) {
          bestFeasibleRepeats = st.repeatsTotal
          bestFeasibleDev = st.devTotal
          bestAssignments = assignments.map((row) => row.slice())
        }
        return true
      }
      return false
    }

    if (roll < 0.5 && conflictedPlayers > 0) {
      // Gezielter Reparatur-Move: konfliktbehafteten Spieler a wählen, einen
      // Wiederholungspartner b und eine Runde, in der sie zusammensitzen;
      // a wird dort mit einem zufälligen Spieler c getauscht.
      let a = Math.floor(rng() * n)
      while (repPartners[a] === 0) a = Math.floor(rng() * n)
      let b = -1
      const startQ = Math.floor(rng() * n)
      for (let k = 0; k < n; k++) {
        const q = (startQ + k) % n
        if (q !== a && pairCount[a * n + q] >= 2) {
          b = q
          break
        }
      }
      if (b === -1) continue
      const rounds: number[] = []
      for (let r = 0; r < newRounds; r++) {
        if (assignments[r][a] === assignments[r][b]) rounds.push(r)
      }
      const r = rounds[Math.floor(rng() * rounds.length)]
      const c = Math.floor(rng() * n)
      if (c === a || c === b || assignments[r][c] === assignments[r][a]) continue
      const d = applySwap(r, a, c)
      if (!accept(d)) applySwap(r, a, c) // Tausch ist selbstinvers
      continue
    }

    if (roll < 0.65) {
      // Zeilen-Swap: zwei Spieler tauschen ihre komplette Tischfolge über
      // alle neuen Runden. Kapazitäten bleiben automatisch erhalten.
      const a = Math.floor(rng() * n)
      let b = Math.floor(rng() * n)
      if (a === b) b = (b + 1) % n
      let d = 0
      for (let r = 0; r < newRounds; r++) {
        if (assignments[r][a] !== assignments[r][b]) d += applySwap(r, a, b)
      }
      if (!accept(d)) {
        for (let r = 0; r < newRounds; r++) {
          if (assignments[r][a] !== assignments[r][b]) applySwap(r, a, b)
        }
      }
      continue
    }

    if (roll < 0.8) {
      // Verschiebe-Move
      const r = Math.floor(rng() * newRounds)
      const a = Math.floor(rng() * n)
      const from = assignments[r][a]
      const targets: number[] = []
      for (let t = 0; t < nTables; t++) {
        if (t !== from && occ[r][t] < capsRef[t]) targets.push(t)
      }
      if (targets.length === 0) continue
      const to = targets[Math.floor(rng() * targets.length)]
      const d = applyRelocate(r, a, to)
      if (!accept(d)) applyRelocate(r, a, from)
      continue
    }

    // Zufälliger Tausch innerhalb einer Runde
    const r = Math.floor(rng() * newRounds)
    const a = Math.floor(rng() * n)
    const c = Math.floor(rng() * n)
    if (a === c || assignments[r][a] === assignments[r][c]) continue
    const d = applySwap(r, a, c)
    if (!accept(d)) applySwap(r, a, c)
  }

  // Besten verletzungsfreien Zustand wiederherstellen
  if (bestAssignments) {
    for (let r = 0; r < newRounds; r++) {
      for (let pi = 0; pi < n; pi++) assignments[r][pi] = bestAssignments[r][pi]
    }
  }
}

// Von hillClimb genutzte Kapazitätsreferenz (wird in computeRotation gesetzt)
let capsRef: number[] = []

// ---------- Hauptfunktion ----------

export function computeRotation(input: RotationInput): RotationOutput {
  validate(input)
  const { playerIds, tables, roundCount, lockedRounds = [] } = input
  const timeBoxMs = input.timeBoxMs ?? 3000
  const deadline = Date.now() + timeBoxMs
  const seed = input.seed ?? Math.floor(Math.random() * 2 ** 31)
  const rng = mulberry32(seed)

  const newRoundCount = roundCount - lockedRounds.length
  const tableIndexById = new Map(tables.map((t, i) => [t.id, i]))
  const playerIndexById = new Map(playerIds.map((p, i) => [p, i]))

  // Besuchshistorie aus gesperrten Runden
  const baseVisits: boolean[][] = playerIds.map(() => tables.map(() => false))
  for (const round of lockedRounds) {
    for (const [pid, tid] of Object.entries(round)) {
      baseVisits[playerIndexById.get(pid)!][tableIndexById.get(tid)!] = true
    }
  }

  // Slots: pro Tisch capacity viele Plätze
  const slots = tables.flatMap((t, ti) =>
    Array.from({ length: t.capacity }, () => ({ tableIndex: ti })),
  )

  let best: RotationOutput | null = null
  let bestScore = Infinity
  let restarts = 0
  const maxRestarts = input.seed !== undefined ? 8 : 60

  while ((input.seed !== undefined || Date.now() < deadline) && restarts < maxRestarts) {
    restarts++
    // Besuchshistorie für diesen Versuch
    const visited = baseVisits.map((row) => row.slice())
    const ctx: SolveContext = { playerIds, tables, slots, visited }
    // Begegnungszähler (aus gesperrten Runden initialisiert)
    const metCount: number[][] = playerIds.map(() => playerIds.map(() => 0))
    for (const round of lockedRounds) {
      const byTable = new Map<string, number[]>()
      for (const [pid, tid] of Object.entries(round)) {
        const arr = byTable.get(tid) ?? []
        arr.push(playerIndexById.get(pid)!)
        byTable.set(tid, arr)
      }
      for (const group of byTable.values()) {
        for (let i = 0; i < group.length; i++) {
          for (let j = i + 1; j < group.length; j++) {
            metCount[group[i]][group[j]]++
            metCount[group[j]][group[i]]++
          }
        }
      }
    }
    const assignments: number[][] = []
    let failed = false

    for (let r = 0; r < newRoundCount; r++) {
      const assignment = assignRound(ctx, rng, metCount)
      if (!assignment) {
        failed = true
        break
      }
      assignments.push(assignment)
      assignment.forEach((ti, pi) => {
        visited[pi][ti] = true
      })
      // Begegnungen dieser Runde einrechnen
      const groups = new Map<number, number[]>()
      assignment.forEach((ti, pi) => {
        const arr = groups.get(ti) ?? []
        arr.push(pi)
        groups.set(ti, arr)
      })
      for (const group of groups.values()) {
        for (let i = 0; i < group.length; i++) {
          for (let j = i + 1; j < group.length; j++) {
            metCount[group[i]][group[j]]++
            metCount[group[j]][group[i]]++
          }
        }
      }
    }
    if (failed) continue

    // Simulated Annealing zur Qualitätsverbesserung
    capsRef = tables.map((t) => t.capacity)
    const st = initWorkingState(
      assignments,
      lockedRounds,
      tables,
      playerIds,
      playerIndexById,
      tableIndexById,
    )
    const hillBudgetMs = Math.max(150, timeBoxMs / 2)
    const hillDeadline =
      input.seed !== undefined
        ? null // deterministisch: nur Iterationsbudget
        : Math.min(deadline, Date.now() + hillBudgetMs)
    hillClimb(
      st,
      playerIds.length,
      tables.length,
      rng,
      hillDeadline,
      Math.max(2000, Math.floor(hillBudgetMs * 200)),
    )

    // Ergebnis materialisieren
    const rounds: RoundAssignment[] = lockedRounds.map((r) => ({ ...r }))
    for (const row of assignments) {
      const ra: RoundAssignment = {}
      playerIds.forEach((pid, pi) => {
        ra[pid] = tables[row[pi]].id
      })
      rounds.push(ra)
    }
    const report = buildQualityReport(rounds, tables, playerIds)
    if (report.hardViolations.length > 0) continue // sollte nicht vorkommen
    const score = report.repeatEncounters * 10 + report.maxOccupancyDeviation
    if (score < bestScore) {
      bestScore = score
      best = { rounds, report }
      if (report.repeatEncounters === 0 && report.maxOccupancyDeviation < 1) break
    }
  }

  if (!best) {
    throw new RotationError(
      'Es konnte keine zulässige Rotation gefunden werden. Bitte Kapazitäten erhöhen, Rundenzahl senken oder Spielerzahl anpassen.',
    )
  }
  return best
}

// ---------- Hilfsfunktionen für manuelle Korrektur ----------

export interface ConflictCheck {
  /** playerId -> Liste von Konfliktbeschreibungen */
  byPlayer: Map<string, string[]>
  valid: boolean
}

/**
 * Prüft eine vollständige (ggf. manuell bearbeitete) Rotation auf Konflikte
 * und liefert spielerbezogene, deutschsprachige Meldungen.
 */
export function checkManualRotation(
  rounds: RoundAssignment[],
  tables: TableDef[],
  playerIds: string[],
): ConflictCheck {
  const byPlayer = new Map<string, string[]>()
  const add = (pid: string, msg: string) => {
    const arr = byPlayer.get(pid) ?? []
    if (!arr.includes(msg)) arr.push(msg)
    byPlayer.set(pid, arr)
  }
  const cap = new Map(tables.map((t) => [t.id, t.capacity]))
  const tname = new Map(tables.map((t) => [t.id, t.name]))

  rounds.forEach((round, r) => {
    // Jeder Spieler genau einmal zugeordnet?
    for (const pid of playerIds) {
      if (!round[pid]) add(pid, `Runde ${r + 1}: kein Tisch zugewiesen`)
    }
    // Kapazität
    const occ = new Map<string, string[]>()
    for (const [pid, tid] of Object.entries(round)) {
      const arr = occ.get(tid) ?? []
      arr.push(pid)
      occ.set(tid, arr)
    }
    for (const [tid, pids] of occ) {
      const c = cap.get(tid) ?? 0
      if (pids.length > c) {
        for (const pid of pids) {
          add(
            pid,
            `Runde ${r + 1}: „${tname.get(tid) ?? tid}" ist überbelegt (${pids.length}/${c})`,
          )
        }
      }
    }
  })

  // Tisch-Wiederholung über alle Runden
  for (const pid of playerIds) {
    const seen = new Map<string, number>()
    rounds.forEach((round, r) => {
      const tid = round[pid]
      if (!tid) return
      if (seen.has(tid)) {
        add(
          pid,
          `„${tname.get(tid) ?? tid}" wird mehrfach besucht (Runden ${seen.get(tid)!} und ${r + 1})`,
        )
      } else {
        seen.set(tid, r + 1)
      }
    })
  }
  return { byPlayer, valid: byPlayer.size === 0 }
}
