'use client'

// "너 이거지?" — 검사를 안 한 사람도 원형 카드를 친구에게 보낼 수 있게 (2026-11-27)
// 받은 친구가 "내가 진짜 이 원형인지" 궁금해서 검사를 시작하게 하는 입구. 보낸 사람의 점수는 담지 않음
import { useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import type { Lang } from '@/lib/i18n'

const T = {
  ko: {
    button: '이 원형 같은 친구에게 보내기',
    text: (name: string, daily: string) => `너 완전 ${name} 아니야? ${daily} 진짜인지 검사해 봐`,
    copied: '링크를 복사했어요. 친구에게 붙여 넣어 보내 보세요.',
    failed: '복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.',
  },
  en: {
    button: 'Send to a friend who’s just like this',
    text: (name: string, daily: string) => `Isn’t this so you? ${name}: ${daily} Take the test and see.`,
    copied: 'Link copied. Paste it to a friend.',
    failed: 'Couldn’t copy. Please copy the link from the address bar.',
  },
} satisfies Record<Lang, unknown>

export default function SendArchetype({ lang, id, name, daily, path }: { lang: Lang; id: string; name: string; daily: string; path: string }) {
  const t = T[lang]
  const [msg, setMsg] = useState('')

  async function send() {
    // 받은 사람이 어디서 왔는지 관리자 통계에서 구분할 수 있게 UTM을 붙임
    const url = `${window.location.origin}${path}?utm_source=friend&utm_medium=archetype_send&utm_campaign=${id}`
    const text = t.text(name, daily)
    let method = 'copy'
    try {
      if (navigator.share) {
        method = 'share'
        await navigator.share({ title: name, text, url })
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`)
        setMsg(t.copied)
      }
    } catch (e) {
      // 공유 창을 닫은 경우는 실패가 아님
      if ((e as Error)?.name === 'AbortError') return
      try { await navigator.clipboard.writeText(`${text}\n${url}`); method = 'copy'; setMsg(t.copied) } catch { setMsg(t.failed); return }
    }
    // 영어판은 동의 전 기록을 남기지 않음
    if (lang === 'ko') trackEvent('archetype_send', { archetype: id, method }).catch(() => {})
  }

  return (
    <div style={{ textAlign: 'center' }}>
      <button type="button" onClick={send} style={{
        width: '100%', padding: '14px', borderRadius: 14, cursor: 'pointer', fontSize: 14.5, fontWeight: 700,
        color: '#e2c064', background: 'transparent', border: '1.5px solid rgba(226,192,100,0.6)',
      }}>
        {t.button}
      </button>
      {msg && <p role="status" style={{ fontSize: 13, color: 'rgba(239,230,210,0.72)', marginTop: 8 }}>{msg}</p>}
    </div>
  )
}
