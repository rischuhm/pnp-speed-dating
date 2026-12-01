import { useState } from 'react'
import { Check, Copy, Pencil, RefreshCw, Trash2, UserPlus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import type { AdminState } from '@/lib/types'

interface Props {
  state: AdminState
  onChange: (s: AdminState) => void
}

export default function PlayersPanel({ state, onChange }: Props) {
  const [newName, setNewName] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const addPlayer = (nickname: string) => {
    const name = nickname.trim()
    if (!name) return
    if (state.players.some((p) => p.nickname.toLowerCase() === name.toLowerCase())) return
    onChange({
      ...state,
      players: [
        ...state.players,
        { id: crypto.randomUUID(), nickname: name, present: true, token: crypto.randomUUID() },
      ],
    })
  }

  const addBulk = () => {
    const names = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const existing = new Set(state.players.map((p) => p.nickname.toLowerCase()))
    const fresh = names.filter((n) => !existing.has(n.toLowerCase()))
    if (fresh.length === 0) return
    onChange({
      ...state,
      players: [
        ...state.players,
        ...fresh.map((nickname) => ({
          id: crypto.randomUUID(),
          nickname,
          present: true,
          token: crypto.randomUUID(),
        })),
      ],
    })
    setBulkText('')
  }

  const cardUrl = (token: string) =>
    `${location.origin}${location.pathname}#/karte/${token}`

  const copyLink = async (id: string, token: string) => {
    try {
      await navigator.clipboard.writeText(cardUrlFallback(token))
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      window.prompt('Link zum Kopieren:', cardUrlFallback(token))
    }
  }

  const cardUrlFallback = (token: string) => cardUrl(token)

  return (
    <div className="space-y-6">
      {/* Hinzufügen */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-4" aria-label="Spieler hinzufügen">
        <h2 className="font-display text-xl font-semibold flex items-center gap-2">
          <UserPlus size={20} aria-hidden /> Spieler hinzufügen
        </h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            addPlayer(newName)
            setNewName('')
          }}
        >
          <label htmlFor="new-player" className="sr-only">
            Spitzname
          </label>
          <Input
            id="new-player"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Spitzname"
            className="touch-target"
          />
          <Button type="submit" className="touch-target shrink-0" disabled={!newName.trim()}>
            <UserPlus size={16} aria-hidden /> Hinzufügen
          </Button>
        </form>
        <div className="space-y-2">
          <label htmlFor="bulk-import" className="text-sm font-medium">
            Mehrere auf einmal (ein Name pro Zeile)
          </label>
          <Textarea
            id="bulk-import"
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={5}
            placeholder={'Beispiel – bitte ersetzen:\nAnna\nBen\nClara'}
            aria-describedby="bulk-import-hint"
          />
          <p id="bulk-import-hint" className="text-xs text-muted-foreground">
            Die vorgegebenen Namen sind nur ein Beispiel-Platzhalter und werden nicht
            übernommen – eingetragen wird nur, was du selbst eintippst oder einfügst.
          </p>
          <Button
            variant="secondary"
            className="touch-target"
            onClick={addBulk}
            disabled={!bulkText.trim()}
          >
            <Users size={16} aria-hidden /> Liste übernehmen
          </Button>
        </div>
      </section>

      {/* Liste */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-3" aria-label="Spielerliste">
        <h2 className="font-display text-xl font-semibold">
          Spielerliste ({state.players.filter((p) => p.present).length} anwesend /{' '}
          {state.players.length} gesamt)
        </h2>
        {state.players.length === 0 ? (
          <p className="text-muted-foreground">Noch keine Spieler eingetragen.</p>
        ) : (
          <ul className="divide-y">
            {state.players.map((p) => (
              <li key={p.id} className="py-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={p.present}
                  aria-label={`${p.nickname}: ${p.present ? 'anwesend' : 'abwesend'} – umschalten`}
                  onClick={() =>
                    onChange({
                      ...state,
                      players: state.players.map((q) =>
                        q.id === p.id ? { ...q, present: !q.present } : q,
                      ),
                    })
                  }
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors touch-target ${
                    p.present ? 'bg-primary' : 'bg-muted'
                  }`}
                >
                  <span
                    className={`absolute left-0.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-primary-foreground transition-transform ${
                      p.present ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
                {editingId === p.id ? (
                  <form
                    className="flex items-center gap-2 flex-1 min-w-0"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const name = editingName.trim()
                      if (name) {
                        onChange({
                          ...state,
                          players: state.players.map((q) =>
                            q.id === p.id ? { ...q, nickname: name } : q,
                          ),
                        })
                      }
                      setEditingId(null)
                    }}
                  >
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="touch-target"
                      aria-label="Spitzname bearbeiten"
                      autoFocus
                    />
                    <Button type="submit" size="sm" className="touch-target">
                      <Check size={16} aria-hidden />
                      <span className="sr-only">Speichern</span>
                    </Button>
                  </form>
                ) : (
                  <span
                    className={`flex-1 min-w-0 truncate font-medium ${
                      p.present ? '' : 'text-muted-foreground line-through'
                    }`}
                  >
                    {p.nickname}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="touch-target"
                    aria-label={`Link für ${p.nickname} kopieren`}
                    onClick={() => copyLink(p.id, p.token)}
                  >
                    {copiedId === p.id ? (
                      <Check size={16} className="text-primary" aria-hidden />
                    ) : (
                      <Copy size={16} aria-hidden />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="touch-target"
                    aria-label={`${p.nickname} umbenennen`}
                    onClick={() => {
                      setEditingId(p.id)
                      setEditingName(p.nickname)
                    }}
                  >
                    <Pencil size={16} aria-hidden />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="touch-target"
                        aria-label={`Link für ${p.nickname} neu generieren`}
                      >
                        <RefreshCw size={16} aria-hidden />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Link neu generieren?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {p.nickname} erhält einen neuen persönlichen Link. Der alte Link
                          funktioniert danach nicht mehr, sobald du die Laufkarten erneut
                          veröffentlichst (die alte Datei wird dann nicht mehr bereitgestellt).
                          Lokale Notizen auf dem alten Link bleiben auf dem jeweiligen Gerät
                          erhalten, sind aber über den neuen Link nicht sichtbar.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="touch-target">Abbrechen</AlertDialogCancel>
                        <AlertDialogAction
                          className="touch-target"
                          onClick={() =>
                            onChange({
                              ...state,
                              players: state.players.map((q) =>
                                q.id === p.id ? { ...q, token: crypto.randomUUID() } : q,
                              ),
                            })
                          }
                        >
                          Neu generieren
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="touch-target text-destructive"
                        aria-label={`${p.nickname} löschen`}
                      >
                        <Trash2 size={16} aria-hidden />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{p.nickname} löschen?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Der Eintrag wird entfernt. Bereits veröffentlichte Laufkarten-Dateien
                          bleiben auf GitHub bestehen, bis du sie dort löschst.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="touch-target">Abbrechen</AlertDialogCancel>
                        <AlertDialogAction
                          className="touch-target"
                          onClick={() =>
                            onChange({
                              ...state,
                              players: state.players.filter((q) => q.id !== p.id),
                            })
                          }
                        >
                          Löschen
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
