import { useRef, useEffect, useState } from 'react'
import { useIngredientAutocomplete } from '../hooks/useIngredients'
import type { IngredientDef } from '../db/types'
import styles from './IngredientAutocomplete.module.css'

interface Props {
  value: string
  onChange: (value: string) => void
  onSelect: (ingredient: IngredientDef) => void
  placeholder?: string
  autoFocus?: boolean
}

export default function IngredientAutocomplete({ value, onChange, onSelect, placeholder, autoFocus }: Props) {
  const { results, selectedIndex, setSelectedIndex, handleKeyDown } = useIngredientAutocomplete(value)
  const listRef = useRef<HTMLUListElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dismissed, setDismissed] = useState(false)
  const [lastSelected, setLastSelected] = useState('')

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    if (value !== lastSelected) setDismissed(false)
  }, [value, lastSelected])

  function handleSelect(ing: IngredientDef) {
    setLastSelected(ing.name)
    onSelect(ing)
    setSelectedIndex(-1)
    setDismissed(true)
    inputRef.current?.blur()
  }

  return (
    <div className={styles.wrap}>
      <input
        ref={inputRef}
        className={styles.input}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          handleKeyDown(e)
          if (e.key === 'Enter' && selectedIndex >= 0 && results[selectedIndex]) {
            e.preventDefault()
            handleSelect(results[selectedIndex])
          }
        }}
        placeholder={placeholder ?? '재료명 입력'}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls="ingredient-list"
        aria-activedescendant={selectedIndex >= 0 ? `ing-${results[selectedIndex]?.id}` : undefined}
        role="combobox"
        aria-expanded={results.length > 0}
      />
      {results.length > 0 && !dismissed && (
        <ul
          id="ingredient-list"
          ref={listRef}
          className={styles.list}
          role="listbox"
        >
          {results.map((ing, i) => (
            <li
              key={ing.id}
              id={`ing-${ing.id}`}
              role="option"
              aria-selected={i === selectedIndex}
              className={`${styles.item} ${i === selectedIndex ? styles.itemActive : ''}`}
              onMouseEnter={() => setSelectedIndex(i)}
              onMouseDown={e => { e.preventDefault(); handleSelect(ing) }}
            >
              <span className={styles.icon}>{ing.icon}</span>
              <span className={styles.name}>{ing.name}</span>
              <span className={styles.category}>{ing.category}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
