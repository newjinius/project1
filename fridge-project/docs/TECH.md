# 기술 설계 초안
## 스택 (제안)
기존 프로젝트 우선. 신규라면 React + TypeScript + Vite, CSS 또는 Tailwind, IndexedDB(Dexie 등)로 로컬 MVP.
- 드래그앤드롭: dnd-kit(@dnd-kit/core, @dnd-kit/sortable). 여러 컨테이너 간 이동(네 등급 영역 + 플로팅 바구니), 빈 컨테이너 드롭, 터치·마우스·키보드 센서, 가장자리 자동 스크롤을 이것으로 처리한다. 직접 구현하지 않는다.
- PWA: 홈 화면 설치와 오프라인 동작(vite-plugin-pwa 등, 버전은 설치 시 확인).
- 데이터 수집: Node 스크립트(scripts/)가 빌드 전에 공공 API를 호출해 data/recipes.json을 만든다. 인증키는 .env(커밋 금지)에만 둔다. 앱은 번들된 JSON만 읽고 런타임에 외부 레시피 API를 호출하지 않는다.
- AI: MVP는 API 연동 없음(프롬프트 생성·복사). 2차에서 서버 프록시를 통해 연동하며 공급자·비용은 미정.
- 로그인·동기화: MVP 없음. 계정별 저장은 BACKLOG.md 참고(Supabase 등 검토).
## 데이터 모델
- Storage: id, name, type, color, order, layoutPreset
- Compartment: id, storageId, name, mode
- Door: id, storageId, compartmentId, position (여러 문이 같은 compartment 참조 가능)
- Category: id, name, icon, managementMode (priority/inventoryOnly; 소스·조미료 기본 inventoryOnly)
- Ingredient(식재료 사전): RECIPE_DATA.md의 사전 스키마. 시드는 data/ingredients.seed.json.
- StockLot: id, ingredientId(nullable, 사전 미매칭 허용), displayName, compartmentId, quantityMode, amount(nullable), unit(nullable), roughQuantity(nullable), createdAt, storedAt(nullable), dateKind(nullable: useBy 소비기한 / bestBefore 유통기한), dateValue(nullable), openedAt(nullable), state, note, priorityLevel (1~4, nullable for inventoryOnly), prioritySource (default/auto/manual, nullable), safetyCheck (none/needed/confirmed), sortOrder, status
- Recipe, RecipeIngredient, RecipeStep, RecipeSource: RECIPE_DATA.md의 공통 스키마
- UserRecipeMeta: recipeId, favorite, rating(nullable), review(nullable), personalNote(nullable), updatedAt (화면은 2차, 구조는 MVP)
- StockEvent: id, lotId, eventType, timestamp, before, after, recipeId(nullable), transactionId, actor (user/auto)
- Settings: stapleIngredients, equipment, excludedIngredients, allergens, timezone(Asia/Seoul), weekStartsOn(1=월), autoPriorityEnabled (default true), recommendationWeights
- BasketEntry: lotId (unique), addedAt, sortOrder; 활성 재고 참조.
- WeeklyGoal: weekStart, targetCount (선택적)
## 우선순위 정책
등급: 1=여유롭게, 2=슬슬 먹기, 3=이번 주 냉털, 4=지금 냉털.
### 기한 미입력 (dateValue=null)
D-day, 추정 기한, 보관 기간에 따른 자동 승급 및 기한 알림을 생성하지 않는다. 등록일과 실제 보관일은 참고 정보로만 표시한다. 초기 등급은 신선식품 2, 냉동·장기보관식품 1, 기타 1을 제안(prioritySource=default)하며 이후 사용자가 직접 바꾼다.
### 기한 입력 (dateValue≠null) — 자동 승급 기본 ON
- 남은 일수 r = dateValue − 오늘(Asia/Seoul 날짜 기준).
- 규칙 등급(제안값, 설정값으로 분리): 0 ≤ r ≤ 2 → 4, 3 ≤ r ≤ 7 → 3, 8 ≤ r ≤ 14 → 2, 그 외 → 규칙 없음.
- 적용: prioritySource가 manual이 아니고 autoPriorityEnabled=true이면 priorityLevel = max(현재 등급, 규칙 등급), prioritySource=auto. 자동 승급은 올리기만 하고 내리지 않는다.
- 평가 시점: 앱 실행·날짜 변경 시 1회, 재고 저장 시. 변경마다 StockEvent(actor=auto) 기록.
- 사용자가 등급을 직접 바꾸면 prioritySource=manual이 되고 이후 자동 승급 대상에서 빠진다. 재료 상세에서 '자동으로 되돌리기'로 manual 해제 가능.
### 기한 경과 (r < 0)
- dateKind=useBy(소비기한): safetyCheck=needed. 추천·냉털 점수에서 제외, 상태 확인 안내. 해제는 사용자가 '상태 확인함'(confirmed) 또는 소비·폐기 처리할 때만. 등급 변경으로는 해제되지 않는다.
- dateKind=bestBefore(유통기한): '유통기한 지남' 안내 표시만. 등급·바구니·추천에 영향 없음.
- 사용자가 수동으로 safetyCheck=needed를 지정할 수도 있다.
- 등급과 안내는 식품 안전성 판정이 아니다.
### 바구니
BasketEntry는 수동 등록 목록이며 등급과 독립적이다. 모든 등급에서 담기 가능, 중복 등록 금지, 빼기 및 등급 변경은 서로 독립. 전량 소비·폐기 시 제거, 부분 소비 및 위치 이동 시 유지. 자동 추가·자동 제외 없음.
### 실행 취소
변경 이벤트에는 등급·순서·바구니 상태의 이전/이후 값을 저장하고 실행 취소 시 해당 변경만 원자적으로 복원한다.
### 재고 전용 카테고리
inventoryOnly 재료는 날짜·등급 신규 입력 및 바구니 등록을 차단하며 냉털 점수에서 제외하지만 보유 재료 매칭에는 포함한다. 기존 날짜 데이터는 모드 전환 시 보존한다.
## 레시피 정책
상세 설계는 RECIPE_DATA.md.
- 필터 먼저: 안전 확인 대상 재료 사용 레시피 제외, 알레르기·기피 재료 포함 레시피 제외, 필수 조리도구 미보유 시 제외 또는 표시.
- 점수(가중치는 Settings.recommendationWeights로 분리, 각 지표 0~1 정규화):
  - 냉털 바구니 재료 활용도 45%
  - 보유 재료 일치율 30%
  - 소비우선등급 반영 15%
  - 추가 구매 최소화 10%
- 재고 전용 소스·조미료와 기본 양념은 냉털 점수에 포함하지 않고 보유 일치율과 조리 가능 여부에만 반영한다. 기본 양념은 설정된 항목만 보유로 간주.
- 추천 유형별로 정렬 기준 또는 필터를 바꾼다(RECIPE_DATA.md). 
- 수량 미확정(대략 수량, 단위 불일치)은 '보유'와 '필요량 충족 확인 불가'를 구분해 표시.
- 중복 재료는 정규화하고 우선 재고 lot부터 사용 제안.
- AI(2차) 응답은 구조화 JSON으로 검증 후 렌더링하며 실제 재고와 대조. 사용자 확인 없이 재고 자동 변경 금지.
## 데이터 보관
- IndexedDB 단일 기기 저장. 설정에서 전체 데이터를 JSON으로 내보내기/가져오기(스키마 버전 포함, 가져오기 전 미리보기와 덮어쓰기/병합 선택).
- 계정별 저장·동기화는 BACKLOG.md.
## 구현 순서 및 테스트
1. 초기 프로젝트, 디자인 토큰, 라우팅, 저장소 추상화(추후 원격 저장소로 교체 가능하게), 가상 데이터. 홈 및 저장고 설정/재고 CRUD, 식재료 사전 자동완성. 새로고침 후 유지, 삭제 시 참조 무결성, JSON 내보내기/가져오기 왕복 테스트.
2. 냉털 규칙과 바구니. 날짜 경계(자정, 시간대), 기한 없는 재고의 장기 유지(자동 변경 없음), 기한 있는 재고의 자동 승급 단계별 경계값, 수동 지정 우선, 자동 승급 OFF 설정, 소비기한/유통기한 경과 처리 차이, 모든 등급 간 드래그앤드롭, 빈 영역 드롭, 취소, 터치 및 키보드 조작, 직접 선택, 실행 취소, 새로고침 유지, 안전 제외, 이월 테스트. 모든 등급에서 수동 담기, 등급 변경 시 바구니 불변, 빼기 시 등급 불변, 중복 방지, 바구니 실행 취소, 전량/부분 소비, inventoryOnly 제외 및 레시피 매칭 테스트.
3. 레시피 데이터 파이프라인(scripts/) 및 data/recipes.json, 재료 매칭, 추천 유형 5종, 상세, 요리 완료 처리, 프롬프트 생성·복사, 레시피북(직접 등록·즐겨찾기). 부분 소비/미사용/전량, 여러 lot, 중복 제출, 되돌리기 테스트. 일괄 변경은 원자적으로 처리. 매칭 정확도는 샘플 레시피 30개로 수동 검수.
4. 기본 사용성 및 모바일/데스크톱 검증, PWA 설치 확인. 실제 집 재고로 사용자가 테스트할 수 있도록 안내.
5. (2차) AI 서버 연동 및 오류/비용 제한. 사용자 동의에 따라 필요한 최소 식재료 정보만 전송. 키 노출 금지. 잘못된 JSON, 미등록 재료, 알레르기, 네트워크 실패 테스트.
