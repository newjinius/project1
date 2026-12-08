import { useMemo, useState } from 'react'
import seedData from '../../data/ingredients.seed.json'
import type { IngredientDef } from '../db/types'

const ingredients = seedData.ingredients as IngredientDef[]

export function useIngredientSearch(query: string) {
  const q = (query ?? '').trim().toLowerCase()

  return useMemo(() => {
    if (!q) return []
    return ingredients
      .filter(ing => {
        if (ing.name.toLowerCase().includes(q)) return true
        return ing.aliases.some(a => a.toLowerCase().includes(q))
      })
      .slice(0, 8)
  }, [q])
}

export function findIngredientById(id: string): IngredientDef | undefined {
  return ingredients.find(i => i.id === id)
}

export function findIngredientByName(name: string): IngredientDef | undefined {
  const n = name.trim().toLowerCase()
  return ingredients.find(
    i => i.name.toLowerCase() === n || i.aliases.some(a => a.toLowerCase() === n)
  )
}

export function useIngredientAutocomplete(query: string) {
  const results = useIngredientSearch(query)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  function handleKeyDown(e: React.KeyboardEvent) {
    if (results.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(i => Math.max(i - 1, -1))
    } else if (e.key === 'Escape') {
      setSelectedIndex(-1)
    }
  }

  return { results, selectedIndex, setSelectedIndex, handleKeyDown }
}
