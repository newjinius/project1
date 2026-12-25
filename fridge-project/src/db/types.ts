/* Core data model types — TECH.md 스키마 기반 */

export type StorageType = 'fridge' | 'kimchi_fridge' | 'freezer' | 'pantry'
export type CompartmentMode = 'fridge' | 'freezer' | 'kimchi' | 'room_temp'
export type DateKind = 'useBy' | 'bestBefore'
export type StockState = 'unopened' | 'opened' | 'fresh' | 'trimmed' | 'cooked'
export type StockStatus = 'active' | 'consumed' | 'discarded'
export type SafetyCheck = 'none' | 'needed' | 'confirmed'
export type PrioritySource = 'default' | 'auto' | 'manual'
export type PriorityLevel = 1 | 2 | 3 | 4
export type QuantityMode = 'rough' | 'exact'
export type ManagementMode = 'priority' | 'inventoryOnly'
export type EventType =
  | 'created' | 'consumed' | 'discarded' | 'moved'
  | 'priority_changed' | 'basket_added' | 'basket_removed'
  | 'edited' | 'safety_updated'
export type WeekStartDay = 0 | 1

export interface Storage {
  id: string
  name: string
  type: StorageType
  color: string
  order: number
  layoutPreset: string
  createdAt: number
}

export interface Compartment {
  id: string
  storageId: string
  name: string
  mode: CompartmentMode
  order: number
}

export interface Category {
  id: string
  name: string
  icon: string
  managementMode: ManagementMode
  order: number
  isDefault: boolean
}

export interface StockLot {
  id: string
  ingredientId: string | null
  displayName: string
  compartmentId: string
  categoryId: string
  icon: string
  quantityMode: QuantityMode
  amount: number | null
  unit: string | null
  roughQuantity: 'little' | 'some' | 'lots' | null
  createdAt: number
  storedAt: number | null
  dateKind: DateKind | null
  dateValue: string | null       /* ISO date string YYYY-MM-DD */
  openedAt: number | null
  state: StockState
  note: string
  priorityLevel: PriorityLevel | null
  prioritySource: PrioritySource | null
  safetyCheck: SafetyCheck
  sortOrder: number
  status: StockStatus
}

export interface StockEvent {
  id: string
  lotId: string
  eventType: EventType
  timestamp: number
  before: unknown
  after: unknown
  recipeId: string | null
  transactionId: string
  actor: 'user' | 'auto'
}

export interface BasketEntry {
  lotId: string
  addedAt: number
  sortOrder: number
}

export interface AppSettings {
  id: 1  /* singleton */
  stapleIngredients: string[]
  equipment: string[]
  excludedIngredients: string[]
  allergens: string[]
  timezone: string
  weekStartsOn: WeekStartDay
  autoPriorityEnabled: boolean
  recommendationWeights: {
    basket: number
    stockMatch: number
    priority: number
    minShopping: number
  }
  favoriteRecipeIds?: string[]
  homeColors?: { wall?: string; floor?: string; baseboard?: string }
}

export interface WeeklyGoal {
  weekStart: string  /* ISO date */
  targetCount: number | null
}

/* Recipe types (data/recipes.json) */

export type RecipeProvider = 'mfds' | 'mafra' | 'user' | 'ai'
export type IngredientRole = 'main' | 'sub' | 'seasoning' | 'garnish' | 'unknown'

export interface RecipeIngredient {
  raw: string
  name: string
  ingredientId?: string
  amountText?: string
  amount?: number
  unit?: string
  group?: string
  role: IngredientRole
  optional?: boolean
}

export interface RecipeStep {
  order: number
  text: string
  tip?: string
  imageUrl?: string
}

export interface Recipe {
  id: string
  source: {
    provider: RecipeProvider
    originalId?: string
    sourceName?: string
    sourceUrl?: string
    fetchedAt?: string
    basedOn?: string
  }
  title: string
  summary?: string
  cuisine?: string
  dishType?: string
  method?: string
  minutes?: number
  servings?: number
  difficulty?: string
  calories?: number
  nutrition?: { carb?: number; protein?: number; fat?: number; sodium?: number }
  imageUrl?: string
  tags: string[]
  tip?: string
  ingredients: RecipeIngredient[]
  steps: RecipeStep[]
  duplicateGroupId?: string
  parseWarnings?: string[]
  /** 'review' = 재료 파싱 실패/미검증 → 자동 추천에서 제외 */
  parseStatus?: 'ok' | 'review'
}

export interface UserRecipe extends Recipe {
  createdAt: number
  updatedAt: number
}

/* Ingredient dictionary (from seed JSON) */
export interface IngredientDef {
  id: string
  name: string
  aliases: string[]
  category: string
  group: string
  icon: string
  perishable: boolean
  formOf: string | null
  substitutes: string[]
  inventoryOnly: boolean
  stapleCandidate: boolean
  alwaysAvailable: boolean
  review: 'draft' | 'checked'
}
