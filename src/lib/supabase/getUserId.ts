import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * 서버 컴포넌트에서 현재 사용자 id를 빠르게 얻는다.
 *
 * 미들웨어가 매 요청 `getUser()`로 세션을 검증·갱신(authoritative)하므로,
 * 페이지/레이아웃에서는 `getClaims()`(로컬 JWT 검증, 비대칭 서명키면 네트워크 없음)로
 * id만 얻어 Auth 서버 왕복(매 탭 이동마다 layout+page 2회)을 제거한다.
 */
export async function getUserId(supabase: SupabaseClient): Promise<string | undefined> {
  const { data } = await supabase.auth.getClaims()
  return data?.claims?.sub as string | undefined
}
