# 냉장고 경영일지 — 그래픽 에셋 제작 명세 (펠트 스타일 교체용)

이 문서는 **현재 프로젝트 소스 기준**으로 외부 에셋(펠트 스타일) 제작에 필요한 정보를 정리한 것이다.
이 문서 작성 시점에는 **코드 수정/디자인 변경 없음** — 명세만 제공한다.

> 전제: 현재 저장고·냉털 바구니 일러스트는 **코드로 그린 SVG / PNG 레이어**이고, 재료·카테고리·네비 아이콘은 **이모지**다. 교체 대상은 (A) 저장고 SVG → 이미지, (B) 주방 배경/창문 PNG, (C) 냉털 바구니 PNG 레이어, (D) 재료/카테고리/네비 이모지 → 이미지.

---

## 1. 좌표계·단위 공통 원칙

- 저장고 일러스트는 **SVG viewBox 좌표**로 그려진다(픽셀 아님, 비율 단위). 교체 이미지는 아래 각 viewBox 비율에 맞춰 제작하면 어떤 크기로 렌더해도 깨지지 않는다.
- 세로형 저장고 viewBox = **`0 0 110 162`** (가로:세로 ≈ **110:162 ≈ 0.679**)
- 가로형(뚜껑형 김냉) viewBox = **`0 0 160 112`** (가로:세로 ≈ **160:112 ≈ 1.429**)
- 실제 화면 렌더 크기(홈 기준): 세로형 `width: min(160px, 34vw, 26dvh-20px)`, 가로형 `width: min(220px, 46vw)`. → **고해상도 대비 권장 제작폭은 세로형 약 480px(×3), 가로형 약 660px** (아래 §11).

---

## 2. 지원 저장고 유형 및 도어 구성 (전체 9종)

`layoutPreset` 값 기준. (`src/pages/StorageSettings.tsx` → `LAYOUT_PRESETS`)

| # | preset (key) | 라벨 | StorageType | 기본 칸(도어) 구성 | 방향 |
|---|---|---|---|---|---|
| 1 | `fridge_1door` | 1도어 | `fridge` | 냉장(fridge) | 세로 |
| 2 | `fridge_2door` | 2도어 **(기본값)** | `fridge` | 냉장(fridge) / 냉동(freezer) | 세로 |
| 3 | `fridge_3door` | 3도어 (상2하1) | `fridge` | 냉장1 / 냉장2 / 냉동 | 세로 |
| 4 | `fridge_3door_b` | 3도어 (상1하2) | `fridge` | 냉장 / 냉동1 / 냉동2 | 세로 |
| 5 | `fridge_4door` | 4도어 | `fridge` | 냉장1 / 냉장2 / 냉동1 / 냉동2 | 세로 |
| 6 | `kimchi_stand` | 스탠드형 김냉 | `kimchi_fridge` | 1칸 / 2칸 / 3칸 (전부 kimchi) | 세로 |
| 7 | `kimchi_lid` | 뚜껑형 김냉 | `kimchi_fridge` | 김치(kimchi) | **가로** |
| 8 | `freezer` | 냉동고 | `freezer` | 냉동(freezer) | 세로 |
| 9 | `pantry` | 팬트리 | `pantry` | 선반1 / 선반2 (room_temp) | 세로 |

- **CompartmentMode(칸 종류)**: `fridge`(냉장) · `freezer`(냉동) · `kimchi`(김치) · `room_temp`(실온)
- 칸 이름(냉장/냉동 등)과 종류는 사용자가 편집 가능. 팬트리는 칸(선반) 개수 1~5 가변.
- 각 칸(도어)은 **클릭 가능 영역**이며, 내부에 재고 수(숫자)·칸 이름·임박 뱃지가 표시된다(§10).

---

## 3. 저장고 렌더 상세 — 도어 영역 좌표 및 색상

출처: `src/components/storage/StorageIllustration.tsx`

### 3-1. 색상 변경 방식 (중요)

- 저장고 **몸통(body) 색상**은 사용자가 고른 `bodyColor`(아래 §3-3 팔레트)로 **동적 적용**된다.
- 각 칸(도어) 내부 면은 **칸 종류(mode)별 고정색**으로 칠해진다(몸통색과 별개):

| mode | 면색(fill) | 테두리(stroke) |
|---|---|---|
| fridge(냉장) | `#D6EDE6` | `#AACFC4` |
| freezer(냉동) | `#C4D9EE` | `#98BEDD` |
| kimchi(김치) | `#F0D4C4` | `#D9B09C` |
| room_temp(실온) | `#EDD8A8` | `#D4B87C` |

- 손잡이(Handle) 색 `#8A7E76`, 발/음영은 `bodyColor`를 어둡게 섞어 생성(`darken()`), 그림자 `rgba(0,0,0,0.10)`.
- **에셋 제작 함의**: 저장고 외형(몸통)은 색을 코드가 입히므로, 펠트 이미지를 **① 색 교체 가능한 형태(흰/회색 베이스 + 틴트)** 로 만들거나, **② 팔레트 8색 × 프리셋별 프리셋 이미지**를 통째로 제공하거나, **③ 몸통만 단색 레이어 + 도어/디테일만 이미지 오버레이** 중 택해야 한다. (권장: ③ — 몸통 사각형은 코드 색 유지, 도어 테두리/손잡이/질감만 펠트 이미지)

### 3-2. 프리셋별 도어(섹션) 좌표 — viewBox 기준

세로형 공통: 몸통 `rect 0,0 110×158 (rx 12)`. 아래는 각 **섹션(도어) 사각형** 좌표 `x, y, w, h`.

**1도어 (`fridge_1door`)**
- 도어1: `7, 7, 96×144` / 손잡이 `91,58 5×35`

**2도어 (`fridge_2door`)**
- 도어1(상): `7, 7, 96×88` / 손잡이 `91,36 5×28`
- 도어2(하): `7, 99, 96×52` / 손잡이 `91,117 5×18`

**3도어 상2하1 (`fridge_3door`)**
- 도어1(좌상): `7, 7, 45×88` / 손잡이 `43,36 5×28`
- 도어2(우상): `56, 7, 47×88` / 손잡이 `95,36 5×28`
- 도어3(하): `7, 99, 96×52` / 손잡이 `91,117 5×18`

**3도어 상1하2 (`fridge_3door_b`)**
- 도어1(상): `7, 7, 96×88` / 손잡이 `91,36 5×28`
- 도어2(좌하): `7, 99, 45×52` / 손잡이 `43,117 5×18`
- 도어3(우하): `56, 99, 47×52` / 손잡이 `95,117 5×18`

**4도어 (`fridge_4door`)**
- 도어1(좌상): `7, 7, 45×74` / 손잡이 `43,30 5×22`
- 도어2(우상): `56, 7, 47×74` / 손잡이 `95,30 5×22`
- 도어3(좌하): `7, 85, 45×66` / 손잡이 `43,110 5×18`
- 도어4(우하): `56, 85, 47×66` / 손잡이 `95,110 5×18`

**스탠드형 김냉 (`kimchi_stand`)** — 서랍 3단 (rx 6)
- 서랍1: `7, 6, 96×46` / 손잡이 `91,18 5×20`
- 서랍2: `7, 56, 96×46` / 손잡이 `91,68 5×20`
- 서랍3: `7, 106, 96×46` / 손잡이 `91,118 5×20`

**냉동고 (`freezer`)**
- 도어1: `7, 7, 96×144` / 손잡이 `91,58 5×35` / 비었을 때 중앙 ❄️(fontSize 32 @ 55,74)

**팬트리 (`pantry`)** — 선반 1~5칸 가변
- 몸통 `0,0 110×158 (rx 10)`, 상단 `TOP=7`, 선반판 두께 `SHELF=5`, 가용높이 `TOTAL=144`
- 칸 높이 `sH = floor((144 - 5×(n-1)) / n)`, 각 칸 `x=7, w=96, rx=6`, y는 `7 + i×(sH+5)`
- 선반판(가로 막대) `x=4, w=102, h=5`를 칸 사이에 배치

**뚜껑형 김냉 (`kimchi_lid`)** — **가로형 viewBox `0 0 160 112`**
- 몸통 `0,10 160×98 (rx 10)`
- 뚜껑(상단 막대) `0,0 160×22 (rx 10)` + 손잡이 `65,4 30×10 (rx 5)`
- 본체 섹션 `7,26 146×78 (rx 7)`

### 3-3. 저장고 색상 팔레트 (bodyColor 선택지, 8색)

`src/pages/StorageSettings.tsx` → `COLORS`
```
#A7BDA0  #B0CAD8  #DEB4A3  #D5B17A
#C5B9D4  #B8D4C4  #D4C4B8  #BCBCBC
```
(기본 선택 = `#A7BDA0`. 미선택/프리뷰 비활성 시 `#C8C8C8`.)

---

## 4. 주방 배경 및 창문 구조 (홈 화면)

출처: `src/pages/Home.tsx`, `Home.module.css`

홈은 **CSS로 그린 배경**(벽 타일 + 바닥 타일 + 걸레받이 + 선반) 위에 **창문 PNG 1장**과 **저장고 SVG들**, **냉털 바구니 PNG**가 얹히는 구조다.

### 4-1. 배경 레이어(현재 CSS 생성 — 이미지 교체 대상 후보)
- **벽(wall)**: 단색 배경 + 저대비 타일 격자선(40px 간격, `rgba(170,158,130,0.10)`). 기본색 `#F2EEE2`.
- **바닥(floor)**: 원근 체커보드 타일(`repeating-conic-gradient`, 110px, 30° perspective). 기본색 `#E6D1B3`.
- **걸레받이(baseboard)**: 벽/바닥 경계 얇은 띠(height 7px). 기본색 `#D8CFB8`.
- **선반(shelf)**: 바구니가 놓이는 하단 나무선반(상판 10px + 전면판 46px, 연한 나무톤).
- 세 영역(벽/바닥/걸레받이)은 사용자 테마 색상 변경 가능. 각 10색 팔레트:
  - 벽: `#F2EEE2 #F5F0E8 #EDE7D5 #E8D5C4 #D8E0D4 #D6DEE4 #E6D8D4 #E0D6C0 #E4E2D8 #D8D2C6`
  - 바닥: `#E6D1B3 #E8D8BE #DEC8A6 #D8C3A0 #D4C2A8 #C8B89C #D0BE98 #C2AE88 #CAC0AC #BFB49C`
  - 걸레받이: `#D8CFB8 #E6DFCF #D0C6AE #C8BC9E #CBB89A #BBD0C0 #D4C4B4 #C4C0D0 #E0D0A8 #C8D8C8`
- **펠트 교체 시**: 벽/바닥/걸레받이를 펠트 타일 **반복 패턴(tileable PNG)** 으로 교체 가능. 단 색 테마 기능 유지하려면 중립 베이스 + 틴트 가능 형태 권장(또는 테마 기능 축소 합의 필요).

### 4-2. 창문 이미지
- 파일: **`src/assets/window4.png`** (현재 사용본. window.png/window2/window3은 구버전 미사용)
- 배치: 벽 상단, `top:5% / left:30%(translateX -50%)`, `width: min(210px, 44vw)`, z-index 0(저장고 뒤), 투명 배경.
- 내용: 창틀 + 바깥 풍경(하늘/언덕/나무/집) 일러스트.
- 교체본: **투명 배경 PNG**, 가로세로 자유(현재 원본 ≈ 정사각~가로). 벽에 얹히는 장식.

---

## 5. 냉털 바구니 이미지 — 앞뒤 레이어 구조

출처: `src/components/basket/BasketIllustration.tsx`

- **viewBox `0 0 768 580`** (가로:세로 ≈ 768:580 ≈ **1.324**). 현재 PNG 2장이 이 비율.
- **레이어 순서(아래→위)**:
  1. `basket-final-back.png` — 바구니 **뒷면 + 손잡이 + 뒤쪽 몸통** (768×580)
  2. **재료 아이콘** (중간층, 바구니 입구에서 삐져나옴)
  3. `basket-final-front.png` — 바구니 **앞면 위커(wicker) 패널** (768×580, 재료 밑동을 가림)
- 재료 아이콘은 back/front **사이**에 렌더되어 "담긴" 효과. 아이콘 밑부분이 front에 가려짐.
- 파일: `src/assets/basket-final-back.png`, `src/assets/basket-final-front.png` (각 ~485KB, 투명 배경)
- **재료 슬롯 좌표**(viewBox 기준, 아이콘 중심 `x,y` + 크기): 1~6개 담길 때 2줄 클러스터로 배치됨. 교체 시 back/front만 바꾸면 되고 슬롯은 코드가 계산 → **바구니 입구 안쪽 영역(대략 y 170~250, x 220~540)이 재료가 보이는 구간**이므로 front 패널이 그 아래를 가리도록 디자인.
- 사용처(동일 컴포넌트 재사용): 홈(width 250), 냉털 탭 상단(width 180), 저장고 내부 플로팅 버튼(width 62), 드래그중 확장 존(width 260). → **한 쌍의 이미지가 모든 크기로 스케일**된다.

---

## 6. 등록 가능한 전체 기본 재료 아이콘 (204종) + 매핑 키

출처: `data/ingredients.seed.json`. 현재 각 재료는 **이모지(icon 필드)** 로 표시된다.
펠트 교체 시 **`key(id)` 단위로 이미지 1개씩** 제작(파일명 = `{id}.png` 권장). `icon` 열은 현재 이모지(디자인 참고용).

> 매핑 규칙: 재고 등록 시 재료명이 사전과 매칭되면 해당 `id`의 아이콘 사용. 매칭 실패 시 **카테고리 아이콘**(§7)으로 폴백. 레시피 재료도 같은 `id` 체계 사용.

<!-- INGREDIENT_TABLE_START -->

#### 채소·과일 (67)

| key(id) | icon | name |
|---|---|---|
| `green_onion` | 🌿 | 대파 |
| `chive_scallion` | 🌿 | 쪽파 |
| `buchu` | 🌿 | 부추 |
| `onion` | 🧅 | 양파 |
| `garlic` | 🧄 | 마늘 |
| `ginger` | 🫚 | 생강 |
| `potato` | 🥔 | 감자 |
| `sweet_potato` | 🍠 | 고구마 |
| `carrot` | 🥕 | 당근 |
| `radish` | 🥬 | 무 |
| `napa_cabbage` | 🥬 | 배추 |
| `baby_napa` | 🥬 | 알배추 |
| `cabbage` | 🥬 | 양배추 |
| `lettuce` | 🥬 | 상추 |
| `perilla_leaf` | 🌿 | 깻잎 |
| `spinach` | 🥬 | 시금치 |
| `bean_sprout` | 🌱 | 콩나물 |
| `mung_bean_sprout` | 🌱 | 숙주 |
| `minari` | 🌿 | 미나리 |
| `bok_choy` | 🥬 | 청경채 |
| `zucchini` | 🥒 | 애호박 |
| `zucchini_green` | 🥒 | 주키니 |
| `kabocha` | 🎃 | 단호박 |
| `cucumber` | 🥒 | 오이 |
| `eggplant` | 🍆 | 가지 |
| `tomato` | 🍅 | 토마토 |
| `cherry_tomato` | 🍅 | 방울토마토 |
| `paprika` | 🫑 | 파프리카 |
| `bell_pepper` | 🫑 | 피망 |
| `cheongyang_pepper` | 🌶️ | 청양고추 |
| `green_chili` | 🌶️ | 풋고추 |
| `broccoli` | 🥦 | 브로콜리 |
| `shiitake` | 🍄 | 표고버섯 |
| `king_oyster` | 🍄 | 새송이버섯 |
| `enoki` | 🍄 | 팽이버섯 |
| `oyster_mushroom` | 🍄 | 느타리버섯 |
| `button_mushroom` | 🍄 | 양송이버섯 |
| `lotus_root` | 🪷 | 연근 |
| `burdock` | 🪵 | 우엉 |
| `apple` | 🍎 | 사과 |
| `banana` | 🍌 | 바나나 |
| `lemon` | 🍋 | 레몬 |
| `avocado` | 🥑 | 아보카도 |
| `red_chili` | 🌶️ | 홍고추 |
| `pear` | 🍐 | 배 |
| `basil` | 🌿 | 바질 |
| `parsley` | 🌿 | 파슬리 |
| `iceberg` | 🥬 | 양상추 |
| `orange` | 🍊 | 오렌지 |
| `rosemary` | 🌿 | 로즈마리 |
| `asparagus` | 🌱 | 아스파라거스 |
| `beet` | 🟣 | 비트 |
| `baby_greens` | 🌱 | 어린잎 |
| `pineapple` | 🍍 | 파인애플 |
| `crown_daisy` | 🌿 | 쑥갓 |
| `gosari` | 🌿 | 고사리 |
| `bellflower_root` | 🌱 | 도라지 |
| `bamboo_shoot` | 🌿 | 죽순 |
| `radish_sprout` | 🌱 | 무순 |
| `celery` | 🥬 | 샐러리 |
| `green_pea` | 🫛 | 완두콩 |
| `chamnamul` | 🌿 | 참나물 |
| `blueberry` | 🫐 | 블루베리 |
| `kiwi` | 🥝 | 키위 |
| `chicory` | 🥬 | 치커리 |
| `yam` | 🥔 | 마 |
| `ginseng` | 🫚 | 인삼 |

#### 육류 (14)

| key(id) | icon | name |
|---|---|---|
| `beef` | 🥩 | 소고기 |
| `beef_flat_iron` | 🥩 | 부채살 |
| `beef_brisket` | 🥩 | 양지 |
| `beef_tenderloin` | 🥩 | 안심 |
| `beef_bulgogi` | 🥩 | 불고기용 소고기 |
| `ground_beef` | 🥩 | 소고기 다짐육 |
| `pork` | 🥓 | 돼지고기 |
| `pork_belly` | 🥓 | 삼겹살 |
| `pork_neck` | 🥓 | 목살 |
| `pork_shoulder` | 🥓 | 앞다리살 |
| `ground_pork` | 🥓 | 돼지고기 다짐육 |
| `chicken` | 🍗 | 닭고기 |
| `chicken_breast` | 🍗 | 닭가슴살 |
| `chicken_thigh` | 🍗 | 닭다리살 |

#### 수산물 (19)

| key(id) | icon | name |
|---|---|---|
| `shrimp` | 🦐 | 새우 |
| `squid` | 🦑 | 오징어 |
| `octopus` | 🐙 | 낙지 |
| `oyster` | 🦪 | 굴 |
| `scallop` | 🐚 | 관자 |
| `mackerel` | 🐟 | 고등어 |
| `salmon` | 🐟 | 연어 |
| `clam` | 🦪 | 바지락 |
| `mussel` | 🦪 | 홍합 |
| `blue_crab` | 🦀 | 꽃게 |
| `dried_pollack` | 🐟 | 북어채 |
| `anchovy` | 🐟 | 멸치 |
| `laver` | 🟩 | 김 |
| `seaweed` | 🟩 | 미역 |
| `kelp` | 🟩 | 다시마 |
| `imitation_crab` | 🦀 | 게맛살 |
| `dried_shrimp` | 🦐 | 건새우 |
| `webfoot_octopus` | 🐙 | 주꾸미 |
| `abalone` | 🐚 | 전복 |

#### 소스·조미료 (42)

| key(id) | icon | name |
|---|---|---|
| `saeu_jeot` | 🫙 | 새우젓 |
| `salt` | 🧂 | 소금 |
| `sugar` | 🍬 | 설탕 |
| `black_pepper` | 🧂 | 후추 |
| `soy_sauce` | 🫙 | 간장 |
| `soup_soy` | 🫙 | 국간장 |
| `gochujang` | 🫙 | 고추장 |
| `miso` | 🫙 | 미소된장 |
| `wasabi` | 🟢 | 와사비 |
| `mustard` | 🟡 | 겨자 |
| `doenjang` | 🫙 | 된장 |
| `ssamjang` | 🫙 | 쌈장 |
| `gochugaru` | 🌶️ | 고춧가루 |
| `sesame_oil` | 🫙 | 참기름 |
| `perilla_oil` | 🫙 | 들기름 |
| `cooking_oil` | 🫙 | 식용유 |
| `olive_oil` | 🫒 | 올리브유 |
| `vinegar` | 🫙 | 식초 |
| `mirin` | 🍶 | 맛술 |
| `cooking_wine` | 🍶 | 청주 |
| `oyster_sauce` | 🫙 | 굴소스 |
| `fish_sauce` | 🫙 | 멸치액젓 |
| `corn_syrup` | 🍯 | 물엿 |
| `maesil` | 🫙 | 매실액 |
| `ketchup` | 🥫 | 케첩 |
| `mayo` | 🫙 | 마요네즈 |
| `tomato_sauce` | 🥫 | 토마토소스 |
| `chicken_stock` | 🧊 | 치킨스톡 |
| `sesame` | 🌾 | 참깨 |
| `lemon_juice` | 🍋 | 레몬즙 |
| `honey` | 🍯 | 꿀 |
| `yuja` | 🍊 | 유자청 |
| `seasoned_soy` | 🫙 | 맛간장 |
| `curry_powder` | 🍛 | 카레가루 |
| `parsley_flakes` | 🌿 | 파슬리가루 |
| `bay_leaf` | 🍃 | 월계수잎 |
| `black_sesame` | 🌾 | 흑임자 |
| `balsamic` | 🫙 | 발사믹식초 |
| `ginger_syrup` | 🫙 | 생강청 |
| `perilla_powder` | 🌾 | 들깻가루 |
| `cinnamon` | 🟤 | 계피가루 |
| `white_wine` | 🍷 | 화이트와인 |

#### 가공·냉동 (10)

| key(id) | icon | name |
|---|---|---|
| `fishcake` | 🍢 | 어묵 |
| `canned_tuna` | 🥫 | 참치캔 |
| `bacon` | 🥓 | 베이컨 |
| `ham` | 🥫 | 햄 |
| `sausage` | 🌭 | 소시지 |
| `dumpling` | 🥟 | 만두 |
| `tofu` | ⬜ | 두부 |
| `soft_tofu` | ⬜ | 순두부 |
| `silken_tofu` | ⬜ | 연두부 |
| `fried_tofu` | ⬜ | 유부 |

#### 곡물·두류 (1)

| key(id) | icon | name |
|---|---|---|
| `red_bean` | 🫘 | 팥 |

#### 유제품·달걀 (10)

| key(id) | icon | name |
|---|---|---|
| `egg` | 🥚 | 달걀 |
| `quail_egg` | 🥚 | 메추리알 |
| `milk` | 🥛 | 우유 |
| `cheddar` | 🧀 | 체다치즈 |
| `mozzarella` | 🧀 | 모차렐라치즈 |
| `butter` | 🧈 | 버터 |
| `cream` | 🥛 | 생크림 |
| `yogurt` | 🥛 | 플레인요거트 |
| `soy_milk` | 🥛 | 두유 |
| `parmesan` | 🧀 | 파마산치즈 |

#### 반찬·김치 (4)

| key(id) | icon | name |
|---|---|---|
| `kimchi` | 🥬 | 배추김치 |
| `kkakdugi` | 🥬 | 깍두기 |
| `danmuji` | 🟨 | 단무지 |
| `jangajji` | 🫙 | 장아찌 |

#### 곡류·면류 (18)

| key(id) | icon | name |
|---|---|---|
| `rice` | 🍚 | 쌀 |
| `glutinous_rice` | 🍚 | 찹쌀 |
| `cooked_rice` | 🍚 | 밥 |
| `nurungji` | 🍚 | 누룽지 |
| `pasta` | 🍝 | 파스타면 |
| `somyeon` | 🍜 | 소면 |
| `ramyeon` | 🍜 | 라면 |
| `dangmyeon` | 🍜 | 당면 |
| `rice_cake` | 🍡 | 떡 |
| `flour` | 🌾 | 밀가루 |
| `pancake_mix` | 🌾 | 부침가루 |
| `breadcrumbs` | 🌾 | 빵가루 |
| `bread` | 🍞 | 식빵 |
| `glutinous_rice_flour` | 🌾 | 찹쌀가루 |
| `starch` | 🌾 | 전분 |
| `frying_mix` | 🌾 | 튀김가루 |
| `brown_rice` | 🍚 | 현미 |
| `konjac_noodle` | 🍜 | 실곤약 |

#### 손질·소분 (8)

| key(id) | icon | name |
|---|---|---|
| `minced_garlic` | 🧄 | 다진 마늘 |
| `minced_green_onion` | 🌿 | 다진 파 |
| `veg_cube` | 🧊 | 야채 큐브 |
| `stock_cube` | 🧊 | 육수 큐브 |
| `minced_onion` | 🧅 | 다진 양파 |
| `broth` | 🍲 | 육수 |
| `ginger_juice` | 🫚 | 생강즙 |
| `minced_ginger` | 🫚 | 다진 생강 |

#### 기타 (11)

| key(id) | icon | name |
|---|---|---|
| `water` | 💧 | 물 |
| `peanut` | 🥜 | 땅콩 |
| `pine_nut` | 🌰 | 잣 |
| `soybean_flour` | 🌾 | 날콩가루 |
| `walnut` | 🌰 | 호두 |
| `jujube` | 🟤 | 대추 |
| `almond` | 🌰 | 아몬드 |
| `chestnut` | 🌰 | 밤 |
| `cranberry` | 🔴 | 크랜베리 |
| `raisin` | 🟤 | 건포도 |
| `mixed_nuts` | 🥜 | 견과류 |

<!-- INGREDIENT_TABLE_END -->

> 참고: `ingredients.seed.json`의 `category` 필드는 한글 표기(위 소제목)이고, 아래 §7의 DB 카테고리 `id`(영문)와 이름이 매핑된다. 재료 수는 **총 204종**. (사용자는 사전에 없는 재료명도 자유 입력 가능 → 이땐 카테고리 아이콘으로 폴백.)

---

## 7. 카테고리별 아이콘 (12종)

출처: `src/db/db.ts` → `defaultCategories`. 현재 이모지. 재료 아이콘 미매칭 시 폴백 + 카테고리 칩/필터/재고 추가 화면에 사용.

| key(id) | 이름 | icon | 관리모드 |
|---|---|---|---|
| `vegfruit` | 채소·과일 | 🥬 | priority |
| `meat` | 육류 | 🥩 | priority |
| `seafood` | 수산물 | 🐟 | priority |
| `processed` | 가공·냉동 | 🧊 | priority |
| `dairy` | 유제품·달걀 | 🥚 | priority |
| `banchan` | 반찬·김치 | 🥘 | priority |
| `sauce` | 소스·조미료 | 🧂 | **inventoryOnly** |
| `grain` | 곡류·면류 | 🌾 | priority |
| `trimmed` | 손질·소분 | 🔪 | priority |
| `other` | 기타 | 📦 | priority |
| `pickled` | 절임·발효 | 🫙 | priority |
| `beverage` | 음료·주류 | 🧃 | priority |

(`inventoryOnly` = 소스·조미료는 등급/기한/바구니 제외, 재고·레시피 참고 전용.)

---

## 8. 하단 네비게이션 및 공통 UI 아이콘

### 8-1. 하단 탭 네비 (`src/components/layout/TabBar.tsx`) — 이모지 4개
| path | 라벨 | icon |
|---|---|---|
| `/` | 우리 집 | 🏠 |
| `/basket` | 냉털 | 🧺 |
| `/recipe` | 레시피 | 📖 |
| `/diary` | 경영일지 | 📊 |

(활성 탭 하이라이트 스타일 있음. `/storage/`·`/stock/`·`/settings` 경로에선 탭바 숨김.)

### 8-2. 공통/화면 UI 이모지·아이콘 (주요)
- 설정(홈 헤더): **`src/assets/ic-setting2.png`** (이미지. ic-setting.png는 구버전) + 테마 🎨
- 추천 유형 칩(레시피): 🧺 바구니중심 · 🔥 등급중심 · 🏠 장보기없이 · 🛒 한두개만더 · 🎯 재료골라서 · ⭐ 즐겨찾기 · 📝 내레시피
- 재료 매칭 상태(레시피 상세): ✅ 보유 · 🔄 대체 · ❌ 부족 · 🧂 양념(상비) · 💧 물(상시)
- 소비우선등급 라벨: 여유있어요 / 천천히 먹어요 / 곧 먹어요 / 먼저 먹어요 (색상 토큰 `--color-priority-1~4`)
- 액션: ✅ 소비 · 🗑️ 폐기 · 🧺 바구니 · 🍳 요리완료 · ⚠️ 소비기한 경과 · 👀 둘러보기(데모) · ＋ 추가 · ✏️ 편집 · ← 뒤로
- 레시피 이미지 없을 때 플레이스홀더: 🍳 (`.thumbPlaceholder`)
- PWA 앱 아이콘: `public/icon-192.png`, `public/icon-512.png`

> 위 이모지들도 펠트 교체 대상이면 별도 아이콘 세트 필요. (우선순위: 탭 4개 + 설정 > 액션 아이콘 > 상태 이모지)

---

## 9. 현재 이미지/SVG 에셋 경로 및 사용 위치

| 경로 | 종류 | 사용 위치 | 교체 |
|---|---|---|---|
| `src/assets/window4.png` | PNG(투명) | 홈 벽 창문 | ✅ |
| `src/assets/ic-setting2.png` | PNG | 홈 헤더 설정 버튼 | ✅ |
| `src/assets/basket-final-back.png` | PNG(투명) | 냉털 바구니 뒷레이어(전 화면) | ✅ |
| `src/assets/basket-final-front.png` | PNG(투명) | 냉털 바구니 앞레이어(전 화면) | ✅ |
| `public/window.png` | PNG | (레거시/미사용 추정) | — |
| `public/icon-192.png`, `icon-512.png` | PNG | PWA 앱 아이콘 | 선택 |
| `src/assets/window.png / window2 / window3 / ic-setting.png` | PNG | **구버전, 미사용** | 삭제 후보 |
| `src/components/storage/StorageIllustration.tsx` | **코드 SVG** | 저장고 9종(홈·설정 프리뷰) | ✅(이미지화 시) |
| 저장고 도어 면색 / 재료·카테고리·네비 아이콘 | **이모지/코드색** | 전역 | ✅ |

---

## 10. 이미지 교체 시 유지해야 하는 동적 스타일·인터랙션

에셋만 바꾸고 아래 동작은 **코드가 계속 담당**하므로, 이미지는 이들과 충돌하지 않게 제작해야 한다.

**저장고**
- 몸통색(bodyColor) 8색 동적 적용 → §3-1 전략 중 택.
- 각 **도어(섹션)는 독립 클릭 영역**: hover 시 테두리 굵어짐/진해짐, press 시 더 진해지고 0.2s 후 이동(transition 0.15s). → 도어별 클릭 히트박스가 §3-2 좌표와 일치해야 함.
- 도어 내부 동적 텍스트: **재고 수(숫자, 중앙)**, **칸 이름(하단)**, **임박 재고 뱃지(좌상단 원+숫자)**. → 이 영역은 이미지에 글자를 굽지 말고 **비워둬야**(코드가 오버레이).
- 냉동고 빈 칸엔 ❄️ 중앙 표시(코드).
- 팬트리 선반 개수 가변(1~5) → 통짜 이미지보다 **몸통+선반판 분리** 권장.

**냉털 바구니**
- 재료 아이콘은 back/front **사이 레이어**에 코드가 배치(개수별 슬롯·크기·2줄 클러스터·드롭 애니메이션). 대표 최대 5~6개 + 초과 뱃지(`+N`). → front 패널이 아이콘 하단을 가리는 "담긴" 효과가 핵심. **front는 바구니 입구 아래를 확실히 덮는 불투명 영역** 필요.
- 드래그-투-바구니(냉털): 저장고 내부에서 재료 칩을 바구니로 끌어 담기 → 바구니 영역 하이라이트/확장.
- 담길 때 bounce/pop-in 애니메이션(코드).

**홈 배경**
- 벽/바닥/걸레받이 색 테마 변경(각 10색). 창문은 저장고 **뒤(z-index 0)**. 저장고는 가로 스크롤(여러 개). 바구니는 하단 선반 위에 그림자와 함께 안착.

**아이콘(재료/카테고리/네비)**
- 정사각 기준 중앙 정렬, 다양한 크기로 스케일(칩 16px ~ 바구니 125/viewBox). 배경 투명.
- 매칭 실패 폴백(카테고리 아이콘), 선택/활성 상태 틴트는 코드가 처리.

**모션 감소/접근성**
- `prefers-reduced-motion` 및 aria 라벨 유지. 이미지엔 의미 텍스트를 굽지 않기(스크린리더는 코드 라벨 사용).

---

## 11. 권장 이미지 포맷·크기·투명 배경

| 대상 | 포맷 | 권장 크기(제작) | 투명배경 | 비고 |
|---|---|---|---|---|
| 재료 아이콘(204) | PNG 또는 SVG | **256×256** (정사각) | ✅ 필수 | 파일명 `{id}.png`. 다량이면 SVG 권장(선명·경량) |
| 카테고리 아이콘(12) | PNG/SVG | 256×256 | ✅ | 파일명 `{categoryId}.png` |
| 네비/공통 UI 아이콘 | SVG 권장 | 128×128 | ✅ | 단색/틴트 가능 형태 |
| 저장고(세로형) | PNG(투명) 또는 SVG | **비율 110:162**, 폭 ≥ 480px | ✅ | 몸통/도어/선반 레이어 분리 권장(§10) |
| 저장고(가로형 뚜껑김냉) | PNG/SVG | **비율 160:112**, 폭 ≥ 660px | ✅ | 뚜껑+본체 |
| 냉털 바구니 back/front | PNG(투명) | **768×580** (현재와 동일) | ✅ 필수 | front는 입구 하단 불투명 |
| 창문 | PNG(투명) | 폭 ≥ 630px | ✅ | 벽 장식 |
| 벽/바닥/걸레받이 타일 | PNG(타일러블) | 타일 단위(예 240×240) | 불투명 가능 | 반복 패턴. 테마색 유지하려면 중립 베이스 |
| 설정 아이콘 | PNG/SVG | 128×128 | ✅ | |
| PWA 앱 아이콘 | PNG | 192·512 | 배경 포함 | maskable 고려 |

**공통 권장**
- 펠트 질감 특성상 **PNG(래스터)** 가 재질 표현에 유리. 단 **아이콘류는 SVG** 가 선명도·용량에서 유리(펠트 질감을 SVG 필터/패턴으로 표현 가능하면 SVG, 아니면 고해상도 PNG).
- 모든 전경 요소 **투명 배경 필수**(저장고/바구니/아이콘/창문).
- 대용량 사진형은 **WebP(quality 80)** 도 허용(프로젝트는 이미 WebP 사용 이력 있음). 단 레이어 합성 필요한 바구니/저장고는 PNG 권장.
- **레티나 대비 2~3배 제작** 후 다운스케일 사용.
- 파일 크기: 아이콘 개당 ≤ 30KB, 일러스트(저장고/바구니/창문) 개당 ≤ 300KB 지향.

---

## 12. 교체 작업 범위 요약(에셋 개수)

- 재료 아이콘 **204** + 카테고리 **12** + 네비 **4** + 공통 UI 아이콘 약 **15~20**
- 저장고 레이아웃 **9종**(세로 8 + 가로 1), 색상 전략에 따라 ×1(틴트) 또는 ×8(색상별)
- 냉털 바구니 **2장**(back/front)
- 창문 **1장** + (선택)벽/바닥/걸레받이 타일 **3종**
- 설정 아이콘 **1** + (선택)PWA 아이콘 **2**

---

_작성 기준 소스: `src/pages/StorageSettings.tsx`, `src/components/storage/StorageIllustration.tsx`, `src/components/basket/BasketIllustration.tsx`, `src/pages/Home.tsx` + `Home.module.css`, `src/components/layout/TabBar.tsx`, `src/db/db.ts`, `data/ingredients.seed.json`, `src/assets/`, `public/`._
