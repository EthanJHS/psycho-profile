'use client'

// 6요인 안내에서 "내 결과로 돌아가기" — 결과 화면에서 들어온 경우에만 (2026-12-16)
// 돌아갈 주소는 이 탭의 sessionStorage에서만 읽는다. 안내 페이지 주소·분석 기록에는 결과·비교 코드를 넣지 않음.
// 직접 들어온 방문자에게는 원래의 검사 시작 버튼(children)을 그대로 보여 준다.
import { useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { readResultReturn } from '@/lib/result-return'
import { GOLD_BRIGHT, GOLD_BUTTON, GOLD_SOFT } from '@/lib/theme'
import type { Lang } from '@/lib/i18n'

const T: Record<Lang, { back: string; backTop: string }> = {
  ko: { back: '내 결과로 돌아가기', backTop: '← 내 결과로 돌아가기' },
  en: { back: 'Back to my result', backTop: '← Back to my result' },
}

const noSubscribe = () => () => {}
function useReturnPath(): string | null {
  return useSyncExternalStore(noSubscribe, readResultReturn, () => null)
}

export default function GuideResultLink({ lang, place, children }: { lang: Lang; place: 'top' | 'bottom'; children?: React.ReactNode }) {
  const path = useReturnPath()
  const router = useRouter()
  if (!path) return <>{children}</>
  // 뒤로 가기와 같은 결과 — 결과 화면이 저장해 둔 위치로 되돌림 (history.back은 다른 사이트에서 왔을 때 위험해 쓰지 않음)
  const go = () => router.push(path)
  if (place === 'top') {
    return (
      <button type="button" onClick={go} style={{ background: 'none', border: `1px solid ${GOLD_SOFT}`, borderRadius: 999, padding: '8px 14px', marginBottom: 18, color: GOLD_BRIGHT, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
        {T[lang].backTop}
      </button>
    )
  }
  return (
    <button type="button" onClick={go} style={{ display: 'block', width: '100%', maxWidth: 420, margin: '0 auto', padding: '16px', borderRadius: 14, border: 'none', background: GOLD_BUTTON, color: '#1a1206', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>
      {T[lang].back}
    </button>
  )
}
