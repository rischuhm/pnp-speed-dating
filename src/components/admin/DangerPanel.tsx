import { useRef, useState } from 'react'
import { Download, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { clearAdminState, exportAdminState, parseAdminStateImport } from '@/lib/storage'
import { endSession } from '@/lib/auth'
import { defaultAdminState } from '@/lib/types'

interface Props {
  state: AdminState
  onChange: (s: AdminState) => void
}

export default function DangerPanel({ state, onChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importOk, setImportOk] = useState(false)

  const importBackup = async (file: File) => {
    setImportError(null)
    setImportOk(false)
    try {
      const text = await file.text()
      const parsed = parseAdminStateImport(text)
      onChange(parsed)
      setImportOk(true)
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Import fehlgeschlagen.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Datenschutz */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-3" aria-label="Datenschutz">
        <h2 className="font-display text-xl font-semibold flex items-center gap-2">
          <ShieldCheck size={20} className="text-primary" aria-hidden /> Datenschutz
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
          <li>
            Diese App verwendet keine Tracker, keine Cookies und keine Analyse-Dienste.
          </li>
          <li>
            Alle Orga-Daten (Spielernamen, Rotation, Passcode-Hash) liegen ausschließlich im
            localStorage dieses Browsers und werden nicht übertragen.
          </li>
          <li>
            Beim Veröffentlichen werden nur die Spitznamen und die jeweils eigene Tischfolge als
            statische JSON-Dateien auf GitHub Pages bereitgestellt. Jede Laufkarte ist nur über
            ihren zufälligen, langen Link erreichbar; der Laufplan anderer Spieler ist nicht
            einsehbar.
          </li>
          <li>
            Notizen der Spieler werden nur lokal auf deren Gerät gespeichert (IndexedDB), niemals
            übertragen.
          </li>
          <li>
            Zur vollständigen Löschung: „Alle Veranstaltungsdaten löschen" unten ausführen und die
            Dateien unter <code className="bg-muted px-1 rounded">public/data/</code> im
            GitHub-Repo entfernen. Spieler löschen zusätzlich ihre Browserdaten für diese Seite.
          </li>
        </ul>
      </section>

      {/* Backup */}
      <section className="rounded-lg border bg-card p-4 md:p-6 space-y-3" aria-label="Sicherung">
        <h2 className="font-display text-xl font-semibold">Sicherung (Export / Import)</h2>
        <p className="text-sm text-muted-foreground">
          Der komplette Orga-Stand (inkl. Tokens und Passcode-Hash) lässt sich als JSON-Datei
          sichern und wiederherstellen – z. B. für einen Gerätewechsel des Orga-Teams.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="touch-target" onClick={() => exportAdminState(state)}>
            <Download size={16} aria-hidden /> Sicherung herunterladen
          </Button>
          <Button
            variant="secondary"
            className="touch-target"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={16} aria-hidden /> Sicherung einspielen
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            aria-label="Sicherungsdatei auswählen"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importBackup(f)
              e.target.value = ''
            }}
          />
        </div>
        {importError && (
          <p className="text-sm text-destructive" role="alert">
            {importError}
          </p>
        )}
        {importOk && (
          <p className="text-sm text-primary" role="status">
            Sicherung erfolgreich eingespielt.
          </p>
        )}
      </section>

      {/* Gefahrenzone */}
      <section
        className="rounded-lg border border-destructive/50 bg-card p-4 md:p-6 space-y-3"
        aria-label="Gefahrenzone"
      >
        <h2 className="font-display text-xl font-semibold text-destructive">Gefahrenzone</h2>
        <p className="text-sm text-muted-foreground">
          Löscht alle Veranstaltungsdaten in diesem Browser unwiderruflich: Spielerliste,
          Einstellungen, Rotation und den Passcode. Bereits auf GitHub veröffentlichte Dateien
          musst du dort separat entfernen.
        </p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="touch-target">
              <Trash2 size={16} aria-hidden /> Alle Veranstaltungsdaten löschen
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Wirklich alles löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                Alle lokalen Veranstaltungsdaten werden unwiderruflich gelöscht. Diese Aktion kann
                nicht rückgängig gemacht werden. Danach wirst du abgemeldet.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="touch-target">Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                className="touch-target"
                onClick={() => {
                  clearAdminState()
                  endSession()
                  onChange(defaultAdminState())
                  location.hash = '#/'
                  location.reload()
                }}
              >
                Endgültig löschen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  )
}
