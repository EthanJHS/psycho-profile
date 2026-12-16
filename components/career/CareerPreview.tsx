'use client'

// 진로 리포트 견본 + 상품·가격 — 무료 결과(result)·홈(home)·판매 페이지의 결과 없는 화면(career)이 같이 쓴다 (2026-11-24)
// 가짜 흐림 대신, 가상 인물의 실제 리포트 일부(lib/career/sample-excerpt.ts)를 그대로 보여 준다.
// 원칙: 견본은 가상 인물이라고 바로 위에 밝히고, 아직 받지 않은 흥미·가치를 추정해 "내 결과"처럼 보이게 하지 않는다.
import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Plan } from '@/lib/paid-v2/items'
import { PRICES, formatWon } from '@/lib/career/pricing'
import { STAGE_LABEL, PLAN_INFO, PRODUCT_COPY, COMMON_CHAPTERS, type SellableStage } from '@/lib/career/products'
import type { CareerPreviewData } from '@/lib/career/sample-excerpt'
import { PICK_KEY, parseCareerPick } from '@/lib/career/pick'
import { RenderBlock } from '@/components/career/ReportView'
import { GOLD, GOLD_BRIGHT, GOLD_SOFT, TEXT, MUTED, FAINT, GOLD_BUTTON } from '@/lib/theme'

const SERIF = 'var(--font-serif), "Nanum Myeongjo", "Noto Serif KR", serif'
const STAGES: SellableStage[] = ['college', 'jobseeker', 'worker']
const PLANS: Plan[] = ['find', 'do', 'both']
type Concern = 'find' | 'do' | 'curious'
const CONCERNS: { id: Concern; label: string }[] = [
  { id: 'find', label: '어떤 일을 해야 할지 모르겠어요' },
  { id: 'do', label: '지금 하는 공부·준비·일에서 막혀요' },
  { id: 'curious', label: '그냥 내 성격이 궁금했어요' },
]

export type CareerPreviewEvent =
  | { type: 'concern'; concern: Concern }
  | { type: 'sample'; stage: SellableStage; plan: 'find' | 'do' }
  | { type: 'cta'; stage: SellableStage; plan: Plan }

// 고른 상품 기억 — lib/career/pick.ts로 옮김 (기존 import 경로 유지용 재수출)
export { saveCareerPick, parseCareerPick, readCareerPick } from '@/lib/career/pick'
const noSubscribe = () => () => {}
function useCareerPickRaw(): string | null {
  return useSyncExternalStore(noSubscribe, () => { try { return sessionStorage.getItem(PICK_KEY) } catch { return null } }, () => null)
}

const chip = (on: boolean): React.CSSProperties => ({
  padding: '9px 12px', borderRadius: 999, fontSize: 13.5, cursor: 'pointer', lineHeight: 1.3,
  border: `1.5px solid ${on ? GOLD_BRIGHT : GOLD_SOFT}`, background: on ? 'rgba(200,160,48,0.14)' : 'transparent',
  color: on ? TEXT : MUTED, fontWeight: on ? 800 : 500,
})

export default function CareerPreview({ data, mode, onEvent, id = 'career-preview', initialStage, initialPlan }: {
  data: CareerPreviewData
  mode: 'result' | 'home' | 'career'
  onEvent?: (e: CareerPreviewEvent) => void
  id?: string
  initialStage?: SellableStage   // 판매 페이지 주소(?stage=&plan=)로 들어온 선택을 그대로 이어받음
  initialPlan?: Plan
}) {
  const [concern, setConcern] = useState<Concern | null>(null)
  const [chosenStage, setChosenStage] = useState<SellableStage>(initialStage ?? 'jobseeker')
  const [chosenPlan, setChosenPlan] = useState<Plan>(initialPlan ?? 'find')
  const [touched, setTouched] = useState(false)
  const [planPicked, setPlanPicked] = useState(false)          // 방문자가 상품 칸을 직접 눌렀는지
  // 견본 탭은 "보는 내용"만 바꾼다 — 구매 상품·가격·질문 수·버튼 주소는 그대로 (2026-12-16)
  const [sampleTab, setSampleTab] = useState<'find' | 'do' | null>(null)
  const [expanded, setExpanded] = useState(false)
  // 무료 결과 화면: 검사 전에 고른 상품이 있으면 돌아가는 길을 맨 위에
  const pick = parseCareerPick(useCareerPickRaw())
  const returnPick = mode === 'result' ? pick : null
  // 검사 전에 고른 상품을 탭·견본·질문 수·구매 버튼의 첫 선택으로 (2026-12-07). 방문자가 직접 바꾸면 그 선택이 우선
  const stage = !touched && returnPick ? returnPick.stage : chosenStage
  const plan = !touched && returnPick ? returnPick.plan : chosenPlan
  const setStage = (x: SellableStage) => { setTouched(true); setChosenPlan(plan); setChosenStage(x) }
  // 상품을 직접 고르면 견본도 그 상품 내용으로 (묶음이면 보던 탭 유지)
  const setPlan = (x: Plan) => { setTouched(true); setPlanPicked(true); setChosenStage(stage); setChosenPlan(x); if (x !== 'both') setSampleTab(null) }
  const restorePick = () => { setTouched(false); setSampleTab(null) }
  const samplePlan: 'find' | 'do' = sampleTab ?? (plan === 'do' ? 'do' : 'find')
  const excerpt = data.excerpts[`${stage}-${samplePlan}`]
  // "그냥 내 성격이 궁금했어요"를 고르면 진로 견본·가격은 접어 둔다 — 물어본 답에 맞게 화면을 바꿈
  const collapsed = mode === 'result' && concern === 'curious' && !expanded

  // 견본이 처음 화면에 들어왔을 때 한 번만 기록
  const sampleRef = useRef<HTMLDivElement>(null)
  const seenRef = useRef(false)
  const latest = useRef({ stage, samplePlan, onEvent })
  useEffect(() => { latest.current = { stage, samplePlan, onEvent } })
  useEffect(() => {
    const el = sampleRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || seenRef.current) return
      seenRef.current = true
      const l = latest.current
      l.onEvent?.({ type: 'sample', stage: l.stage, plan: l.samplePlan })
    }, { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [collapsed])

  // 고민 선택은 견본을 그 내용으로 바꾼다. 상품은 미리 고른 것도, 직접 고른 것도, 묶음도 없을 때만 추천으로 바꿈
  // (검사 전에 고른 상품이나 묶음이 고민 칩 하나로 단품으로 바뀌지 않게, 2026-12-16)
  function pickConcern(c: Concern) {
    setConcern(c)
    if (c !== 'curious') {
      setSampleTab(c)
      if (!returnPick && !planPicked && plan !== 'both') setChosenPlan(c)
    }
    onEvent?.({ type: 'concern', concern: c })
  }

  const cta = mode === 'career'
    ? { href: '/hexaco-test?start=1', label: '무료 원형 검사부터 시작하기 →' }
    : { href: `/career?stage=${stage}&plan=${plan}`, label: `${STAGE_LABEL[stage]} · ${PLAN_INFO[plan].name} ${formatWon(PRICES[plan])} 자세히 보기 →` }

  return (
    <section id={id} aria-labelledby={`${id}-title`} style={{ scrollMarginTop: 72 }}>
      <div style={{ textAlign: 'center', marginBottom: 18 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: GOLD, letterSpacing: '0.22em', marginBottom: 8 }}>CORE CAREER</p>
        <h2 id={`${id}-title`} style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 700, color: TEXT, lineHeight: 1.4, marginBottom: 8, textWrap: 'balance' }}>
          추가 질문으로 정리하는<br />나의 진로·실행 계획
        </h2>
        <p style={{ fontSize: 14, color: MUTED, lineHeight: 1.7 }}>
          무료 검사의 성격 점수에 추가 질문을 더해 만드는 리포트예요. 탐색은 흥미·가치로 직무 후보를 고르고, 향상은 일하는 방식과 지금 막히는 지점을 살펴 이번 주 해 볼 과제를 정해요.
        </p>
      </div>

      {/* 아래에서 다른 상품을 고르면 이 칸은 "이동"이 아니라 "되돌리기"로 바뀐다 — 두 버튼이 서로 다른 상품으로 가지 않게 (2026-12-10) */}
      {returnPick && touched && (returnPick.stage !== stage || returnPick.plan !== plan) ? (
        <p style={{ fontSize: 13, color: MUTED, marginBottom: 18 }}>
          먼저 고르셨던 리포트: {STAGE_LABEL[returnPick.stage]} · {PLAN_INFO[returnPick.plan].name}{' '}
          <button type="button" onClick={restorePick} style={{ background: 'none', border: 'none', padding: 0, color: GOLD_BRIGHT, fontSize: 13, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
            그 리포트로 되돌리기
          </button>
        </p>
      ) : returnPick && (
        <div style={{ border: `1.5px solid ${GOLD_BRIGHT}`, borderRadius: 14, padding: '12px 14px', marginBottom: 18, background: 'rgba(200,160,48,0.1)' }}>
          <p style={{ fontSize: 13, color: MUTED, marginBottom: 6 }}>고르신 리포트</p>
          <Link href={`/career?stage=${returnPick.stage}&plan=${returnPick.plan}`}
            onClick={() => onEvent?.({ type: 'cta', stage: returnPick.stage, plan: returnPick.plan })}
            style={{ fontSize: 15, fontWeight: 800, color: GOLD_BRIGHT, textDecoration: 'none' }}>
            {STAGE_LABEL[returnPick.stage]} · {PLAN_INFO[returnPick.plan].name} {formatWon(PRICES[returnPick.plan])} 이어서 보기 →
          </Link>
        </div>
      )}

      {mode === 'result' && (
        <div style={{ marginBottom: 18 }}>
          <p style={{ fontSize: 13.5, color: TEXT, fontWeight: 700, marginBottom: 8 }}>지금 가장 궁금한 건 무엇인가요? <span style={{ fontWeight: 400, color: FAINT }}>(선택)</span></p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CONCERNS.map(c => (
              <button key={c.id} type="button" aria-pressed={concern === c.id} onClick={() => pickConcern(c.id)} style={chip(concern === c.id)}>{c.label}</button>
            ))}
          </div>
          {concern === 'curious' && (
            <p style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.7, marginTop: 10 }}>
              좋아요. 아래 &ldquo;내 결과 링크 복사&rdquo;로 결과를 저장하거나 친구와 비교해 보세요.
            </p>
          )}
        </div>
      )}

      {collapsed ? (
        <div style={{ textAlign: 'center' }}>
          <button type="button" onClick={() => setExpanded(true)} style={{ ...chip(false), padding: '10px 18px' }}>
            진로 리포트도 둘러보기
          </button>
        </div>
      ) : (<>

      {/* 시기 선택 — 선택 상태는 테두리·굵기로, 금색 채움은 주 버튼에만 */}
      <div role="tablist" aria-label="시기 선택" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
        {STAGES.map(s => (
          <button key={s} type="button" role="tab" aria-selected={stage === s} onClick={() => setStage(s)} style={{ ...chip(stage === s), textAlign: 'center' }}>{STAGE_LABEL[s]}</button>
        ))}
      </div>

      {/* 견본 */}
      <div ref={sampleRef} style={{ border: `1px solid ${GOLD_SOFT}`, borderRadius: 16, background: 'rgba(20,15,24,0.75)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', borderBottom: `1px solid ${GOLD_SOFT}` }} role="tablist" aria-label="견본 종류">
          {(['find', 'do'] as const).map(p => (
            <button key={p} type="button" role="tab" aria-selected={samplePlan === p} onClick={() => setSampleTab(p)} style={{
              flex: 1, padding: '11px 0', fontSize: 13.5, cursor: 'pointer', border: 'none',
              borderBottom: `2px solid ${samplePlan === p ? GOLD_BRIGHT : 'transparent'}`,
              background: 'transparent', color: samplePlan === p ? TEXT : MUTED, fontWeight: samplePlan === p ? 800 : 500,
            }}>{PLAN_INFO[p].name} 견본</button>
          ))}
        </div>
        <div style={{ padding: '14px 16px 16px' }}>
          <p style={{ fontSize: 11.5, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.12em', marginBottom: 4 }}>
            가상 인물 견본 · {STAGE_LABEL[stage]} · {PLAN_INFO[samplePlan].name}{plan === 'both' ? ' (묶음에 들어가는 내용 중 일부)' : ''}
          </p>
          {/* 단품을 고른 채 다른 견본을 보면, 지금 고른 상품에는 없는 내용이라고 알림 */}
          {plan !== 'both' && samplePlan !== plan && (
            <p style={{ fontSize: 12.5, color: MUTED, marginBottom: 6 }}>지금 고른 {PLAN_INFO[plan].name}에는 들어 있지 않은 내용이에요. 둘 다 받으려면 아래에서 묶음을 고르세요.</p>
          )}
          {excerpt ? (
            <>
              <p style={{ fontSize: 14.5, fontWeight: 700, color: TEXT, lineHeight: 1.5 }}>{excerpt.who}</p>
              <p style={{ fontSize: 13, color: FAINT, lineHeight: 1.65, margin: '6px 0 14px' }}>
                이 인물의 가상 응답으로 실제 리포트와 같은 규칙에 따라 만든 일부예요. {samplePlan === 'find'
                  ? '내 리포트는 내가 추가로 답한 흥미·가치에 따라 달라지고, 근거가 부족하면 직무 추천을 보류할 수 있어요.'
                  : '내 리포트는 내가 추가로 답한 일하는 방식·가치·지금 막히는 점에 따라 달라져요.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {excerpt.items.map((it, i) => (
                  <div key={i}>
                    <p style={{ fontSize: 12, color: GOLD_BRIGHT, marginBottom: 6 }}>— {it.chapter}</p>
                    <RenderBlock b={it.block} />
                    {/* 자른 양식(비교표 1줄)은 위 직무 후보 안내와 같은 말이라 반복하지 않음 */}
                    {it.trimmed && it.block.type === 'picks' && <p style={{ fontSize: 12.5, color: FAINT, marginTop: 6 }}>견본에서는 1순위 후보만 보여 드려요. 실제 리포트에는 후보가 더 있어요.</p>}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p style={{ fontSize: 13.5, color: MUTED }}>이 조합의 견본을 준비하지 못했어요.</p>
          )}
        </div>
      </div>
      <p style={{ fontSize: 13, color: FAINT, lineHeight: 1.6, margin: '10px 2px 16px' }}>{COMMON_CHAPTERS}</p>

      {/* 상품·가격 — 이름·맞는 고민·받는 것·질문 수·가격을 한 묶음으로 */}
      <div role="radiogroup" aria-label="상품 선택" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
        {PLANS.map(p => {
          const on = plan === p
          const receives = p === 'both' ? '한 번의 추가 질문으로 탐색과 향상 내용을 종합 리포트 한 편에서 확인' : PRODUCT_COPY[stage][p]
          return (
            <button key={p} type="button" role="radio" aria-checked={on} onClick={() => setPlan(p)} style={{
              textAlign: 'left', cursor: 'pointer', borderRadius: 14, padding: '12px 14px',
              border: `1.5px solid ${on ? GOLD_BRIGHT : GOLD_SOFT}`, background: on ? 'rgba(200,160,48,0.1)' : 'rgba(255,255,255,0.02)',
            }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontFamily: SERIF, fontSize: 16, fontWeight: 700, color: TEXT }}>{PLAN_INFO[p].name}</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: TEXT, fontVariantNumeric: 'tabular-nums' }}>{formatWon(PRICES[p])}</span>
              </span>
              <span style={{ display: 'block', fontSize: 13.5, color: MUTED, marginTop: 3 }}>{PLAN_INFO[p].fit}</span>
              <span style={{ display: 'block', fontSize: 13, color: FAINT, marginTop: 4, lineHeight: 1.55 }}>
                {receives} · 추가 질문 {data.counts[`${stage}-${p}`]}개{p === 'do' ? ' · 직무 추천은 들어 있지 않아요' : ''}
              </span>
            </button>
          )
        })}
      </div>

      <div style={{ textAlign: 'center' }}>
        <Link href={cta.href} onClick={() => onEvent?.({ type: 'cta', stage, plan })} style={{
          display: 'inline-block', padding: '14px 22px', borderRadius: 999, background: GOLD_BUTTON, color: '#1a1206',
          fontSize: 14.5, fontWeight: 800, textDecoration: 'none', boxShadow: '0 8px 28px rgba(200,160,48,0.22)',
        }}>{cta.label}</Link>
        <p style={{ fontSize: 13, color: FAINT, marginTop: 10, lineHeight: 1.6 }}>
          {mode === 'career'
            ? '진로 리포트는 무료 검사 결과를 바탕으로 만들어요. 검사를 마친 뒤 이 화면으로 돌아오면 결제할 수 있어요.'
            : '결제 전에 범위와 환불 조건을 한 번 더 보여 드려요.'}
        </p>
      </div>
      </>)}
    </section>
  )
}
