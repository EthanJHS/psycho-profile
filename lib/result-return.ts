// 결과 화면 → 6요인 안내(/hexaco) → 다시 결과로 돌아올 때 읽던 위치를 되살린다 (2026-12-16)
// 돌아갈 주소·위치는 이 탭의 sessionStorage에만 둔다 — 안내 페이지 주소나 분석 기록에 결과·비교 코드를 넣지 않기 위해
const RETURN_KEY = 'ct_result_return'
const FOCUS_KEY = 'ct_report_focus'
const MAX_AGE = 60 * 60 * 1000

type Saved = { path: string; y: number; at: number }

const here = () => window.location.pathname + window.location.search

// 결과·상세 결과 화면에서 안내 페이지로 가기 직전에 부름
export function saveResultReturn() {
  try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ path: here(), y: Math.round(window.scrollY), at: Date.now() } satisfies Saved)) } catch { /* 저장 불가 */ }
}

// 안내 페이지에서: 돌아갈 결과 주소 (없거나 오래됐으면 null)
export function readResultReturn(): string | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? 'null') as Saved | null
    if (!s || typeof s.path !== 'string' || !s.path.startsWith('/') || Date.now() - s.at > MAX_AGE) return null
    return s.path
  } catch { return null }
}

// 결과 화면에서: 지금 주소로 돌아온 것이면 저장해 둔 위치를 꺼냄 (한 번만)
export function takeResultReturn(): number | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? 'null') as Saved | null
    if (!s || s.path !== here() || Date.now() - s.at > MAX_AGE) return null
    sessionStorage.removeItem(RETURN_KEY)
    return s.y
  } catch { return null }
}

// 화면이 그려진 뒤 위치로 이동 (이미지·글꼴로 높이가 바뀌는 것까지 한 번 더 맞춤)
export function scrollToSaved(y: number) {
  requestAnimationFrame(() => {
    window.scrollTo({ top: y, behavior: 'instant' })
    setTimeout(() => window.scrollTo({ top: y, behavior: 'instant' }), 250)
  })
}

// 프로필의 "왜 ○○일까?" → 상세 결과의 "왜 이 원형인가요?"로 바로
export function setReportFocus(section: 'why') { try { sessionStorage.setItem(FOCUS_KEY, section) } catch { /* 저장 불가 */ } }
export function takeReportFocus(): string | null {
  try { const v = sessionStorage.getItem(FOCUS_KEY); sessionStorage.removeItem(FOCUS_KEY); return v } catch { return null }
}
