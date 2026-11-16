import JSZip from 'jszip'
import type { AdminState, PublishedCard, PublishedEvent } from './types'

/**
 * Erzeugt die veröffentlichbaren Dateien aus dem Admin-State:
 *  - data/event.json
 *  - data/cards/<token>.json pro anwesendem Spieler (nur dessen Tischfolge)
 *  - data/README.txt (Ablege-Hinweis)
 * und packt sie in eine ZIP-Datei zum Download.
 */
export function buildPublishFiles(state: AdminState): { path: string; content: string }[] {
  if (!state.rotation) throw new Error('Es wurde noch keine Rotation berechnet.')
  const present = state.players.filter((p) => p.present)

  const event: PublishedEvent = {
    eventName: state.eventName,
    tables: state.tables.map((t) => ({ name: t.name })),
    rounds: state.rounds.map((r, i) => ({
      number: i + 1,
      durationMinutes: r.durationMinutes,
    })),
    currentRound: state.currentRound,
    publishedAt: new Date().toISOString(),
  }

  const files: { path: string; content: string }[] = [
    { path: 'data/event.json', content: JSON.stringify(event, null, 2) },
  ]

  const tableName = new Map(state.tables.map((t) => [t.id, t.name]))
  for (const p of present) {
    const card: PublishedCard = {
      nickname: p.nickname,
      schedule: state.rotation.rounds.map((round, i) => ({
        round: i + 1,
        table: tableName.get(round[p.id]) ?? '–',
      })),
    }
    files.push({
      path: `data/cards/${p.token}.json`,
      content: JSON.stringify(card, null, 2),
    })
  }

  files.push({
    path: 'data/README.txt',
    content: [
      'Diese Dateien wurden von der PnP-Speed-Dating-Rotation erzeugt.',
      '',
      'Ablage:',
      '1. Den Ordner "data" in das Verzeichnis public/ des Projekts kopieren,',
      '   sodass public/data/event.json und public/data/cards/... existieren.',
      '2. Änderungen committen und auf GitHub pushen:',
      '   git add public/data && git commit -m "Rotation veroeffentlicht" && git push',
      '3. Nach dem Deployment sind die Laufkarten über die persönlichen Links erreichbar.',
      '',
      'Hinweis: Alte Tokens funktionieren nach dem Löschen ihrer Datei nicht mehr.',
    ].join('\n'),
  })

  return files
}

export async function downloadPublishZip(state: AdminState): Promise<string> {
  const files = buildPublishFiles(state)
  const zip = new JSZip()
  for (const f of files) zip.file(f.path, f.content)
  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const name = `pnp-laufkarten-${new Date().toISOString().slice(0, 10)}.zip`
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
  return name
}
