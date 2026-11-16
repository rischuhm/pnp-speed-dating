import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Lock, LogOut, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AdminState } from '@/lib/types'
import { loadAdminState, saveAdminState } from '@/lib/storage'
import {
  endSession,
  isSessionAuthenticated,
  markSessionAuthenticated,
  sha256Hex,
  verifyPasscode,
} from '@/lib/auth'
import PlayersPanel from '@/components/admin/PlayersPanel'
import SettingsPanel from '@/components/admin/SettingsPanel'
import RotationPanel from '@/components/admin/RotationPanel'
import DangerPanel from '@/components/admin/DangerPanel'

export default function Admin() {
  const [state, setState] = useState<AdminState | null>(null)
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    const s = loadAdminState()
    setState(s)
    setAuthenticated(s.passcodeHash !== null && isSessionAuthenticated())
  }, [])

  const update = useCallback((next: AdminState) => {
    setState(next)
    saveAdminState(next)
  }, [])

  if (!state) return null

  if (!authenticated) {
    return (
      <PasscodeGate
        state={state}
        onAuthenticated={(next) => {
          if (next) update(next)
          markSessionAuthenticated()
          setAuthenticated(true)
        }}
      />
    )
  }

  return (
    <main className="min-h-dvh px-4 py-6 md:py-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" className="touch-target" aria-label="Zur Startseite">
              <Link to="/">
                <ArrowLeft size={18} aria-hidden />
              </Link>
            </Button>
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-semibold">Orga-Bereich</h1>
              <p className="text-sm text-muted-foreground">{state.eventName}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            className="touch-target"
            onClick={() => {
              endSession()
              setAuthenticated(false)
            }}
          >
            <LogOut size={16} aria-hidden /> Abmelden
          </Button>
        </header>

        <div className="rounded-lg border border-primary/40 bg-card p-4 flex gap-3 text-sm">
          <ShieldAlert className="text-primary shrink-0 mt-0.5" size={18} aria-hidden />
          <p className="text-muted-foreground">
            <strong className="text-foreground">Hinweis zur Sicherheit:</strong> Der Passcode-Schutz
            ist reine Client-Obfuskation – alle Orga-Daten liegen unverschlüsselt im localStorage
            dieses Browsers und sind für jede Person mit Zugriff auf dieses Gerät lesbar. Es gibt
            keinen Serverschutz. Die Spielerdaten verlassen diesen Browser nicht.
          </p>
        </div>

        <Tabs defaultValue="spieler">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="spieler" className="touch-target flex-none h-11">
              Spieler ({state.players.filter((p) => p.present).length}/{state.players.length})
            </TabsTrigger>
            <TabsTrigger value="einstellungen" className="touch-target flex-none h-11">
              Einstellungen
            </TabsTrigger>
            <TabsTrigger value="rotation" className="touch-target flex-none h-11">
              Rotation & Veröffentlichen
            </TabsTrigger>
            <TabsTrigger value="daten" className="touch-target flex-none h-11">
              Daten & Datenschutz
            </TabsTrigger>
          </TabsList>
          <TabsContent value="spieler" className="mt-4">
            <PlayersPanel state={state} onChange={update} />
          </TabsContent>
          <TabsContent value="einstellungen" className="mt-4">
            <SettingsPanel state={state} onChange={update} />
          </TabsContent>
          <TabsContent value="rotation" className="mt-4">
            <RotationPanel state={state} onChange={update} />
          </TabsContent>
          <TabsContent value="daten" className="mt-4">
            <DangerPanel state={state} onChange={update} />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}

/** Passcode-Gate: beim ersten Mal Passcode setzen, danach prüfen. */
function PasscodeGate({
  state,
  onAuthenticated,
}: {
  state: AdminState
  onAuthenticated: (nextState: AdminState | null) => void
}) {
  const isSetup = state.passcodeHash === null
  const [passcode, setPasscode] = useState('')
  const [passcode2, setPasscode2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (isSetup) {
        if (passcode.length < 4) {
          setError('Der Passcode muss mindestens 4 Zeichen lang sein.')
          return
        }
        if (passcode !== passcode2) {
          setError('Die Passcodes stimmen nicht überein.')
          return
        }
        const hash = await sha256Hex(passcode)
        onAuthenticated({ ...state, passcodeHash: hash })
      } else {
        const ok = await verifyPasscode(passcode, state.passcodeHash!)
        if (!ok) {
          setError('Falscher Passcode.')
          return
        }
        onAuthenticated(null)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-dvh flex items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-lg border bg-card p-6 space-y-4"
      >
        <div className="text-center space-y-2">
          <Lock className="mx-auto text-primary" size={32} aria-hidden />
          <h1 className="font-display text-2xl font-semibold">
            {isSetup ? 'Passcode festlegen' : 'Orga-Bereich entsperren'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isSetup
              ? 'Dieser Passcode schützt den Orga-Bereich auf diesem Gerät. Merke ihn dir gut – es gibt keine Wiederherstellung.'
              : 'Bitte gib den Admin-Passcode ein.'}
          </p>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="passcode" className="text-sm font-medium">
              Passcode
            </label>
            <Input
              id="passcode"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              className="mt-1 touch-target"
              autoFocus
            />
          </div>
          {isSetup && (
            <div>
              <label htmlFor="passcode2" className="text-sm font-medium">
                Passcode wiederholen
              </label>
              <Input
                id="passcode2"
                type="password"
                value={passcode2}
                onChange={(e) => setPasscode2(e.target.value)}
                autoComplete="new-password"
                className="mt-1 touch-target"
              />
            </div>
          )}
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full touch-target" disabled={busy}>
            {isSetup ? 'Passcode setzen & öffnen' : 'Entsperren'}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Der Passcode wird nur als SHA-256-Hash lokal gespeichert. Das ist Obfuskation, kein
          echter Serverschutz.
        </p>
      </form>
    </main>
  )
}
