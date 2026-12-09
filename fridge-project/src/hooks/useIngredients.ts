import { useMemo, useState } from 'react'
import seedData from '../../data/ingredients.seed.json'
import type { IngredientDef } from '../db/types'

const ingredients = seedData.ingredients as IngredientDef[]

function nospace(s: string) { return s.replace(/\s+/g, '').toLowerCase() }

export function useIngredientSearch(query: string) {
  const q = (query ?? '').trim().toLowerCase()
  const qn = nospace(q)

  return useMemo(() => {
    if (!q) return []
    return ingredients
      .filter(ing => {
        if (nospace(ing.name).includes(qn)) return true
        return ing.aliases.some(a => nospace(a).includes(qn))
      })
      .slice(0, 8)
  }, [q])
}

export function findIngredientById(id: string): IngredientDef | undefined {
  return ingredients.find(i => i.id === id)
}

export function findIngredientByName(name: string): IngredientDef | undefined {
  const n = name.trim().toLowerCase()
  const nn = nospace(n)
  return ingredients.find(
    i => i.name.toLowerCase() === n
      || i.aliases.some(a => a.toLowerCase() === n)
      || nospace(i.name) === nn
      || i.aliases.some(a => nospace(a) === nn)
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
