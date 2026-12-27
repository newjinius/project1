// 레시피 원본 데이터 정규화 스크립트
// 사용법: node scripts/normalize-recipes.mjs
// - data/raw/mfds/COOKRCP01.json  (fetch-recipes.mjs 로 수집)
// - data/raw/mafra/info.json, irdnt.json (동일)
// → data/recipes.json (앱 번들에 포함)
// → data/recipes.report.json (파싱 검수용)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

// ── 로드 ──

function loadJson(path) {
  if (!existsSync(path)) return null
  return JSON.parse(readFileSync(path, 'utf8'))
}

const mfdsRaw = loadJson('data/raw/mfds/COOKRCP01.json')
const mafraInfo = loadJson('data/raw/mafra/info.json')
const mafraIrdnt = loadJson('data/raw/mafra/irdnt.json')
const mafraCourse = loadJson('data/raw/mafra/course.json')
const seedRaw = loadJson('data/ingredients.seed.json')
const seed = seedRaw?.ingredients ?? []

// ── 식재료 사전 조회 맵 ──

const nameToId = new Map()
for (const ing of seed) {
  nameToId.set(norm(ing.name), ing.id)
  for (const a of ing.aliases) nameToId.set(norm(a), ing.id)
}

// formOf 역방향: "다진 마늘" → 마늘 ID
const formOfMap = new Map()
for (const ing of seed) {
  if (ing.formOf) formOfMap.set(ing.id, ing.formOf)
}

function norm(s) {
  return s
    .replace(/\s+/g, '')
    .replace(/[·•●▶◆◇○□■]/g, '')
    .toLowerCase()
}

function matchIngredient(rawName) {
  if (!rawName) return undefined
  const n = norm(rawName)
  if (nameToId.has(n)) return nameToId.get(n)
  // Try stripping common prep words
  const stripped = n
    .replace(/다진|채썬|슬라이스|얇게썬|반으로자른|냉동|삶은|구운|손질한|볶은|불린|으깬|굵게썬|잘게썬|편썬|큼직하게썬|데친/g, '')
  if (stripped !== n && nameToId.has(stripped)) return nameToId.get(stripped)
  return undefined
}

// ── HTML → 안전 텍스트 ──

function htmlToText(s) {
  if (!s) return undefined
  const out = s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .split('\n').map(l => l.trim()).join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
  return out || undefined
}

// ── MFDS 재료 파싱 ──

// 괄호 안 콤마는 분리하지 않는 top-level 콤마 분리: "참치(캔, 30g), 두부(30g)" → ["참치(캔, 30g)", "두부(30g)"]
function splitTopComma(s) {
  const out = []
  let depth = 0, cur = ''
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1)
    if ((ch === ',' || ch === '、') && depth === 0) { out.push(cur); cur = '' }
    else cur += ch
  }
  if (cur) out.push(cur)
  return out.map(x => x.trim()).filter(Boolean)
}

// 괄호 균형 판정: 여는/닫는 괄호 수 일치 여부
function parensBalanced(s) {
  let depth = 0
  for (const ch of s) {
    if (ch === '(') depth++
    else if (ch === ')') { depth--; if (depth < 0) return false }
  }
  return depth === 0
}

// 재료 줄 분리: 괄호 균형이면 괄호 인식 분리, 불균형(원본 오타)이면 단순 콤마 분리 fallback.
// 예: "바지락(모시조개( 200g(30개), 양파 15g(2*4cm), ..." — 두번째 '('가 ')' 오타라
// 괄호 depth가 0으로 안 떨어져 전체가 1덩어리로 먹히는 문제 방어.
function splitIngredientLine(line) {
  if (parensBalanced(line)) return splitTopComma(line)
  return line.split(/[,、]\s*/).map(x => x.trim()).filter(Boolean)
}

// 재료명 정리: 불균형/트레일링 괄호 제거 후 베이스 이름. "바지락(모시조개(" → "바지락"
function cleanName(name) {
  let n = name.trim()
  // 트레일링 여는 괄호 제거: "바지락(모시조개(" → "바지락(모시조개"
  n = n.replace(/\(+\s*$/, '').trim()
  // 괄호 불균형이면 첫 '(' 이후 통째로 제거(동의어/설명 표기로 간주) → 베이스 이름
  if (!parensBalanced(n)) n = n.replace(/\(.*$/, '').trim()
  return n
}

function groupNameOrUndef(g, title) {
  const t = (g ?? '').trim()
  return (t && norm(t) !== norm(title)) ? t : undefined
}

function roleFromGroup(g) {
  if (!g) return 'main'
  if (/(양념|소스|드레싱|간장|된장|고추장|설탕|소금|식초|참기름|후추|청주|맛술|양념장|양념재료|소스재료)/.test(g)) return 'seasoning'
  if (/고명/.test(g)) return 'garnish'
  return 'sub'
}

// 식재료가 아닌 메타 라벨 (인분/기준/그룹명 단독)
const META_NAME = /^(\d+인분|\d+인분기준|기준|주재료|부재료|양념|양념재료|양념장|소스|소스재료|드레싱|고명|재료|육수|겉절이|기타|추가재료|가정간편식재료|간편식재료|필수재료|선택재료|데코)$/

function isMetaName(name) {
  return META_NAME.test(norm(name))
}

function splitAmountFromName(text) {
  const t = text.trim()
  if (!t) return null

  // "name (measure)" or "name(measure)" — amount starts with (
  const parenOnly = t.match(/^([^\d(]+?)\((.+)\)$/)
  if (parenOnly) return { name: parenOnly[1].trim(), amountText: `(${parenOnly[2]})` }

  // "name<space>amount" — amount starts with digit
  const spaceDigit = t.match(/^(.+?)\s+(\d[\s\S]*)$/)
  if (spaceDigit) return { name: spaceDigit[1].trim(), amountText: spaceDigit[2].trim() }

  // Keyword amounts at end (with space)
  const kwMatch = t.match(/^(.+?)\s+(약간|적당량|소량|기호에\s*따라|한\s*꼬집|조금|약|½|¼|¾)(.*)$/)
  if (kwMatch) return { name: kwMatch[1].trim(), amountText: (kwMatch[2] + kwMatch[3]).trim() }

  // Keyword amounts directly attached (no space): "소금적당량" → {name:"소금", amountText:"적당량"}
  const kwNoSpace = t.match(/^(.{2,}?)(적당량|약간|소량|조금)$/)
  if (kwNoSpace) return { name: kwNoSpace[1].trim(), amountText: kwNoSpace[2] }

  return { name: t, amountText: undefined }
}

function pushItem(ingredients, rawItem, currentGroup, recipeTitle) {
  const item = rawItem.trim()
  if (!item) return
  const parsed = splitAmountFromName(item)
  if (!parsed || !parsed.name) return
  const name = cleanName(parsed.name)
  if (!name || name.length > 20) return
  if (isMetaName(name)) return
  // 순수 수량/단위만 남은 토큰 제외 ("12g", "1/2개", "200ml" 등 — 재료명 아님)
  if (/^[\d./]+\s*(g|kg|ml|l|개|쪽|컵|큰술|작은술|스푼|줌|장|봉|포기|모|마리|cc|t|ts|T)?$/i.test(name)) return
  // 매칭: 베이스 이름 우선, 실패 시 원본 괄호 안 동의어로도 시도 ("바지락(모시조개)")
  let ingredientId = matchIngredient(name)
  if (!ingredientId) {
    const paren = parsed.name.match(/\(([^()]+)\)/)
    if (paren) ingredientId = matchIngredient(paren[1].trim())
  }
  const group = groupNameOrUndef(currentGroup, recipeTitle)
  ingredients.push({
    raw: item,
    name,
    ...(parsed.amountText ? { amountText: parsed.amountText } : {}),
    ...(group ? { group } : {}),
    role: roleFromGroup(group),
    ...(ingredientId ? { ingredientId } : {}),
  })
}

function parseMfdsIngredients(partsText, recipeTitle) {
  if (!partsText) return []
  const ingredients = []
  let currentGroup = undefined

  // <br> → 줄바꿈, 기타 태그 제거
  const cleaned = partsText.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  const lines = cleaned.split(/\r?\n/)

  for (const rawLine of lines) {
    let line = rawLine.trim().replace(/\s+/g, ' ')
    // 선두 불릿 기호 제거
    line = line.replace(/^[·•●▶◆◇○□■\-*\s]+/, '').trim()
    if (!line) continue

    // 인분/기준 메타 줄 스킵 ("2인분 기준", "2인분", "기준")
    if (/^\d+\s*인분(\s*기준)?$/.test(line) || /^기준$/.test(line)) continue

    // "[그룹명] 재료1(..), 재료2(..)" — 브래킷 라벨 + 인라인 재료 (콜론 없음)
    const bracket = line.match(/^\[([^\]]+)\]\s*(.*)$/)
    if (bracket) {
      currentGroup = groupNameOrUndef(bracket[1], recipeTitle)
      const rest = bracket[2].trim()
      if (!rest) continue // 브래킷만 있는 헤더
      for (const it of splitIngredientLine(rest)) pushItem(ingredients, it, currentGroup, recipeTitle)
      continue
    }

    // "그룹명 : 재료1, 재료2" — 콜론 그룹 라벨 (접두가 식재료명이 아닐 때만)
    const colon = line.match(/^([^:：(]{1,20})\s*[:：]\s*(.*)$/)
    if (colon && !matchIngredient(colon[1].trim())) {
      currentGroup = groupNameOrUndef(colon[1].trim(), recipeTitle)
      const rest = colon[2].trim()
      if (!rest) continue
      for (const it of splitIngredientLine(rest)) pushItem(ingredients, it, currentGroup, recipeTitle)
      continue
    }

    // 숫자/콤마 없는 짧은 줄 = 그룹 헤더 (식재료명 아닐 때)
    if (line.length <= 15 && !/\d/.test(line) && !line.includes(',') && !matchIngredient(line)) {
      currentGroup = groupNameOrUndef(line, recipeTitle)
      continue
    }

    // 일반 재료 줄 (괄호 인식 콤마 분리)
    for (const it of splitIngredientLine(line)) pushItem(ingredients, it, currentGroup, recipeTitle)
  }

  return ingredients
}

function parseMfdsSteps(row) {
  const steps = []
  for (let i = 1; i <= 20; i++) {
    const key = `MANUAL${String(i).padStart(2, '0')}`
    const imgKey = `MANUAL_IMG${String(i).padStart(2, '0')}`
    let text = htmlToText(row[key])?.trim()
    if (!text) continue
    // Remove leading "N. "
    text = text.replace(/^\d+\.\s*/, '')
    // Remove trailing single lowercase letter marker
    text = text.replace(/[a-z]$/, '')
    const imgUrl = row[imgKey]?.trim() || undefined
    steps.push({ order: steps.length + 1, text, ...(imgUrl ? { imageUrl: imgUrl } : {}) })
  }
  return steps
}

const warnings = []

// 원본 API에 재료 데이터 없는 레시피 수동 보완
const MANUAL_INGREDIENTS = {
  '691': [
    { name: '호박잎', role: 'main' },
    { name: '다슬기살', role: 'main' },
    { name: '달걀', role: 'sub' },
    { name: '부추', role: 'sub' },
    { name: '대파', role: 'sub' },
    { name: '국멸치', role: 'sub' },
    { name: '건다시마', role: 'sub' },
    { name: '된장', role: 'seasoning' },
    { name: '다진 마늘', role: 'seasoning' },
  ],
  '692': [
    { name: '양배추', role: 'main' },
    { name: '두부', role: 'main' },
    { name: '다진 돼지고기', role: 'main' },
    { name: '당근', role: 'sub' },
    { name: '양파', role: 'sub' },
    { name: '표고버섯', role: 'sub' },
    { name: '대파', role: 'sub' },
    { name: '밀가루', role: 'sub' },
    { name: '참기름', role: 'seasoning' },
    { name: '설탕', role: 'seasoning' },
    { name: '소금', role: 'seasoning' },
    { name: '후춧가루', role: 'seasoning' },
    { name: '토마토케첩', role: 'seasoning' },
    { name: '간장', role: 'seasoning' },
    { name: '매실액', role: 'seasoning' },
    { name: '다진 마늘', role: 'seasoning' },
  ],
  '799': [
    { name: '밀가루', role: 'main' },
    { name: '브로콜리', role: 'main' },
    { name: '달걀', role: 'sub' },
    { name: '우유', role: 'sub' },
    { name: '버터', role: 'sub' },
    { name: '그린빈', role: 'sub' },
    { name: '당근', role: 'sub' },
    { name: '양배추', role: 'sub' },
    { name: '홍파프리카', role: 'sub' },
    { name: '양파', role: 'sub' },
    { name: '청고추', role: 'sub' },
    { name: '실파', role: 'sub' },
    { name: '파슬리', role: 'sub' },
    { name: '닭육수', role: 'sub' },
    { name: '카레가루', role: 'seasoning' },
    { name: '식용유', role: 'seasoning' },
  ],
  '831': [
    { name: '곤약', role: 'main' },
    { name: '콩', role: 'main' },
    { name: '마늘', role: 'sub' },
    { name: '마늘쫑', role: 'sub' },
    { name: '파프리카', role: 'sub' },
    { name: '간장', role: 'seasoning' },
    { name: '흑설탕', role: 'seasoning' },
  ],
}

function parseMfdsRow(row) {
  const id = `mfds:${row.RCP_SEQ}`
  const title = row.RCP_NM?.trim()
  if (!title) return null

  let ingredients = parseMfdsIngredients(row.RCP_PARTS_DTLS, title)
  // 수동 보완
  if (ingredients.length === 0 && MANUAL_INGREDIENTS[row.RCP_SEQ]) {
    ingredients = MANUAL_INGREDIENTS[row.RCP_SEQ].map(ing => ({
      raw: ing.name,
      name: ing.name,
      role: ing.role,
      ...(matchIngredient(ing.name) ? { ingredientId: matchIngredient(ing.name) } : {}),
    }))
  }
  const steps = parseMfdsSteps(row)
  const tags = row.HASH_TAG ? row.HASH_TAG.split(/[,#\s]+/).filter(Boolean) : []

  // 인분 메타 추출 ("2인분 기준" 등)
  const servingsMatch = row.RCP_PARTS_DTLS?.match(/(\d+)\s*인분/)
  const servings = servingsMatch ? Number(servingsMatch[1]) : undefined

  // 파싱 검증: 실제 식재료가 하나도 없으면 review (자동 추천 제외)
  const matchedCount = ingredients.filter(i => i.ingredientId).length
  const parseStatus = ingredients.length === 0 ? 'review' : 'ok'
  if (ingredients.length === 0) {
    warnings.push({ id, msg: 'no ingredients parsed' })
  } else if (matchedCount === 0) {
    warnings.push({ id, msg: 'no ingredientId matched' })
  }

  const recipe = {
    id,
    source: { provider: 'mfds', originalId: row.RCP_SEQ, sourceName: '식품의약품안전처 조리식품 레시피 DB' },
    title,
    ...(servings ? { servings } : {}),
    ...(parseStatus !== 'ok' ? { parseStatus } : {}),
    ...(row.RCP_WAY2 ? { method: row.RCP_WAY2 } : {}),
    ...(row.RCP_PAT2 ? { dishType: row.RCP_PAT2 } : {}),
    ...(row.INFO_ENG && Number(row.INFO_ENG) > 0 ? { calories: Number(row.INFO_ENG) } : {}),
    ...(row.INFO_CAR || row.INFO_PRO || row.INFO_FAT || row.INFO_NA ? {
      nutrition: {
        ...(row.INFO_CAR ? { carb: Number(row.INFO_CAR) } : {}),
        ...(row.INFO_PRO ? { protein: Number(row.INFO_PRO) } : {}),
        ...(row.INFO_FAT ? { fat: Number(row.INFO_FAT) } : {}),
        ...(row.INFO_NA ? { sodium: Number(row.INFO_NA) } : {}),
      }
    } : {}),
    ...(row.ATT_FILE_NO_MK ? { imageUrl: row.ATT_FILE_NO_MK } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(htmlToText(row.RCP_NA_TIP) ? { tip: htmlToText(row.RCP_NA_TIP) } : {}),
    ingredients,
    steps,
  }
  return recipe
}

// ── MAFRA 재료 파싱 ──

function parseMafraRole(tyNm) {
  if (!tyNm) return 'unknown'
  if (tyNm === '주재료') return 'main'
  if (/(양념|소스)/.test(tyNm)) return 'seasoning'
  return 'sub'
}

function parseMafraIngredient(row) {
  const name = row.IRDNT_NM?.trim()
  if (!name) return null
  if (isMetaName(name)) return null // "주재료"/"양념"/"2인분" 등 메타행 방어
  const ingredientId = matchIngredient(name)
  return {
    raw: `${name} ${row.IRDNT_CPCTY ?? ''}`.trim(),
    name,
    ...(row.IRDNT_CPCTY ? { amountText: row.IRDNT_CPCTY } : {}),
    role: parseMafraRole(row.IRDNT_TY_NM),
    ...(ingredientId ? { ingredientId } : {}),
  }
}

function parseMafraSteps(courseRows) {
  return (courseRows ?? [])
    .slice()
    .sort((a, b) => Number(a.COOKING_NO) - Number(b.COOKING_NO))
    .map(r => {
      const text = htmlToText(r.COOKING_DC)?.trim()
      if (!text) return null
      const tip = htmlToText(r.STEP_TIP)?.trim()
      return { text, ...(tip ? { tip } : {}) }
    })
    .filter(Boolean)
    .map((s, i) => ({ order: i + 1, text: s.text, ...(s.tip ? { tip: s.tip } : {}) }))
}

function parseMafraRecipe(infoRow, irdntRows, courseRows) {
  const id = `mafra:${infoRow.RECIPE_ID}`
  const title = infoRow.RECIPE_NM_KO?.trim()
  if (!title) return null

  const minutesMatch = infoRow.COOKING_TIME?.match(/(\d+)/)
  const servingsMatch = infoRow.QNT?.match(/(\d+)/)
  const calMatch = infoRow.CALORIE?.match(/(\d+)/)

  const ingredients = irdntRows
    .sort((a, b) => a.IRDNT_SN - b.IRDNT_SN)
    .map(parseMafraIngredient)
    .filter(Boolean)
  const steps = parseMafraSteps(courseRows)

  const matchedCount = ingredients.filter(i => i.ingredientId).length
  const parseStatus = ingredients.length === 0 ? 'review' : 'ok'
  if (ingredients.length === 0) warnings.push({ id, msg: 'no ingredients parsed' })
  else if (matchedCount === 0) warnings.push({ id, msg: 'no ingredientId matched' })

  return {
    id,
    source: { provider: 'mafra', originalId: String(infoRow.RECIPE_ID), sourceName: '농림수산식품교육문화정보원' },
    title,
    ...(parseStatus !== 'ok' ? { parseStatus } : {}),
    ...(infoRow.NATION_NM ? { cuisine: infoRow.NATION_NM } : {}),
    ...(infoRow.TY_NM ? { dishType: infoRow.TY_NM } : {}),
    ...(minutesMatch ? { minutes: Number(minutesMatch[1]) } : {}),
    ...(servingsMatch ? { servings: Number(servingsMatch[1]) } : {}),
    ...(infoRow.LEVEL_NM ? { difficulty: infoRow.LEVEL_NM } : {}),
    ...(calMatch ? { calories: Number(calMatch[1]) } : {}),
    tags: [],
    ingredients,
    steps, // course.json(조리법 과정) 파싱
  }
}

// ── 중복 감지 ──

function normalizeTitle(t) {
  return t.replace(/[\s\-_·•]/g, '').toLowerCase()
}

function jaccard(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 0
  const intersection = [...setA].filter(x => setB.has(x)).length
  const union = new Set([...setA, ...setB]).size
  return intersection / union
}

function dedup(recipes) {
  const groups = new Map() // normTitle → first recipe id
  const result = []

  for (const recipe of recipes) {
    const nt = normalizeTitle(recipe.title)
    if (groups.has(nt)) {
      recipe.duplicateGroupId = groups.get(nt)
    } else {
      groups.set(nt, recipe.id)
    }
    result.push(recipe)
  }

  // Second pass: Jaccard similarity on ingredient names for same-title groups
  // (Already handled by exact title match above for now)
  return result
}

// ── 메인 ──

const recipes = []

if (mfdsRaw?.row) {
  console.log(`MFDS: ${mfdsRaw.row.length}건 처리 중...`)
  for (const row of mfdsRaw.row) {
    const r = parseMfdsRow(row)
    if (r) recipes.push(r)
  }
  console.log(`MFDS: ${recipes.length}건 변환 완료`)
} else {
  console.log('MFDS 원본 없음: data/raw/mfds/COOKRCP01.json')
}

const mfdsCount = recipes.length

if (mafraInfo?.row && mafraIrdnt?.row) {
  console.log(`MAFRA: ${mafraInfo.row.length}건 처리 중...`)
  const irdntByRecipe = new Map()
  for (const row of mafraIrdnt.row) {
    const id = row.RECIPE_ID
    if (!irdntByRecipe.has(id)) irdntByRecipe.set(id, [])
    irdntByRecipe.get(id).push(row)
  }
  const courseByRecipe = new Map()
  for (const row of (mafraCourse?.row ?? [])) {
    const id = row.RECIPE_ID
    if (!courseByRecipe.has(id)) courseByRecipe.set(id, [])
    courseByRecipe.get(id).push(row)
  }
  let mafraCount = 0, mafraWithSteps = 0
  for (const infoRow of mafraInfo.row) {
    const irdntRows = irdntByRecipe.get(infoRow.RECIPE_ID) ?? []
    const courseRows = courseByRecipe.get(infoRow.RECIPE_ID) ?? []
    const r = parseMafraRecipe(infoRow, irdntRows, courseRows)
    if (r) { recipes.push(r); mafraCount++; if (r.steps.length > 0) mafraWithSteps++ }
  }
  console.log(`MAFRA: ${mafraCount}건 변환 완료 (조리법 있음 ${mafraWithSteps}건)`)
} else {
  console.log('MAFRA 원본 없음: data/raw/mafra/info.json, irdnt.json')
}

const withDuplicates = dedup(recipes)

// 통계
const totalIngredients = recipes.reduce((s, r) => s + r.ingredients.length, 0)
const withIngredientId = recipes.reduce((s, r) => s + r.ingredients.filter(i => i.ingredientId).length, 0)
const matchRate = totalIngredients > 0 ? (withIngredientId / totalIngredients * 100).toFixed(1) : 0
const dups = withDuplicates.filter(r => r.duplicateGroupId).length

console.log(`\n결과: 총 ${withDuplicates.length}건 (MFDS ${mfdsCount}, MAFRA ${withDuplicates.length - mfdsCount})`)
console.log(`재료 매칭률: ${matchRate}% (${withIngredientId}/${totalIngredients})`)
console.log(`중복 그룹: ${dups}건`)
console.log(`파싱 경고: ${warnings.length}건`)

writeFileSync('data/recipes.json', JSON.stringify(withDuplicates))
writeFileSync('data/recipes.report.json', JSON.stringify({ matchRate: Number(matchRate), warnings }, null, 2))
console.log(`\n저장 완료: data/recipes.json, data/recipes.report.json`)
