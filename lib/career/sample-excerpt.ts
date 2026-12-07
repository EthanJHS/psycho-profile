// 판매용 견본 — 가상 인물(lib/career/samples.ts)의 실제 리포트에서 대표 블록만 잘라 보여 준다 (2026-11-24)
// 서버에서만 호출한다(페이지 컴포넌트). 리포트 생성 엔진을 방문자 브라우저로 보내지 않도록 결과(JSON)만 넘긴다.
// 원칙: 실제 리포트와 같은 생성 규칙·같은 블록을 쓰고, 견본에만 있는 내용을 덧붙이지 않는다(일부를 줄이는 것만 허용).
import { PERSONAS, samplePersonaScores } from '@/lib/career/samples'
import { buildCareerReport, type Block } from '@/lib/career/report-content'
import { itemCount, type Plan } from '@/lib/paid-v2/items'
import type { SellableStage } from '@/lib/career/products'

export interface ExcerptItem { chapter: string; block: Block; trimmed?: boolean }
export interface SampleExcerpt { stage: SellableStage; plan: Exclude<Plan, 'both'>; who: string; items: ExcerptItem[] }
export interface CareerPreviewData {
  excerpts: Record<string, SampleExcerpt>                 // key: `${stage}-${plan}` (find·do)
  counts: Record<string, number>                          // key: `${stage}-${plan}` (find·do·both) 추가 질문 수
}

const STAGES: SellableStage[] = ['college', 'jobseeker', 'worker']
const titleOf = (b: Block) => ((b as { title?: string }).title ?? '')

function excerptFor(stage: SellableStage, plan: 'find' | 'do'): SampleExcerpt | null {
  const persona = PERSONAS.find(p => p.stage === stage && p.plan === plan)
  const scores = persona && samplePersonaScores(persona)
  if (!persona || !scores) return null
  const report = buildCareerReport(scores, scores.archetype.name)
  const all = report.chapters.flatMap(c => (c.blocks as Block[]).map(block => ({ chapter: c.title, block })))
  const find = (pred: (x: { chapter: string; block: Block }) => boolean) => all.find(pred)
  const lastForm = [...all].reverse().find(x => x.block.type === 'form')
  const items: ExcerptItem[] = []

  if (plan === 'find') {
    // 직무 후보(1위만) → 다음 행동 → 직접 채우는 양식
    const picks = find(x => x.block.type === 'picks')
    if (picks && picks.block.type === 'picks') {
      const kept = picks.block.items.slice(0, 1)
      items.push({ chapter: picks.chapter, block: { ...picks.block, items: kept }, trimmed: picks.block.items.length > kept.length })
    } else {
      // 근거가 부족해 순위를 보류한 경우 — 보류 안내 자체를 보여 준다
      const hold = find(x => x.chapter.includes('보류'))
      if (hold) items.push(hold)
    }
    const next = find(x => x.block.type === 'list' && titleOf(x.block).includes('다음 행동'))
    if (next) items.push(next)
  } else if (stage === 'jobseeker') {
    // 서류 장: 자기소개서 강점 후보 + 지원 요건과 경험 연결 양식
    const tags = find(x => x.chapter.startsWith('서류') && x.block.type === 'tags')
    const form = find(x => x.chapter.startsWith('서류') && x.block.type === 'form')
    if (tags) items.push(tags)
    if (form) items.push(form)
  } else {
    // 직장인은 잡 크래프팅(지금 자리에서 일하는 방식 바꾸기)이 핵심 — 없으면 공부·일하는 방식
    const method = find(x => x.block.type === 'list' && titleOf(x.block).includes('잡 크래프팅'))
      ?? find(x => x.block.type === 'list' && titleOf(x.block).includes('나에게 맞는 방법'))
    if (method) items.push(method)
  }
  if (lastForm && !items.some(i => i.block.type === 'form')) {
    // 견본에는 1위 후보만 공개하므로, 미리 채운 비교표도 1위 줄만 남김 (2위 후보 노출 방지)
    const b = lastForm.block
    items.push(b.type === 'form' && b.prefill ? { ...lastForm, block: { ...b, rows: 1, prefill: b.prefill.slice(0, 1) }, trimmed: true } : lastForm)
  }
  return { stage, plan, who: persona.who, items }
}

export function getCareerPreviewData(): CareerPreviewData {
  const excerpts: Record<string, SampleExcerpt> = {}
  const counts: Record<string, number> = {}
  for (const stage of STAGES) {
    for (const plan of ['find', 'do'] as const) {
      const e = excerptFor(stage, plan)
      if (e) excerpts[`${stage}-${plan}`] = e
    }
    for (const plan of ['find', 'do', 'both'] as const) counts[`${stage}-${plan}`] = itemCount(stage, plan)
  }
  return { excerpts, counts }
}
