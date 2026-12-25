import Dexie, { type EntityTable } from 'dexie'
import type {
  Storage, Compartment, Category, StockLot,
  StockEvent, BasketEntry, AppSettings, WeeklyGoal, UserRecipe,
} from './types'

export class FridgeDB extends Dexie {
  storages!: EntityTable<Storage, 'id'>
  compartments!: EntityTable<Compartment, 'id'>
  categories!: EntityTable<Category, 'id'>
  stockLots!: EntityTable<StockLot, 'id'>
  stockEvents!: EntityTable<StockEvent, 'id'>
  basketEntries!: EntityTable<BasketEntry, 'lotId'>
  settings!: EntityTable<AppSettings, 'id'>
  weeklyGoals!: EntityTable<WeeklyGoal, 'weekStart'>
  userRecipes!: EntityTable<UserRecipe, 'id'>

  constructor() {
    super('FridgeDB')
    this.version(1).stores({
      storages: 'id, type, order',
      compartments: 'id, storageId, order',
      categories: 'id, managementMode',
      stockLots: 'id, compartmentId, categoryId, ingredientId, status, priorityLevel, sortOrder',
      stockEvents: 'id, lotId, eventType, timestamp, actor',
      basketEntries: 'lotId, addedAt, sortOrder',
      settings: 'id',
      weeklyGoals: 'weekStart',
    })
    this.version(2).stores({
      categories: 'id, managementMode, order',
    })
    this.version(3).stores({}).upgrade(async () => {
      const exists = await db.categories.get('pickled')
      if (!exists) {
        await db.categories.add({
          id: 'pickled', name: '절임·발효', icon: '🫙',
          managementMode: 'priority', order: 10, isDefault: true,
        })
      }
    })
    this.version(4).stores({}).upgrade(async () => {
      const exists = await db.categories.get('beverage')
      if (!exists) {
        await db.categories.add({
          id: 'beverage', name: '음료·주류', icon: '🧃',
          managementMode: 'priority', order: 11, isDefault: true,
        })
      }
    })
    this.version(5).stores({
      userRecipes: 'id, createdAt',
    })
  }
}

export const db = new FridgeDB()

/* Seed default categories if DB is empty */
db.on('populate', async () => {
  const defaultCategories: Category[] = [
    { id: 'vegfruit',  name: '채소·과일',   icon: '🥬', managementMode: 'priority',      order: 0, isDefault: true },
    { id: 'meat',      name: '육류',        icon: '🥩', managementMode: 'priority',      order: 1, isDefault: true },
    { id: 'seafood',   name: '수산물',      icon: '🐟', managementMode: 'priority',      order: 2, isDefault: true },
    { id: 'processed', name: '가공·냉동',   icon: '🧊', managementMode: 'priority',      order: 3, isDefault: true },
    { id: 'dairy',     name: '유제품·달걀', icon: '🥚', managementMode: 'priority',      order: 4, isDefault: true },
    { id: 'banchan',   name: '반찬·김치',   icon: '🥘', managementMode: 'priority',      order: 5, isDefault: true },
    { id: 'sauce',     name: '소스·조미료', icon: '🧂', managementMode: 'inventoryOnly', order: 6, isDefault: true },
    { id: 'grain',     name: '곡류·면류',   icon: '🌾', managementMode: 'priority',      order: 7, isDefault: true },
    { id: 'trimmed',   name: '손질·소분',   icon: '🔪', managementMode: 'priority',      order: 8, isDefault: true },
    { id: 'other',     name: '기타',        icon: '📦', managementMode: 'priority',      order: 9,  isDefault: true },
    { id: 'pickled',   name: '절임·발효',   icon: '🫙', managementMode: 'priority',      order: 10, isDefault: true },
    { id: 'beverage',  name: '음료·주류',   icon: '🧃', managementMode: 'priority',      order: 11, isDefault: true },
  ]
  await db.categories.bulkAdd(defaultCategories)

  const defaultSettings: AppSettings = {
    id: 1,
    stapleIngredients: [],
    equipment: [],
    excludedIngredients: [],
    allergens: [],
    timezone: 'Asia/Seoul',
    weekStartsOn: 1,
    autoPriorityEnabled: false,
    recommendationWeights: {
      basket: 0.45,
      stockMatch: 0.30,
      priority: 0.15,
      minShopping: 0.10,
    },
  }
  await db.settings.add(defaultSettings)
})
