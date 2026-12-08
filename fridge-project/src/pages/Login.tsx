import { useAuth } from '../contexts/AuthContext'
import styles from './Login.module.css'

export default function LoginPage() {
  const { signInWithGoogle, signInWithKakao, loading } = useAuth()

  if (loading) return null

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.logo}>🧊</div>
        <h1 className={styles.title}>냉장고 경영일지</h1>
        <p className={styles.subtitle}>재고 등록부터 냉털까지</p>

        <div className={styles.buttons}>
          <button className={`${styles.btn} ${styles.btnKakao}`} onClick={signInWithKakao}>
            <span className={styles.btnIcon}>💬</span>
            카카오로 시작하기
          </button>
          <button className={`${styles.btn} ${styles.btnGoogle}`} onClick={signInWithGoogle}>
            <span className={styles.btnIcon}>G</span>
            Google로 시작하기
          </button>
        </div>

        <p className={styles.hint}>로그인하면 여러 기기에서 데이터가 동기화됩니다</p>
      </div>
    </div>
  )
}
