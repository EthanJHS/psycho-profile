// 진로 리포트 상품 설명 — 홈·무료 결과·판매 페이지가 같은 문구를 쓴다 (가격은 pricing.ts, 질문 수는 paid-v2/items.ts itemCount)
import type { LifeStage, Plan } from '@/lib/paid-v2/items'

export type SellableStage = Exclude<LifeStage, 'high'>

export const STAGE_LABEL: Record<SellableStage, string> = { college: '대학생', jobseeker: '취준생', worker: '직장인' }

// 상품마다 "어떤 고민에 맞는지" 한 문장
export const PLAN_INFO: Record<Plan, { name: string; fit: string }> = {
  find: { name: '탐색', fit: '어떤 일을 해야 할지 모르겠을 때' },
  do: { name: '향상', fit: '지금 하는 공부·준비·일에서 막힐 때' },
  both: { name: '묶음', fit: '방향과 실행을 함께 정리하고 싶을 때' },
}

// 시기별로 실제 리포트에 들어가는 대표 내용 (lib/career/report-content.ts 장 구성과 맞춤)
export const PRODUCT_COPY: Record<SellableStage, { find: string; do: string }> = {
  college: { find: '전공 이후 먼저 살펴볼 직무 후보, 전공 전환 고민 정리', do: '학업 전략, 팀 프로젝트와 발표에서의 나' },
  jobseeker: { find: '먼저 살펴볼 직무 후보와 직무별 AI 변화 전망', do: '자기소개서에 쓸 강점 후보, 면접과 불합격 회복' },
  worker: { find: '지금 직장 진단(바꿀까, 조정할까)과 맞는 직무', do: '지금 자리에서의 성과, 잡 크래프팅, 번아웃 신호' },
}

export const COMMON_CHAPTERS = '모든 리포트에 관계 패턴, 시기별 스트레스 반응, 성장 로드맵이 함께 들어가요.'
