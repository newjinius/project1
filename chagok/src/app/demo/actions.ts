'use server'

import { createClient } from '@/lib/supabase/server'
import { localTimeISO, todayInTimezone } from '@/lib/utils/timezone'
import { SAMPLE_PHOTOS } from './sampleImages'

function toDoc(text: string) {
  return {
    type: 'doc',
    content: text.split('\n').map(line => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  }
}

const TZ = 'Asia/Seoul'

/**
 * 익명(둘러보기) 계정에 샘플 기록·스티커를 심는다. 멱등: 이미 기록이 있으면 건너뜀.
 * 히든 경로 /demo 에서만 호출(공개 버튼 없음, AI 체험용).
 */
export async function seedDemoData() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // 이미 데이터가 있으면 재시드 안 함
  const { count } = await supabase
    .from('entries')
    .select('id', { count: 'exact', head: true })
  if ((count ?? 0) > 0) return { success: true }

  // 1) 스티커
  const { data: stickers } = await supabase
    .from('stickers')
    .insert([
      { user_id: user.id, name: '기쁨', icon_key: 'heart', color: '#F1D5CF', sort_order: 0 },
      { user_id: user.id, name: '일상', icon_key: 'coffee', color: '#DCE7F3', sort_order: 1 },
      { user_id: user.id, name: '운동', icon_key: 'star', color: '#DFE9D5', sort_order: 2 },
    ])
    .select('id, name')

  const byName = (n: string) => stickers?.find(s => s.name === n)?.id

  // 2) 기록 (오늘~2일 전) — KST 벽시계 기준 ISO (서버가 UTC라 setHours 쓰면 9시간 어긋남)
  const todayStr = todayInTimezone(TZ)
  const at = (daysAgo: number, h: number, m: number) => {
    const d = new Date(`${todayStr}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() - daysAgo)
    const ds = d.toISOString().slice(0, 10)
    return localTimeISO(ds, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, TZ)
  }
  const seeds: { text: string; at: string; sticker?: string }[] = [
    { text: '아침 러닝 3km 완료 🏃 날씨가 선선해서 좋았다', at: at(0, 7, 20), sticker: '운동' },
    { text: '점심은 회사 앞 김치찌개. 든든하다', at: at(0, 12, 30), sticker: '일상' },
    { text: '오후에 카페에서 책 한 챕터 읽음', at: at(0, 15, 10) },
    { text: '친구랑 오랜만에 영화 봤다. 엔딩이 좋았어', at: at(1, 20, 0), sticker: '기쁨' },
    { text: '저녁 산책. 공기가 맑아서 기분 좋음', at: at(1, 21, 30), sticker: '일상' },
    { text: '드디어 프로젝트 마감! 수고했다 나 자신', at: at(2, 18, 45), sticker: '기쁨' },
    { text: '늦잠 자버림… 그래도 주말이니까', at: at(2, 10, 0) },
  ]

  const { data: entries } = await supabase
    .from('entries')
    .insert(
      seeds.map(s => ({
        user_id: user.id,
        content: toDoc(s.text),
        plain_text: s.text,
        recorded_at: s.at,
        recorded_timezone: TZ,
      })),
    )
    .select('id')

  // 3) 스티커 연결 (멀티로우 insert는 VALUES 순서대로 반환 → index로 매칭)
  if (entries && entries.length === seeds.length && stickers) {
    const links: { entry_id: string; sticker_id: string; user_id: string }[] = []
    seeds.forEach((s, i) => {
      if (!s.sticker) return
      const sid = byName(s.sticker)
      if (sid) links.push({ entry_id: entries[i].id, sticker_id: sid, user_id: user.id })
    })
    if (links.length > 0) await supabase.from('entry_stickers').insert(links)
  }

  // 4) 샘플 사진 첨부 — 가로형(단일) / 세로형(단일) / 가로+세로(다중)로 UI 검증 가능하게
  if (entries) {
    const plan: Record<number, (keyof typeof SAMPLE_PHOTOS)[]> = {
      0: ['landscape'],          // 아침 러닝 — 가로 단일
      2: ['landscape', 'portrait'], // 카페 책 — 다중
      3: ['portrait'],           // 영화 — 세로 단일
    }
    const attRows: { entry_id: string; user_id: string; storage_path: string; width: number; height: number; byte_size: number; sort_order: number }[] = []
    for (const [idxStr, keys] of Object.entries(plan)) {
      const entry = entries[Number(idxStr)]
      if (!entry) continue
      let sort = 0
      for (const k of keys) {
        const s = SAMPLE_PHOTOS[k]
        const buf = Buffer.from(s.base64, 'base64')
        const path = `${user.id}/${entry.id}/${crypto.randomUUID()}.webp`
        const { error } = await supabase.storage.from('entry-photos').upload(path, buf, { contentType: 'image/webp' })
        if (!error) {
          attRows.push({
            entry_id: entry.id, user_id: user.id, storage_path: path,
            width: s.width, height: s.height, byte_size: buf.length, sort_order: sort++,
          })
        }
      }
    }
    if (attRows.length > 0) await supabase.from('attachments').insert(attRows)
  }

  return { success: true }
}
