// 무료 검사 전에 판매 페이지에서 고른 상품 — 검사를 마친 뒤 그 상품으로 돌아갈 수 있게 이 탭에 기억 (2026-11-26)
// 결과 첫 화면(원형 프로필)도 읽기 때문에, 무거운 견본 컴포넌트와 분리해 둔다 (2026-12-16)
import type { Plan } from '@/lib/paid-v2/items'
import type { SellableStage } from '@/lib/career/products'

export const PICK_KEY = 'pp_career_pick'
const STAGES: SellableStage[] = ['college', 'jobseeker', 'worker']
const PLANS: Plan[] = ['find', 'do', 'both']

export function saveCareerPick(stage: SellableStage, plan: Plan) {
  try { sessionStorage.setItem(PICK_KEY, `${stage}-${plan}`) } catch { /* 저장 못 해도 진행 */ }
}
export function parseCareerPick(raw: string | null): { stage: SellableStage; plan: Plan } | null {
  const [s, p] = (raw ?? '').split('-')
  return STAGES.includes(s as SellableStage) && PLANS.includes(p as Plan) ? { stage: s as SellableStage, plan: p as Plan } : null
}
export function readCareerPick() {
  try { return parseCareerPick(sessionStorage.getItem(PICK_KEY)) } catch { return null }
}
