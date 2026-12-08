// 공공 레시피 API 원본 수집 스크립트 (Node 18 이상, 추가 패키지 없음)
// 사용법: 프로젝트 폴더에서 `node scripts/fetch-recipes.mjs`
// - .env의 MFDS_API_KEY(식품안전나라), MAFRA_API_KEY(농정원, 선택)를 읽는다.
// - 원본 응답을 data/raw/ 아래에 그대로 저장한다. 키는 파일에 기록하지 않는다.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';

function loadEnv() {
  if (!existsSync('.env')) return {};
  return Object.fromEntries(
    readFileSync('.env', 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
  );
}

const env = { ...loadEnv(), ...process.env };
const PAGE = 1000; // 두 API 모두 한 번에 최대 1,000건
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`JSON 아님: ${text.slice(0, 200)}`);
  }
}

async function fetchMfds(key) {
  const rows = [];
  let total = Infinity;
  for (let start = 1; start <= total; start += PAGE) {
    const end = start + PAGE - 1;
    const j = await getJson(`http://openapi.foodsafetykorea.go.kr/api/${key}/COOKRCP01/json/${start}/${end}`);
    const body = j.COOKRCP01;
    if (!body || body.RESULT?.CODE !== 'INFO-000') throw new Error(`COOKRCP01 오류: ${JSON.stringify(body?.RESULT ?? j)}`);
    total = Number(body.total_count);
    rows.push(...(body.row ?? []));
    console.log(`COOKRCP01 ${start}-${end}: 누적 ${rows.length}/${total}`);
    await sleep(500);
  }
  return { fetchedAt: new Date().toISOString(), total_count: total, row: rows };
}

async function fetchMafra(key, grid) {
  const rows = [];
  let total = Infinity;
  for (let start = 1; start <= total; start += PAGE) {
    const end = start + PAGE - 1;
    const j = await getJson(`http://211.237.50.150:7080/openapi/${key}/json/${grid}/${start}/${end}`);
    const body = j[grid];
    if (!body || body.result?.code !== 'INFO-000') throw new Error(`${grid} 오류: ${JSON.stringify(body?.result ?? j)}`);
    total = Number(body.totalCnt);
    rows.push(...(body.row ?? []));
    console.log(`${grid} ${start}-${end}: 누적 ${rows.length}/${total}`);
    await sleep(500);
  }
  return { fetchedAt: new Date().toISOString(), totalCnt: total, row: rows };
}

function save(path, data) {
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
  console.log(`저장: ${path} (${data.row.length}건)`);
}

if (env.MFDS_API_KEY) {
  save('data/raw/mfds/COOKRCP01.json', await fetchMfds(env.MFDS_API_KEY));
} else {
  console.log('MFDS_API_KEY 없음: 식품안전나라 수집 건너뜀');
}

if (env.MAFRA_API_KEY) {
  const grids = {
    info: 'Grid_20150827000000000226_1',
    irdnt: 'Grid_20150827000000000227_1',
    course: 'Grid_20150827000000000228_1',
  };
  for (const [name, grid] of Object.entries(grids)) {
    save(`data/raw/mafra/${name}.json`, await fetchMafra(env.MAFRA_API_KEY, grid));
  }
} else {
  console.log('MAFRA_API_KEY 없음: 농정원 수집 건너뜀 (data.mafra.go.kr에서 발급)');
}
