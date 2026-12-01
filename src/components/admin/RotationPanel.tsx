import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  Printer,
  Rocket,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AdminState, RoundAssignment, Rotation } from '@/lib/types'
import { RotationError, checkManualRotation, computeRotation } from '@/lib/rotation'
import { downloadPublishZip } from '@/lib/publish'

interface Props {
  state: AdminState
  onChange: (s: AdminState) => void
}

export default function RotationPanel({ state, onChange }: Props) {
  const [computing, setComputing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [publishOpen, setPublishOpen] = useState(false)
  const [zipName, setZipName] = useState<string | null>(null)
  // Entwurf für manuelle Korrektur (null = keine laufende Bearbeitung)
  const [draft, setDraft] = useState<RoundAssignment[] | null>(null)

  const present = useMemo(() => state.players.filter((p) => p.present), [state.players])
  const rotation = state.rotation
  const editRounds = draft ?? rotation?.rounds ?? null

  const conflicts = useMemo(() => {
    if (!editRounds) return null
    return checkManualRotation(
      editRounds,
      state.tables,
      present.map((p) => p.id),
    )
  }, [editRounds, state.tables, present])

  const compute = () => {
    setComputing(true)
    setError(null)
    // Berechnung asynchron starten, damit die UI den Ladezustand zeigt
    setTimeout(() => {
      try {
        // Vergangene Runden sperren: nur zukünftige werden neu gerechnet
        const locked =
          rotation && state.currentRound > 0
            ? rotation.rounds.slice(0, state.currentRound)
            : []
        const result = computeRotation({
          playerIds: present.map((p) => p.id),
          tables: state.tables,
          roundCount: state.rounds.length,
          lockedRounds: locked,
          timeBoxMs: 3000,
        })
        const next: Rotation = {
          rounds: result.rounds,
          report: result.report,
          createdAt: new Date().toISOString(),
        }
        onChange({ ...state, rotation: next })
        setDraft(null)
      } catch (e) {
        setError(e instanceof RotationError ? e.message : 'Unerwarteter Fehler bei der Berechnung.')
      } finally {
        setComputing(false)
      }
    }, 50)
  }

  const publish = async () => {
    try {
      const name = await downloadPublishZip(state)
      setZipName(name)
      setPublishOpen(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Veröffentlichung fehlgeschlagen.')
    }
  }

  const setDraftCell = (roundIdx: number, playerId: string, tableId: string) => {
    if (!editRounds) return
    const next = editRounds.map((r) => ({ ...r }))
    next[roundIdx][playerId] = tableId
    setDraft(next)
  }

  const saveDraft = () => {
    if (!draft || !rotation || !conflicts?.valid) return
    onChange({
      ...state,
      rotation: { ...rotation, rounds: draft.map((r) => ({ ...r })) },
    })
    setDraft(null)
  }

  return (
    <div className="space-y-6">
      {/* Berechnung */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-4" aria-label="Rotation berechnen">
        <h2 className="font-display text-xl font-semibold">Rotation berechnen</h2>
        <p className="text-sm text-muted-foreground">
          {present.length} anwesende Spieler · {state.tables.length} Tische (Kapazität{' '}
          {state.tables.reduce((s, t) => s + t.capacity, 0)}) · {state.rounds.length} Runden
        </p>
        {rotation && state.currentRound > 0 && (
          <p className="text-sm rounded-md bg-muted px-3 py-2">
            Runde 1–{state.currentRound} {state.currentRound === 1 ? 'ist' : 'sind'} bereits
            gelaufen und bleiben bei einer Neuberechnung unverändert (gesperrt). Lokale Notizen
            der Spieler gehen dadurch nicht verloren – sie sind pro Rundennummer auf dem
            jeweiligen Gerät gespeichert.
          </p>
        )}
        {rotation && rotation.rounds.length !== state.rounds.length && (
          <p
            className="text-sm rounded-md border border-primary/50 bg-primary/10 px-3 py-2"
            role="alert"
          >
            Achtung: Die Rundenzahl wurde nach der letzten Berechnung geändert (
            {rotation.rounds.length} berechnet, {state.rounds.length} eingestellt). Bitte die
            Rotation neu berechnen und danach erneut veröffentlichen, sonst stimmen
            Rundenvorgabe und Laufkarten nicht überein.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={compute} disabled={computing || present.length === 0} className="touch-target">
            <Calculator size={16} aria-hidden />
            {computing
              ? 'Berechnet …'
              : rotation
                ? state.currentRound > 0
                  ? 'Zukünftige Runden neu berechnen'
                  : 'Rotation neu berechnen'
                : 'Rotation berechnen'}
          </Button>
          {rotation && (
            <>
              <Button variant="default" onClick={publish} className="touch-target">
                <Rocket size={16} aria-hidden /> Veröffentlichen
              </Button>
              <Button asChild variant="secondary" className="touch-target">
                <Link to="/admin/druck">
                  <Printer size={16} aria-hidden /> Alle Laufkarten drucken
                </Link>
              </Button>
            </>
          )}
        </div>
        {error && (
          <p className="text-sm text-destructive flex gap-2" role="alert">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden /> {error}
          </p>
        )}
      </section>

      {/* Vorschau & manuelle Korrektur */}
      {rotation && editRounds && (
        <section className="rounded-lg border bg-card p-4 md:p-6 space-y-5" aria-label="Belegungsmatrix">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Belegungsmatrix</h2>
            <QualityBadge rotation={rotation} />
          </div>

          {/* Matrix: Runden × Tische */}
          <div className="space-y-4">
            {editRounds.map((round, r) => {
              const locked = r < state.currentRound
              return (
                <div key={r} className="rounded-md border p-3">
                  <h3 className="font-semibold mb-2">
                    Runde {r + 1}{' '}
                    <span className="text-sm font-normal text-muted-foreground">
                      ({state.rounds[r]?.durationMinutes ?? '–'} Min
                      {locked ? ' · gelaufen, gesperrt' : ''}
                      {r + 1 === state.currentRound ? ' · aktuell' : ''})
                    </span>
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {state.tables.map((t) => {
                      const occupants = present.filter((p) => round[p.id] === t.id)
                      const over = occupants.length > t.capacity
                      return (
                        <div
                          key={t.id}
                          className={`rounded-md border p-2.5 ${over ? 'border-destructive' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm">{t.name}</span>
                            <span
                              className={`text-xs tabular-nums ${over ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}
                            >
                              {occupants.length}/{t.capacity}
                            </span>
                          </div>
                          {/* Kapazitätsbalken */}
                          <div
                            className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden"
                            role="img"
                            aria-label={`${t.name}: ${occupants.length} von ${t.capacity} Plätzen belegt`}
                          >
                            <div
                              className={`h-full rounded-full ${over ? 'bg-destructive' : 'bg-primary'}`}
                              style={{ width: `${Math.min(100, (occupants.length / t.capacity) * 100)}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-sm text-muted-foreground">
                            {occupants.map((p) => p.nickname).join(', ') || '–'}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Manuelle Korrektur */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-semibold">Manuelle Korrektur</h3>
            <p className="text-sm text-muted-foreground">
              Zukünftige Runden kannst du hier pro Spieler umziehen. Konflikte (doppelt besuchte
              Tische, Überbelegung, fehlende Zuordnung) werden live rot markiert; speichern ist nur
              möglich, solange alles fehlerfrei ist.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-3 font-semibold">Spieler</th>
                    {editRounds.map((_, r) => (
                      <th key={r} className="py-2 pr-3 font-semibold whitespace-nowrap">
                        Runde {r + 1}
                        {r < state.currentRound && (
                          <span className="block text-xs font-normal text-muted-foreground">
                            gesperrt
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {present.map((p) => {
                    const playerConflicts = conflicts?.byPlayer.get(p.id) ?? []
                    return (
                      <tr key={p.id} className="border-b align-top">
                        <td className="py-2 pr-3 font-medium whitespace-nowrap">
                          {p.nickname}
                          {playerConflicts.length > 0 && (
                            <span className="block text-xs text-destructive font-normal" role="alert">
                              {playerConflicts.join('; ')}
                            </span>
                          )}
                        </td>
                        {editRounds.map((round, r) => {
                          const locked = r < state.currentRound
                          const value = round[p.id] ?? ''
                          const hasConflict = playerConflicts.some((c) =>
                            c.includes(`Runde ${r + 1}`),
                          )
                          return (
                            <td key={r} className="py-2 pr-3">
                              {locked ? (
                                <span className="text-muted-foreground">
                                  {state.tables.find((t) => t.id === value)?.name ?? '–'}
                                </span>
                              ) : (
                                <select
                                  value={value}
                                  aria-label={`${p.nickname}, Runde ${r + 1}`}
                                  onChange={(e) => setDraftCell(r, p.id, e.target.value)}
                                  className={`h-11 rounded-md border bg-background px-2 text-sm ${
                                    hasConflict ? 'border-destructive text-destructive' : ''
                                  }`}
                                >
                                  {state.tables.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={saveDraft}
                disabled={!draft || !conflicts?.valid}
                className="touch-target"
              >
                <CheckCircle2 size={16} aria-hidden /> Änderungen speichern
              </Button>
              {draft && (
                <Button variant="secondary" onClick={() => setDraft(null)} className="touch-target">
                  Verwerfen
                </Button>
              )}
              {draft && !conflicts?.valid && (
                <p className="text-sm text-destructive self-center" role="alert">
                  Bitte erst alle Konflikte auflösen.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Aktuelle Runde */}
      {rotation && (
        <section className="rounded-lg border bg-card p-4 md:p-6 space-y-3" aria-label="Aktuelle Runde">
          <h2 className="font-display text-xl font-semibold">Aktuelle Runde</h2>
          <p className="text-sm text-muted-foreground">
            Steuert die Hervorhebung auf den Laufkarten. Wirksam für die Spieler erst nach dem
            nächsten Veröffentlichen.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant={state.currentRound === 0 ? 'default' : 'secondary'}
              size="sm"
              className="touch-target"
              onClick={() => onChange({ ...state, currentRound: 0 })}
            >
              Nicht gestartet
            </Button>
            {state.rounds.map((_, i) => (
              <Button
                key={i}
                variant={state.currentRound === i + 1 ? 'default' : 'secondary'}
                size="sm"
                className="touch-target"
                onClick={() => onChange({ ...state, currentRound: i + 1 })}
              >
                Runde {i + 1}
              </Button>
            ))}
          </div>
        </section>
      )}

      {/* Veröffentlichungs-Dialog */}
      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Laufkarten veröffentlichen</DialogTitle>
            <DialogDescription>
              Die Datei {zipName ?? 'pnp-laufkarten.zip'} wurde heruntergeladen.
            </DialogDescription>
          </DialogHeader>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>ZIP-Datei entpacken.</li>
            <li>
              Den enthaltenen Ordner <code className="bg-muted px-1 rounded">data</code> in das
              Verzeichnis <code className="bg-muted px-1 rounded">public/</code> des Projekts
              kopieren (sodass{' '}
              <code className="bg-muted px-1 rounded">public/data/event.json</code> und{' '}
              <code className="bg-muted px-1 rounded">public/data/cards/…</code> existieren).
            </li>
            <li>
              Änderungen committen und pushen:
              <code className="block mt-1 rounded bg-muted p-2 text-xs whitespace-pre">
                {`git add public/data\ngit commit -m "Rotation veröffentlicht"\ngit push`}
              </code>
            </li>
            <li>
              Nach dem Deployment (GitHub Actions) sind die persönlichen Links sofort gültig.
              Alte, widerrufene Links funktionieren nicht mehr, sobald ihre Datei nicht mehr
              veröffentlicht wird.
            </li>
          </ol>
          <p className="text-sm text-muted-foreground">
            <Download size={14} className="inline mr-1" aria-hidden />
            Tipp: Die gleiche Anleitung liegt der ZIP als{' '}
            <code className="bg-muted px-1 rounded">data/README.txt</code> bei.
          </p>
          <Button onClick={() => setPublishOpen(false)} className="touch-target w-full">
            Verstanden
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function QualityBadge({ rotation }: { rotation: Rotation }) {
  const { report } = rotation
  const ok = report.hardViolations.length === 0
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {ok ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-3 py-1 font-medium">
          <CheckCircle2 size={14} aria-hidden /> Alle Regeln eingehalten
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 text-destructive px-3 py-1 font-medium">
          <AlertTriangle size={14} aria-hidden /> {report.hardViolations.length} Regelverletzungen
        </span>
      )}
      <span className="text-muted-foreground">
        {report.repeatEncounters} Wiederholungsbegegnungen · max. Belegungsabweichung{' '}
        {report.maxOccupancyDeviation.toFixed(1)}
      </span>
    </div>
  )
}
