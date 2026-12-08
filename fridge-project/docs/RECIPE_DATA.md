# 레시피 데이터·식재료 사전 설계

확인일: 2026-11-25. 아래 필드와 건수는 각 기관 페이지와 `sample` 키로 실제 호출한 응답(data/api-samples/)에서 확인한 것만 적었다. 확인하지 못한 것은 '미확인'으로 표시한다.

## 1. 데이터 소스 조사 결과

### 1-1. 식품의약품안전처 조리식품의 레시피 DB (COOKRCP01)
- 페이지: 식품안전나라 https://www.foodsafetykorea.go.kr/api/openApiInfo.do?svc_no=COOKRCP01 , 공공데이터포털 https://www.data.go.kr/data/15060073/openapi.do
- 요청 형식: `http://openapi.foodsafetykorea.go.kr/api/{keyId}/COOKRCP01/{xml|json}/{startIdx}/{endIdx}[/변수=값&...]`
- 전체 파일: `http://openapi.foodsafetykorea.go.kr/api/{인증키}/COOKRCP01/file`, 사이트에 CSV 다운로드 버튼도 있음.
- 선택 인자: `RCP_NM`(메뉴명), `RCP_PARTS_DTLS`(재료정보), `CHNG_DT`(YYYYMMDD, 그 날짜 이후 변경 자료), `RCP_PAT2`(요리종류).
- 메타: 최초개방 2017-12-19, 최종수정 2021-08-03, 업데이트주기 '상시', 'API호출제한 1000'(호출당 최대 건수인지 일일 한도인지 페이지에 설명 없음 → 실제 키로 확인 필요).
- 출력 필드(55개): `RCP_SEQ`, `RCP_NM`, `RCP_WAY2`(조리방법), `RCP_PAT2`(요리종류), `INFO_WGT`(중량 1인분), `INFO_ENG`, `INFO_CAR`, `INFO_PRO`, `INFO_FAT`, `INFO_NA`, `HASH_TAG`, `ATT_FILE_NO_MAIN`(이미지 소), `ATT_FILE_NO_MK`(이미지 대), `RCP_PARTS_DTLS`(재료정보), `MANUAL01`~`MANUAL20`, `MANUAL_IMG01`~`MANUAL_IMG20`, `RCP_NA_TIP`(저감 조리법 TIP).
- 실제 응답 `total_count`: `"1156"` (문자열).
- 조리 시간, 인분, 난이도 필드는 없다.
- 이용 조건: 공공데이터포털 표기 '이용허락범위 제한 없음', 무료. 공공누리 유형 표기는 없고 이미지 이용 조건도 따로 적혀 있지 않다.

샘플에서 확인한 데이터 특성 (파서 설계에 반영):
- `RCP_PARTS_DTLS`는 자유 텍스트다. 첫 줄에 요리명이 반복되거나(`새우두부계란찜`), 소제목 줄(`고명`, `●양념장 :`, `·양념장 :`), `[1인분]` 접두어, 줄바꿈으로 끊긴 목록이 섞여 있다. 분량은 `75g(3/4모)`, `약간`, `300ml(1½컵)` 형태.
- `MANUALxx` 끝에 `a`, `b`, `c` 같은 문자가 붙어 있는 경우가 있다(`...데쳐 건진다.a`). 단계 번호(`1. `)가 본문에 포함된다.
- 단계가 중간에 비어 있을 수 있다(RCP_SEQ 33: `MANUAL01`, `MANUAL04` 비어 있고 `MANUAL05`는 있음). 비어 있는 칸을 건너뛰고 순서대로 압축한다.
- `INFO_WGT`가 비어 있을 수 있고, 수치 필드는 모두 문자열이다.
- `RCP_PAT2` 값으로 `반찬`, `국&찌개`를 확인했다. 전체 값 목록은 미확인.
- 이미지 URL이 `http://` 이다. HTTPS로 서비스하는 PWA에서는 혼합 콘텐츠로 차단되거나 자동 업그레이드될 수 있으므로 표시 여부를 실제로 테스트해야 한다.

#### 실제 인증키로 전체 수집해 확인한 값 (2026-11-25)
- 1~1000, 1001~1200 두 번 호출로 전체 1,156건 수신(둘 다 `INFO-000`). 한 번 호출에 1,000건까지 받을 수 있음을 확인. 일일 호출 한도는 미확인.
- 필드 55개 모두 존재, `RCP_SEQ`는 18~3781 사이에서 1,156개 모두 고유(연속 번호 아님).
- `RCP_PAT2`: 반찬 574, 일품 181, 후식 142, 밥 119, 국&찌개 103, 기타 37.
- `RCP_WAY2`: 끓이기 326, 기타 310, 굽기 259, 볶기 108, 찌기 82, 튀기기 71.
- 빈 값: `INFO_WGT` 871건, `HASH_TAG` 799건, `RCP_NA_TIP` 54건, `RCP_PARTS_DTLS` 3건, `MANUAL01` 3건, `ATT_FILE_NO_MK` 1건. `INFO_ENG`는 빈 값 없음.
- 단계: 총 6,717개, 단계 사이가 비어 있는 레시피 1건, 끝에 영문 소문자 표식이 붙은 단계 17개.
- 대표 이미지 URL: `http://` 2,215개, `https://` 94개(모두 www.foodsafetykorea.go.kr). 표시 전 https로 바꿔 불러지는지 확인 필요.
- 재료 텍스트: 2,712줄, 약 13,000개 항목. `●` 등 기호로 시작하는 줄 316개, `양념 :`처럼 콜론 소제목으로 시작하는 줄 439개, `[2인분]`·`[주재료]` 같은 대괄호 태그 63개, `<br>` HTML 태그가 들어간 레시피 27건, `2인분 기준` 같은 분량 기준 줄이 섞여 있음. 재료명과 괄호가 붙어 있는 경우가 많다(`양파(1/2개)`).
- 식재료 사전 매칭률(간이 파서 기준): 사전 0.1 초안은 재료 출현 기준 62.4%, 빈도 상위 미매칭 재료를 보강한 0.2는 78.0%. 레시피 재료가 전부 사전에 있는 레시피 149건, 80% 이상 매칭 617건. 나머지는 정식 파서와 사전 보강으로 올린다.

### 1-2. 농림수산식품교육문화정보원 레시피 기본정보 / 재료정보 / 과정정보
같은 기관이 데이터를 농림축산식품 공공데이터 포털(data.mafra.go.kr)에서 제공하고, 공공데이터포털(data.go.kr)에는 기본정보(15057205)와 재료정보(15058981)가 연계 등록돼 있다. 세 API는 `RECIPE_ID`로 연결된다.

| API | 서비스 ID | 실제 totalCnt | 응답 필드 |
| --- | --- | --- | --- |
| 레시피 기본정보 (TI_RECIPE_INFO) | Grid_20150827000000000226_1 | 537 (레시피 수) | ROW_NUM, RECIPE_ID, RECIPE_NM_KO, SUMRY, NATION_CODE, NATION_NM, TY_CODE, TY_NM, COOKING_TIME, CALORIE, QNT, LEVEL_NM, IRDNT_CODE, PC_NM |
| 레시피 재료정보 (TI_RECIPE_IRDNT) | Grid_20150827000000000227_1 | 6104 (재료 행 수) | ROW_NUM, RECIPE_ID, IRDNT_SN, IRDNT_NM, IRDNT_CPCTY, IRDNT_TY_CODE, IRDNT_TY_NM |
| 레시피 과정정보 | Grid_20150827000000000228_1 | 3022 (단계 행 수) | ROW_NUM, RECIPE_ID, COOKING_NO, COOKING_DC, STEP_TIP |

- 요청 형식: `http://211.237.50.150:7080/openapi/{API_KEY}/{xml|json}/{서비스ID}/{START_INDEX}/{END_INDEX}`, 선택 `RECIPE_ID`. 2018년 1월부터 도메인 대신 이 IP 주소를 쓴다고 페이지에 안내돼 있다.
- 한 번에 최대 1,000건(sample 키는 5건). 기본정보 페이지 표기 신청가능 트래픽 '제한없음'.
- 데이터 특성: `COOKING_TIME`은 `"60분"`, `CALORIE`는 `"580Kcal"`, `QNT`는 `"4인분"` 같은 문자열. `LEVEL_NM` 값으로 `보통`, `초보환영` 확인. `PC_NM`(가격)은 비어 있을 수 있음. `IRDNT_CODE`는 이름과 달리 `"곡류"` 같은 텍스트. `IRDNT_CPCTY`는 `"4컵"`, `"1/2모"`, `"200g"`. `IRDNT_TY_NM`은 `주재료`만 확인했고 다른 값은 미확인.
- 기본정보 응답에는 이미지 필드가 없다.
- 이용 조건: data.go.kr의 기본정보·재료정보는 '이용허락범위 제한 없음', 무료, 자동승인. data.mafra.go.kr 상세 페이지는 이용허락범위 칸이 비어 있다. 과정정보의 data.go.kr 등록 여부는 미확인.

### 1-3. 추가 후보
- 농촌진흥청 메뉴젠: 농식품올바로(koreanfood.rda.go.kr) 웹 서비스로 안내돼 있고, 레시피를 받아올 수 있는 공개 API는 찾지 못했다. MVP 제외, BACKLOG에 기록.
- TheMealDB: 테스트 키 `1`은 개발·교육용으로 쓸 수 있지만, 앱스토어에 공개 출시하려면 유료 서포터가 되어야 한다고 안내한다. 영어·서양 요리 중심이고 이미지 이용 조건은 API 페이지에 없다. MVP 제외.

### 1-4. 결론과 남은 확인
- MVP 소스: COOKRCP01 + 농정원 3종. 둘 다 무료이고 포털 표기상 이용 제한이 없다.
- 공개 배포 전 확인할 것(현재 미확인):
  1. 상업적 이용·변경(가공) 허용 여부를 공공누리 유형 또는 제공기관 문의로 확정. 포털 표기 '제한 없음'만 확인한 상태다.
  2. COOKRCP01 이미지의 저장·재배포 가능 여부. 그전까지 이미지는 다운로드·재호스팅하지 않고 원본 URL만 저장하며, 표시할 때 출처를 함께 적는다.
  3. COOKRCP01 'API호출제한 1000'의 의미, 실제 인증키 응답이 sample 응답과 같은 구조인지.
- 개인 사용 단계에서는 위 정책으로 진행하고, 공개 출시 전 체크리스트로 남긴다.

## 2. 수집·저장 파이프라인
```text
scripts/fetch-recipes.mjs  (.env의 MFDS_API_KEY, MAFRA_API_KEY 사용, 사용자 PC에서 수동 실행)
  → data/raw/mfds/*.json, data/raw/mafra/{info,irdnt,course}/*.json   원본 그대로 보관 (커밋 여부는 용량 보고 결정)
scripts/normalize-recipes.ts
  → data/recipes.json        공통 스키마, 앱 번들에 포함
  → data/recipes.report.json 파싱 실패·미매칭 재료·중복 후보 목록 (검수용)
```
- 앱은 런타임에 외부 레시피 API를 호출하지 않는다. 키는 프론트엔드 번들에 포함되지 않는다.
- 갱신: COOKRCP01은 `CHNG_DT`로 증분 수집 가능. 농정원은 전체 재수집(537건 규모라 부담 적음).
- 원본 보존: 공통 스키마에 `source.provider`, `source.originalId`를 두고, raw 파일에서 언제든 다시 정규화할 수 있게 한다.

## 3. 공통 레시피 스키마
```ts
type Recipe = {
  id: string;                    // "mfds:28", "mafra:1", "user:<uuid>", "ai:<uuid>"
  source: {
    provider: 'mfds' | 'mafra' | 'user' | 'ai';
    originalId?: string;         // RCP_SEQ, RECIPE_ID
    sourceName?: string;         // 출처 표기 문구
    sourceUrl?: string;
    fetchedAt?: string;
    basedOn?: string;            // 개인 수정본이면 원본 recipe id
  };
  title: string;                 // RCP_NM, RECIPE_NM_KO
  summary?: string;              // SUMRY
  cuisine?: string;              // NATION_NM (mafra만)
  dishType?: string;             // RCP_PAT2, TY_NM
  method?: string;               // RCP_WAY2 (mfds만)
  minutes?: number;              // COOKING_TIME 파싱 (mafra만), 없으면 비움
  servings?: number;             // QNT 파싱 또는 RCP_PARTS_DTLS의 [1인분], 없으면 비움
  difficulty?: string;           // LEVEL_NM 원문 유지
  calories?: number;             // INFO_ENG, CALORIE 파싱
  nutrition?: { carb?: number; protein?: number; fat?: number; sodium?: number }; // mfds만
  imageUrl?: string;             // ATT_FILE_NO_MK (원본 URL만 저장)
  tags: string[];                // HASH_TAG 등
  tip?: string;                  // RCP_NA_TIP
  ingredients: RecipeIngredient[];
  steps: { order: number; text: string; tip?: string; imageUrl?: string }[];
  duplicateGroupId?: string;
  parseWarnings?: string[];
};

type RecipeIngredient = {
  raw: string;                   // 원문 한 항목 ("연두부 75g(3/4모)")
  name: string;                  // 파싱한 재료명 ("연두부")
  ingredientId?: string;         // 사전 매칭 결과
  amountText?: string;           // "75g(3/4모)", "약간", "1/2모"
  amount?: number; unit?: string;// 파싱 가능할 때만
  group?: string;                // "양념장", "고명" 등 소제목
  role: 'main' | 'sub' | 'seasoning' | 'garnish' | 'unknown'; // mafra IRDNT_TY_NM, mfds는 소제목으로 추정 후 unknown 허용
  optional?: boolean;            // "약간", "기호에 따라" 등
};
```
매핑 규칙:
- COOKRCP01: `MANUALxx` 비어 있지 않은 것만 순서대로, 앞의 `n. `과 끝의 한 글자 영문 소문자 표식을 제거하고, 같은 번호의 `MANUAL_IMGxx`를 단계 이미지로. `RCP_PARTS_DTLS`는 줄 단위 → 소제목 판별(쉼표·숫자 없는 짧은 줄, `●`/`·` 접두, `:` 끝) → 쉼표 분리 → 이름/분량 분리. 첫 줄이 요리명과 같으면 버린다.
- 농정원: `RECIPE_ID`로 세 API 조인. 재료는 `IRDNT_SN` 순, 단계는 `COOKING_NO` 순. `IRDNT_TY_NM`이 `주재료`면 main, 그 외 값은 실제 목록 확인 후 매핑(현재 미확인).
- 파싱이 애매한 항목은 버리지 않고 `parseWarnings`에 남겨 report로 검수.

중복 관리: 제목 정규화(공백·특수문자 제거) + 재료 ID 집합 유사도(Jaccard 0.7 이상, 제안값)로 같은 요리 후보를 묶어 `duplicateGroupId`를 붙인다. 자동 삭제하지 않고 추천 목록에서 그룹당 1개만 노출.

## 4. 식재료 사전
초안: data/ingredients.seed.json (137개, 생성 데이터, 검수 필요). 필드 설명은 파일의 `_meta.fields`.

매칭 단계(사용자 재고 ↔ 레시피 재료):
1. 정규화: 공백·괄호 내용·수식어(다진, 채썬, 냉동 등 손질 표현은 별도 추출) 정리.
2. 정확 일치: 표준명 또는 유사어가 같으면 같은 `ingredientId` → **보유**.
3. 형태 일치: `formOf` 관계(다진 마늘 ↔ 마늘, 소고기 다짐육 ↔ 소고기) → **보유**로 보되 '형태 다름' 표시.
4. 대체 가능: `substitutes`에 있으면 **대체 가능**으로 표시. 보유로 계산하지 않고 점수에 절반만 반영(제안값).
5. 미매칭: 레시피 재료는 **부족**, 사용자 재고는 `ingredientId` 없이 이름 문자열 비교로만 보조 매칭. 미매칭 이름은 report에 모아 사전 보강.

재료 상태 반영: 재고 lot의 상태(냉동, 손질, 소분)는 매칭 결과를 바꾸지 않고 카드에 안내만 붙인다(예: '냉동 상태 — 해동 필요').

수량 판정: 
- 재고가 숫자 수량이고 단위가 레시피와 같으면 **충분/부족** 판정.
- 대략 수량(조금/보통/많음)이거나 단위가 다르면 **보유(필요량 확인 불가)**로 표시. 보유 일치율에는 보유로 넣는다.
- `alwaysAvailable`(물)과 설정의 기본 양념은 항상 보유.

## 5. 추천 알고리즘 (AI 없이 동작)
### 필터
안전 확인 대상 재료를 쓰는 레시피 제외 → 알레르기·기피 재료 포함 제외 → 필수 조리도구 미보유 표시.

### 점수 (가중치는 Settings.recommendationWeights, 각 0~1)
| 지표 | 기본 가중치 | 계산(제안) |
| --- | --- | --- |
| 냉털 바구니 활용도 | 0.45 | 레시피가 쓰는 바구니 재료 수 ÷ min(바구니 재료 수, 레시피의 냉털 대상 재료 수) |
| 보유 재료 일치율 | 0.30 | (보유 + 대체 가능×0.5) ÷ 전체 재료 수. 소스·조미료·기본 양념 포함 |
| 소비우선등급 반영 | 0.15 | 레시피가 쓰는 보유 재료들의 (등급−1)/3 평균. 재고 전용·기본 양념 제외 |
| 추가 구매 최소화 | 0.10 | 1 ÷ (1 + 부족 재료 수). 기본 양념·물 제외, optional 재료 제외 |
'냉털 대상 재료' = 재고 전용이 아니고 기본 양념이 아닌 재료.

### 추천 유형
| 유형 | 후보 조건 | 정렬 |
| --- | --- | --- |
| 냉털 바구니 중심 | 바구니 재료를 1개 이상 사용 | 총점 |
| 소비우선등급 중심 | 등급 3 이상 재료를 1개 이상 사용 | 등급 점수 → 총점 |
| 장보기 없이 | 부족 재료 0 | 총점 |
| 한두 개만 더 | 부족 재료 1~2 | 부족 수 → 총점 |
| 선택 재료 중심 | 사용자가 고른 재료를 모두 사용(대체 가능 포함) | 총점 |

### 추천 이유 문구 (템플릿)
'바구니 재료 {n}개 사용', '지금 냉털 재료 {name} 사용', '부족 재료 {k}개: {names}', '{a}는 {b}로 대체 가능'. 계산한 값만 쓰고 지어낸 설명을 붙이지 않는다.

## 6. AI 프롬프트 생성 (MVP)
외부 전송 없이 텍스트만 만든다. 사용자가 체크박스로 포함 항목을 고른다.
```text
아래 재료로 만들 수 있는 집밥 메뉴를 3개 추천해줘.
[꼭 쓰고 싶은 재료(냉털 바구니)] {바구니 재료 이름, 수량, 상태}
[빨리 먹어야 하는 재료] {등급 3~4 재료}
[집에 있는 다른 재료] {나머지 보유 재료}
[있는 양념·소스] {기본 양념 + 재고 전용 재료}
[조리도구] {설정}
[빼야 할 재료] {알레르기·기피}
[요청] {사용자 입력}
조건: 위에 없는 재료는 '추가 필요'로 따로 표시해줘. 각 메뉴는 아래 JSON 형식으로 답해줘.
{"title":"","servings":0,"minutes":0,"ingredients":[{"name":"","amount":"","have":true}],"steps":[""],"tip":""}
```
JSON 형식을 요청해 두면 레시피북 '붙여넣어 저장'에서 그대로 파싱할 수 있다(실패 시 텍스트로 저장).

## 7. 나만의 레시피북
- 저장 대상: 직접 등록(`user:`), AI 답변 붙여넣기(`ai:`), 공공 레시피의 개인 수정본(`user:` + `source.basedOn`).
- UserRecipeMeta: favorite, rating, review, personalNote. MVP는 즐겨찾기만 화면 제공.
- 사용자 레시피도 같은 재료 매칭·추천 파이프라인을 탄다.

## 8. 다음 단계 (사용자 작업 필요)
1. 인증키: 식품안전나라 키는 발급 완료(`.env`의 `MFDS_API_KEY`). 농정원 3종은 data.go.kr이 아니라 data.mafra.go.kr에서 회원가입 후 오픈 API 신청으로 키를 받아야 한다(data.go.kr 페이지는 data.mafra.go.kr로 연결만 함, sample 키는 5건 제한). 받으면 `MAFRA_API_KEY`에 넣고 `IRDNT_TY_NM` 전체 값 등을 확인해 이 문서를 갱신한다.
2. 수집 실행 환경: 사용자 PC의 작업용 리눅스 환경에서는 openapi.foodsafetykorea.go.kr 접속이 403으로 막혔다. 수집 스크립트는 사용자 PC에서 직접 `node scripts/fetch-recipes.mjs`로 실행하는 것을 기본으로 한다.
3. 공개 출시를 할 경우 1-4의 이용 조건 확인.
