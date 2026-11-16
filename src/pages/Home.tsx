import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Dices, Settings, Users } from 'lucide-react'
import type { PublishedEvent } from '@/lib/types'

/** Startseite: für Spieler (Hinweis auf persönlichen Link) und Orga (Admin-Zugang). */
export default function Home() {
  const [event, setEvent] = useState<PublishedEvent | null>(null)

  useEffect(() => {
    fetch('data/event.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((e) => setEvent(e))
      .catch(() => setEvent(null))
  }, [])

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl space-y-8 text-center">
        <div className="space-y-3">
          <div className="flex justify-center text-primary" aria-hidden>
            <Dices size={48} strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-semibold">
            {event?.eventName ?? 'PnP-Speed-Dating-Rotation'}
          </h1>
          <p className="text-muted-foreground text-base md:text-lg">
            World-Café-Rotation für Pen-&-Paper-Rollenspielrunden
          </p>
        </div>

        <div className="rounded-lg border bg-card p-6 text-left space-y-4">
          <div className="flex gap-3">
            <Users className="text-primary shrink-0 mt-0.5" size={22} aria-hidden />
            <div>
              <h2 className="font-display text-lg font-semibold">Für Spielerinnen und Spieler</h2>
              <p className="text-muted-foreground">
                Deine persönliche Laufkarte erreichst du über deinen persönlichen Link oder
                QR-Code, den du vom Orga-Team erhalten hast. Er sieht so aus:{' '}
                <code className="text-sm bg-muted px-1.5 py-0.5 rounded">#/karte/…</code>
              </p>
            </div>
          </div>
          {event && (
            <p className="text-sm text-muted-foreground border-t pt-3">
              {event.rounds.length} Runden · {event.tables.map((t) => t.name).join(', ')}
              {event.currentRound > 0
                ? ` · Aktuell läuft Runde ${event.currentRound}`
                : ' · Die Veranstaltung hat noch nicht begonnen'}
            </p>
          )}
        </div>

        <Link
          to="/admin"
          className="inline-flex items-center gap-2 rounded-md border bg-secondary px-6 py-3 text-secondary-foreground hover:bg-accent transition-colors touch-target focus-visible:outline-2"
        >
          <Settings size={18} aria-hidden />
          Zum Orga-Bereich
        </Link>
      </div>
    </main>
  )
}
