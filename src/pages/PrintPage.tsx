import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Button } from '@/components/ui/button'
import type { AdminState } from '@/lib/types'
import { loadAdminState } from '@/lib/storage'
import { isSessionAuthenticated } from '@/lib/auth'

/** Druckansicht: eine Laufkarte pro Seite mit QR-Code, URL und Tischfolge. */
export default function PrintPage() {
  const navigate = useNavigate()
  const [state, setState] = useState<AdminState | null>(null)

  useEffect(() => {
    const s = loadAdminState()
    if (!s.passcodeHash || !isSessionAuthenticated()) {
      navigate('/admin', { replace: true })
      return
    }
    setState(s)
  }, [navigate])

  if (!state) return null

  const present = state.players.filter((p) => p.present)
  const tableName = new Map(state.tables.map((t) => [t.id, t.name]))

  return (
    <main className="px-4 py-6">
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" className="touch-target">
          <Link to="/admin">
            <ArrowLeft size={18} aria-hidden /> Zurück zum Orga-Bereich
          </Link>
        </Button>
        <Button onClick={() => window.print()} className="touch-target">
          <Printer size={16} aria-hidden /> Drucken ({present.length} Karten)
        </Button>
      </div>

      {present.length === 0 && (
        <p className="text-center text-muted-foreground">Keine anwesenden Spieler.</p>
      )}

      {present.map((p) => {
        const url = `${location.origin}${location.pathname}#/karte/${p.token}`
        return (
          <article
            key={p.id}
            className="print-page mx-auto mb-8 max-w-md rounded-lg border bg-card p-6"
          >
            <header className="text-center space-y-1 border-b pb-4">
              <p className="text-sm text-muted-foreground">{state.eventName}</p>
              <h1 className="font-display text-3xl font-semibold">{p.nickname}</h1>
            </header>
            <div className="mt-4 flex flex-col items-center gap-3">
              <QRCodeSVG value={url} size={180} level="M" aria-label={`QR-Code zum Link für ${p.nickname}`} />
              <p className="break-all text-center text-xs text-muted-foreground">{url}</p>
            </div>
            {state.rotation && (
              <table className="mt-4 w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-1.5 font-semibold">Runde</th>
                    <th className="py-1.5 font-semibold">Tisch</th>
                    <th className="py-1.5 font-semibold text-right">Dauer</th>
                  </tr>
                </thead>
                <tbody>
                  {state.rotation.rounds.map((round, r) => (
                    <tr key={r} className="border-b last:border-0">
                      <td className="py-1.5">Runde {r + 1}</td>
                      <td className="py-1.5 font-medium">
                        {tableName.get(round[p.id]) ?? '–'}
                      </td>
                      <td className="py-1.5 text-right text-muted-foreground">
                        {state.rounds[r]?.durationMinutes ?? '–'} Min
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </article>
        )
      })}
    </main>
  )
}
