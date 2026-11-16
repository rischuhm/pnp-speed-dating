import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { AdminState } from '@/lib/types'
import { DEFAULT_ROUND_MINUTES } from '@/lib/types'

interface Props {
  state: AdminState
  onChange: (s: AdminState) => void
}

export default function SettingsPanel({ state, onChange }: Props) {
  const setRoundsCount = (count: number) => {
    const n = Math.max(1, Math.min(20, count))
    const rounds = Array.from(
      { length: n },
      (_, i) => state.rounds[i] ?? { durationMinutes: DEFAULT_ROUND_MINUTES },
    )
    onChange({ ...state, rounds, currentRound: Math.min(state.currentRound, n) })
  }

  return (
    <div className="space-y-6">
      {/* Veranstaltung */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-4" aria-label="Veranstaltung">
        <h2 className="font-display text-xl font-semibold">Veranstaltung</h2>
        <div>
          <label htmlFor="event-name" className="text-sm font-medium">
            Name der Veranstaltung
          </label>
          <Input
            id="event-name"
            value={state.eventName}
            onChange={(e) => onChange({ ...state, eventName: e.target.value })}
            className="mt-1 touch-target"
          />
        </div>
      </section>

      {/* Tische */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-4" aria-label="Tische">
        <h2 className="font-display text-xl font-semibold">
          Tische ({state.tables.length}, Gesamtkapazität{' '}
          {state.tables.reduce((s, t) => s + t.capacity, 0)})
        </h2>
        <ul className="space-y-2">
          {state.tables.map((t, i) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2">
              <label htmlFor={`table-name-${t.id}`} className="sr-only">
                Name des Tisches {i + 1}
              </label>
              <Input
                id={`table-name-${t.id}`}
                value={t.name}
                onChange={(e) =>
                  onChange({
                    ...state,
                    tables: state.tables.map((q) =>
                      q.id === t.id ? { ...q, name: e.target.value } : q,
                    ),
                  })
                }
                className="flex-1 min-w-32 touch-target"
              />
              <label htmlFor={`table-cap-${t.id}`} className="text-sm text-muted-foreground">
                Kapazität
              </label>
              <Input
                id={`table-cap-${t.id}`}
                type="number"
                min={1}
                max={20}
                value={t.capacity}
                onChange={(e) =>
                  onChange({
                    ...state,
                    tables: state.tables.map((q) =>
                      q.id === t.id ? { ...q, capacity: Math.max(1, Number(e.target.value) || 1) } : q,
                    ),
                  })
                }
                className="w-20 touch-target"
              />
              <Button
                variant="ghost"
                size="sm"
                className="touch-target text-destructive"
                aria-label={`${t.name} entfernen`}
                disabled={state.tables.length <= 1}
                onClick={() =>
                  onChange({ ...state, tables: state.tables.filter((q) => q.id !== t.id) })
                }
              >
                <Trash2 size={16} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="touch-target"
          onClick={() =>
            onChange({
              ...state,
              tables: [
                ...state.tables,
                {
                  id: crypto.randomUUID(),
                  name: `Tisch ${String.fromCharCode(65 + state.tables.length)}`,
                  capacity: 5,
                },
              ],
            })
          }
        >
          <Plus size={16} aria-hidden /> Tisch hinzufügen
        </Button>
      </section>

      {/* Runden */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-4" aria-label="Runden">
        <h2 className="font-display text-xl font-semibold">Runden ({state.rounds.length})</h2>
        <div>
          <label htmlFor="round-count" className="text-sm font-medium">
            Anzahl der Runden
          </label>
          <Input
            id="round-count"
            type="number"
            min={1}
            max={20}
            value={state.rounds.length}
            onChange={(e) => setRoundsCount(Number(e.target.value) || 1)}
            className="mt-1 w-28 touch-target"
          />
          <p className="mt-1 text-sm text-muted-foreground">
            Maximal so viele Runden wie Tische sinnvoll – jeder Spieler besucht jeden Tisch nur
            einmal.
          </p>
        </div>
        <ul className="space-y-2">
          {state.rounds.map((r, i) => (
            <li key={i} className="flex items-center gap-2">
              <label htmlFor={`round-dur-${i}`} className="text-sm font-medium w-20">
                Runde {i + 1}
              </label>
              <Input
                id={`round-dur-${i}`}
                type="number"
                min={1}
                max={180}
                value={r.durationMinutes}
                onChange={(e) =>
                  onChange({
                    ...state,
                    rounds: state.rounds.map((q, j) =>
                      j === i
                        ? { durationMinutes: Math.max(1, Number(e.target.value) || 1) }
                        : q,
                    ),
                  })
                }
                className="w-24 touch-target"
              />
              <span className="text-sm text-muted-foreground">Minuten</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
