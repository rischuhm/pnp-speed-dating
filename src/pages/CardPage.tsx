import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Play,
  Printer,
  Square,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { PublishedCard, PublishedEvent } from '@/lib/types'
import { loadAllNotes, loadNote, saveNote } from '@/lib/notes'

/** Persönliche Laufkarte eines Spielers (#/karte/:token). */
export default function CardPage() {
  const { token = '' } = useParams()
  const [event, setEvent] = useState<PublishedEvent | null>(null)
  const [card, setCard] = useState<PublishedCard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [round, setRound] = useState(1)
  const [note, setNote] = useState('')
  const [noteSaved, setNoteSaved] = useState(true)

  // Daten laden
  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('data/event.json').then((r) => {
        if (!r.ok) throw new Error('event')
        return r.json() as Promise<PublishedEvent>
      }),
      fetch(`data/cards/${encodeURIComponent(token)}.json`).then((r) => {
        if (!r.ok) throw new Error('card')
        return r.json() as Promise<PublishedCard>
      }),
    ])
      .then(([ev, ca]) => {
        setEvent(ev)
        setCard(ca)
        const total = ca.schedule.length || ev.rounds.length
        setRound(ev.currentRound >= 1 ? Math.min(ev.currentRound, total) : 1)
        setLoading(false)
      })
      .catch(() => {
        setError(
          'Dieser Link ist ungültig oder die Laufkarten wurden noch nicht veröffentlicht. Bitte wende dich an das Orga-Team.',
        )
        setLoading(false)
      })
  }, [token])

  // Notiz der gewählten Runde laden
  useEffect(() => {
    if (!card) return
    setNoteSaved(true)
    loadNote(token, round).then(setNote)
  }, [token, round, card])

  const onNoteChange = useCallback(
    (text: string) => {
      setNote(text)
      setNoteSaved(false)
      saveNote(token, round, text).then(() => setNoteSaved(true))
    },
    [token, round],
  )

  const schedule = card?.schedule ?? []
  const current = schedule.find((s) => s.round === round)
  const roundDef = event?.rounds.find((r) => r.number === round)

  const exportNotes = async () => {
    const notes = await loadAllNotes(token)
    const lines: string[] = [
      `${event?.eventName ?? 'PnP-Speed-Dating'} – Notizen von ${card?.nickname ?? ''}`,
      `Exportiert am ${new Date().toLocaleString('de-DE')}`,
      '',
    ]
    for (const s of schedule) {
      const text = notes.get(s.round)
      lines.push(`── Runde ${s.round} (${s.table}) ──`)
      lines.push(text?.trim() ? text : '(keine Notiz)')
      lines.push('')
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `notizen-${card?.nickname ?? 'laufkarte'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4">
        <p className="text-muted-foreground" role="status">
          Laufkarte wird geladen …
        </p>
      </main>
    )
  }

  if (error || !event || !card) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <AlertTriangle className="mx-auto text-destructive" size={40} aria-hidden />
          <h1 className="font-display text-2xl font-semibold">Laufkarte nicht gefunden</h1>
          <p className="text-muted-foreground">{error}</p>
          <Button asChild variant="secondary" className="touch-target">
            <Link to="/">
              <ArrowLeft size={16} aria-hidden /> Zur Startseite
            </Link>
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-dvh px-4 py-6 md:py-10">
      <div className="mx-auto w-full max-w-xl space-y-6">
        <header className="text-center space-y-1">
          <p className="text-sm text-muted-foreground">{event.eventName}</p>
          <h1 className="font-display text-3xl font-semibold">{card.nickname}</h1>
        </header>

        {/* Aktuelle Runde prominent */}
        <section
          aria-label="Aktuelle Runde"
          className="rounded-lg border-2 border-primary bg-card p-6 text-center space-y-2"
        >
          <p className="text-sm text-muted-foreground uppercase tracking-wide">
            Runde {round} von {schedule.length || event.rounds.length}
            {round === event.currentRound && (
              <span className="ml-2 inline-block rounded bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                läuft jetzt
              </span>
            )}
          </p>
          <p className="font-display text-4xl font-semibold text-primary">
            {current?.table ?? '–'}
          </p>
          <p className="text-muted-foreground flex items-center justify-center gap-2">
            <Clock size={16} aria-hidden />
            {roundDef?.durationMinutes ?? '–'} Minuten
          </p>
          <RoundTimer minutes={roundDef?.durationMinutes ?? 0} key={round} />
        </section>

        {/* Runden-Navigation */}
        <nav className="space-y-2" aria-label="Runden-Navigation">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="secondary"
              className="touch-target"
              disabled={round <= 1}
              onClick={() => setRound((r) => Math.max(1, r - 1))}
              aria-label="Vorherige Runde"
            >
              <ChevronLeft size={18} aria-hidden /> Zurück
            </Button>
            <Button
              variant="secondary"
              className="touch-target"
              disabled={round >= schedule.length}
              onClick={() => setRound((r) => Math.min(schedule.length, r + 1))}
              aria-label="Nächste Runde"
            >
              Weiter <ChevronRight size={18} aria-hidden />
            </Button>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Runde wählen">
            {schedule.map((s) => (
              <button
                key={s.round}
                role="tab"
                aria-selected={s.round === round}
                aria-label={`Runde ${s.round}: ${s.table}`}
                onClick={() => setRound(s.round)}
                className={`h-11 w-11 rounded-md border text-sm font-semibold transition-colors ${
                  s.round === round
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-secondary text-secondary-foreground hover:bg-accent'
                }`}
              >
                {s.round}
              </button>
            ))}
          </div>
        </nav>

        {/* Komplette Tischfolge */}
        <section aria-label="Deine Tischfolge" className="rounded-lg border bg-card p-4">
          <h2 className="font-display text-lg font-semibold mb-3">Deine Tischfolge</h2>
          <ol className="space-y-1.5">
            {schedule.map((s) => (
              <li
                key={s.round}
                className={`flex items-center justify-between rounded-md px-3 py-2 text-base ${
                  s.round === round
                    ? 'bg-accent font-semibold'
                    : s.round === event.currentRound
                      ? 'bg-muted'
                      : ''
                }`}
              >
                <span>
                  Runde {s.round}
                  {s.round === event.currentRound && (
                    <span className="ml-2 text-xs text-muted-foreground">(läuft)</span>
                  )}
                </span>
                <span className="font-semibold">{s.table}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Notizen */}
        <section aria-label="Notizen" className="rounded-lg border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">Notizen zu Runde {round}</h2>
            <span className="text-xs text-muted-foreground" role="status">
              {noteSaved ? 'Gespeichert' : 'Speichert …'}
            </span>
          </div>
          <Textarea
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            rows={5}
            placeholder={`Wer saß an Runde ${round} mit am Tisch? Worum ging es?`}
            aria-label={`Notiz für Runde ${round}`}
            className="text-base"
          />
          <p className="text-sm text-muted-foreground">
            Deine Notizen bleiben ausschließlich auf diesem Gerät (lokale Browserspeicherung,
            keine Übertragung). Sie gehen verloren, wenn du die Browserdaten löschst oder das
            Gerät wechselst – exportiere sie bei Bedarf als Textdatei.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="touch-target" onClick={exportNotes}>
              <Download size={16} aria-hidden /> Alle Notizen als .txt
            </Button>
            <Button variant="secondary" className="touch-target" onClick={() => window.print()}>
              <Printer size={16} aria-hidden /> Drucken / PDF
            </Button>
          </div>
        </section>
      </div>
    </main>
  )
}

/** Lokaler Countdown für die aktuelle Runde (rein clientseitig, manuell gestartet). */
function RoundTimer({ minutes }: { minutes: number }) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [])

  useEffect(() => {
    if (!running) return
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s === null || s <= 1) {
          setRunning(false)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [running])

  const label = useMemo(() => {
    if (secondsLeft === null) return null
    const m = Math.floor(secondsLeft / 60)
    const s = secondsLeft % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }, [secondsLeft])

  return (
    <div className="pt-2">
      {label !== null ? (
        <p
          className={`font-display text-2xl font-semibold tabular-nums ${
            secondsLeft === 0 ? 'text-destructive' : ''
          }`}
          role="timer"
          aria-live="polite"
        >
          {secondsLeft === 0 ? 'Runde vorbei' : label}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Lokaler Timer (nur auf diesem Gerät)</p>
      )}
      <Button
        variant={running ? 'destructive' : 'secondary'}
        size="sm"
        className="mt-2 touch-target"
        onClick={() => {
          if (running) {
            setRunning(false)
          } else {
            setSecondsLeft((s) => (s === null || s === 0 ? minutes * 60 : s))
            setRunning(true)
          }
        }}
      >
        {running ? (
          <>
            <Square size={14} aria-hidden /> Stopp
          </>
        ) : (
          <>
            <Play size={14} aria-hidden /> {secondsLeft !== null && secondsLeft > 0 ? 'Weiter' : 'Timer starten'}
          </>
        )}
      </Button>
    </div>
  )
}
