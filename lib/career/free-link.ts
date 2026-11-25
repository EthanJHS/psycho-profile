'use client'

import { QUESTIONS } from '../scoring-hexaco'
import { encodeHexacoAnswers } from '../hexaco-encoding'

// 무료 검사 응답(48문항)을 읽고 검증 — 하나라도 빠지거나 1~5 밖이면 null
export function readFreeAnswers(): Record<string, number> | null {
  try {
    const a = JSON.parse(sessionStorage.getItem('hexaco_answers') ?? 'null') as Record<string, unknown> | null
    if (!a) return null
    for (const q of QUESTIONS) {
      const v = a[q.id]
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 5) return null
    }
    return a as Record<string, number>
  } catch { return null }
}

// 테스트 기기 전용 — 결제 흐름을 시험할 때 무료 검사를 매번 하지 않도록 가상 응답(48문항)을 이 탭에 넣는다.
// 실제 검사처럼 DB에는 저장하지 않는다(검사 세션이 없으므로). 결제·환불은 실제로 일어난다.
const TEST_TARGET: Record<string, number> = { H: 3.6, E: 3.0, X: 3.4, A: 3.4, C: 3.8, O: 3.8 }
export function writeTestFreeAnswers(): boolean {
  const out: Record<string, number> = {}
  QUESTIONS.forEach((q, i) => {
    const v = Math.max(1, Math.min(5, Math.round(TEST_TARGET[q.factor] + [0, 0.4, -0.4, 0][i % 4])))
    out[q.id] = q.reverse ? 6 - v : v
  })
  try { sessionStorage.setItem('hexaco_answers', JSON.stringify(out)); return true } catch { return false }
}

// 무료 결과를 짧은 코드로 — 유료 검사 기록에 함께 남겨 두 검사를 확실히 잇는다
export function freeResultCode(a: Record<string, number>): string | null {
  return encodeHexacoAnswers(a)
}
