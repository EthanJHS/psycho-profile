import CareerClient from './CareerClient'
import { getCareerPreviewData } from '@/lib/career/sample-excerpt'
import { SELLABLE_STAGES } from '@/lib/career/pricing'
import type { LifeStage, Plan } from '@/lib/paid-v2/items'

// 판매 페이지 — 견본(가상 인물 리포트 일부)은 서버에서 만들어 넘기고,
// 무료 결과·홈의 견본에서 고른 시기·상품(?stage=&plan=)을 미리 선택한다. 판매 대상이 아닌 값은 무시
const PLANS: Plan[] = ['find', 'do', 'both']

export default async function CareerPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const sp = await searchParams
  const stage = typeof sp.stage === 'string' && (SELLABLE_STAGES as string[]).includes(sp.stage) ? (sp.stage as LifeStage) : undefined
  const plan = typeof sp.plan === 'string' && (PLANS as string[]).includes(sp.plan) ? (sp.plan as Plan) : undefined
  return <CareerClient preview={getCareerPreviewData()} initialStage={stage} initialPlan={plan} />
}
