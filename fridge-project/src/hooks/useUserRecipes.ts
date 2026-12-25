import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../db'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  cloudGetUserRecipes, cloudSaveUserRecipe, cloudDeleteUserRecipe,
  cloudGetFavorites, cloudSetFavorites,
} from '../lib/cloudDb'
import type { UserRecipe, AppSettings } from '../db/types'

/* ── 내 레시피 ── 로그인 시 cloud(+realtime), 아니면 로컬 Dexie ── */
export function useUserRecipes(): UserRecipe[] {
  const { user } = useAuth()
  const local = useLiveQuery(
    () => (user ? Promise.resolve<UserRecipe[]>([]) : db.userRecipes.orderBy('createdAt').reverse().toArray()),
    [user], [],
  )
  const [cloud, setCloud] = useState<UserRecipe[]>([])

  useEffect(() => {
    if (!user) return
    const fetch = () => cloudGetUserRecipes().then(setCloud).catch(() => {})
    fetch()
    const ch = supabase.channel(`userrecipes:${user.id}:${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fridge_user_recipes', filter: `user_id=eq.${user.id}` }, fetch)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [user?.id])

  return user ? cloud : (local ?? [])
}

export async function saveUserRecipe(recipe: UserRecipe): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudSaveUserRecipe(recipe)
  const exists = await db.userRecipes.get(recipe.id)
  if (exists) await db.userRecipes.put(recipe)
  else await db.userRecipes.add(recipe)
}

export async function deleteUserRecipe(id: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) return cloudDeleteUserRecipe(id)
  await db.userRecipes.delete(id)
}

export async function getUserRecipe(id: string): Promise<UserRecipe | undefined> {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const all = await cloudGetUserRecipes()
    return all.find(r => r.id === id)
  }
  return db.userRecipes.get(id)
}

/* ── 즐겨찾기 ── 로그인 시 cloud(fridge_settings.favorite_recipe_ids), 아니면 로컬 ── */
export function useFavorites(): { favoriteIds: Set<string>; toggle: (recipeId: string) => Promise<void> } {
  const { user } = useAuth()
  const localSettings = useLiveQuery(
    () => (user ? Promise.resolve<AppSettings | undefined>(undefined) : db.settings.get(1)),
    [user],
  )
  const [cloudFavs, setCloudFavs] = useState<string[]>([])

  useEffect(() => {
    if (!user) return
    cloudGetFavorites().then(setCloudFavs).catch(() => {})
  }, [user?.id])

  const arr = user ? cloudFavs : (localSettings?.favoriteRecipeIds ?? [])
  const favoriteIds = useMemo(() => new Set(arr), [arr.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle(recipeId: string) {
    const set = new Set(arr)
    if (set.has(recipeId)) set.delete(recipeId)
    else set.add(recipeId)
    const next = [...set]
    if (user) {
      setCloudFavs(next) // 낙관적 즉시 반영
      await cloudSetFavorites(next)
    } else {
      await db.settings.update(1, { favoriteRecipeIds: next })
    }
  }

  return { favoriteIds, toggle }
}
