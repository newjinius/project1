-- CHAGOK — 회원 탈퇴 (§4 · §19)
-- 본인(auth.uid()) 계정을 삭제한다. 모든 앱 테이블이 auth.users(id) ON DELETE CASCADE이므로
-- entries / entry_stickers / stickers / attachments / user_settings가 함께 삭제된다.
-- (Storage 파일은 cascade되지 않으므로 애플리케이션에서 사전에 제거한다.)
--
-- auth.users 삭제는 일반 권한으로 불가 → SECURITY DEFINER 함수로 수행.
-- 함수는 auth.uid() 본인 행만 삭제하므로 타 계정 삭제 불가.

CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

-- 인증된 사용자만 실행 가능
REVOKE ALL ON FUNCTION public.delete_own_account() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
