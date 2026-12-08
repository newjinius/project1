import { db } from '../db'

const SCHEMA_VERSION = 1

export async function exportData(): Promise<string> {
  const [storages, compartments, categories, stockLots, stockEvents, basketEntries, settings, weeklyGoals] =
    await Promise.all([
      db.storages.toArray(),
      db.compartments.toArray(),
      db.categories.toArray(),
      db.stockLots.toArray(),
      db.stockEvents.toArray(),
      db.basketEntries.toArray(),
      db.settings.toArray(),
      db.weeklyGoals.toArray(),
    ])

  return JSON.stringify({
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    storages, compartments, categories, stockLots,
    stockEvents, basketEntries, settings, weeklyGoals,
  }, null, 2)
}

export function downloadJSON(json: string) {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `냉장고경영일지_${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export interface ImportPreview {
  json: string
  storageCount: number
  stockCount: number
  exportedAt: string
  error?: string
}

export function parseImportFile(json: string): ImportPreview {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(json) as Record<string, unknown>
  } catch {
    return { json, storageCount: 0, stockCount: 0, exportedAt: '', error: 'JSON 파싱 오류' }
  }

  if (data.version !== SCHEMA_VERSION) {
    return {
      json, storageCount: 0, stockCount: 0, exportedAt: '',
      error: `스키마 버전 불일치 (파일: ${String(data.version)}, 현재: ${SCHEMA_VERSION})`,
    }
  }

  return {
    json,
    storageCount: Array.isArray(data.storages) ? data.storages.length : 0,
    stockCount:   Array.isArray(data.stockLots) ? data.stockLots.length : 0,
    exportedAt:   typeof data.exportedAt === 'string' ? data.exportedAt : '',
  }
}

export async function applyImport(json: string): Promise<void> {
  const data = JSON.parse(json) as Record<string, unknown[]>

  await db.transaction('rw',
    [db.storages, db.compartments, db.categories, db.stockLots,
     db.stockEvents, db.basketEntries, db.settings, db.weeklyGoals],
    async () => {
      await Promise.all([
        db.storages.clear(), db.compartments.clear(), db.categories.clear(),
        db.stockLots.clear(), db.stockEvents.clear(),
        db.basketEntries.clear(), db.settings.clear(), db.weeklyGoals.clear(),
      ])
      if (data.storages?.length)      await db.storages.bulkAdd(data.storages as never[])
      if (data.compartments?.length)  await db.compartments.bulkAdd(data.compartments as never[])
      if (data.categories?.length)    await db.categories.bulkAdd(data.categories as never[])
      if (data.stockLots?.length)     await db.stockLots.bulkAdd(data.stockLots as never[])
      if (data.stockEvents?.length)   await db.stockEvents.bulkAdd(data.stockEvents as never[])
      if (data.basketEntries?.length) await db.basketEntries.bulkAdd(data.basketEntries as never[])
      if (data.settings?.length)      await db.settings.bulkAdd(data.settings as never[])
      if (data.weeklyGoals?.length)   await db.weeklyGoals.bulkAdd(data.weeklyGoals as never[])
    }
  )
}
