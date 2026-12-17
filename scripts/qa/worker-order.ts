// 직장인 "지금 직장 진단"이 직무 목록 순서에 따라 바뀌지 않는지 — DB·네트워크 없음. report-golden.ts가 import해서 npm run qa:report에서 함께 실행된다.
// 단독 실행: node --no-warnings --import ./scripts/qa/ts-transpile.mjs scripts/qa/worker-order.ts
//
// 근거: 2026-12-17 목록 순서 의존 수정 (개인 성격 분석툴 창, 원본 스크립트 worker-order-regression.mjs를 QA 창이 옮김)
// - 지금 직무의 순위는 동점이면 목록 순서로 갈렸음 → 판정은 동점 구간(rankLo~rankHi) 전체로
// - 구간이 하위 절반에 다 들어갈 때만 "점수상 거리"를 근거로 씀(misfit), 걸치면 'unclear', 목록에 없으면 계산 불가
// - 모두 동점이면 순위 번호를 쓰지 않음
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreCareer, type Answers } from '../../lib/career/score'
import { buildCareerReport, type CareerReport } from '../../lib/career/report-content'
import { CAREER_JOBS } from '../../lib/career/jobs'
import { INTEREST_ITEMS as I, VALUE_CARDS as V, ATTACHMENT_ITEMS as AT, STRESS_ITEMS as ST, STYLE_ITEMS as WS, STAGE_GOAL_MODULES as M } from '../../lib/paid-v2/items'
import type { HexacoFactor } from '../../lib/scoring-hexaco'

const DIAG = '지금 직장 진단'
const MISFIT = '직무가 맞지 않을 가능성을 살펴볼 때예요'
const obj = Object.fromEntries
function seeded(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}
type Plan = 'find' | 'both'
function run(a: Answers, hexaco: Record<HexacoFactor, number>, plan: Plan) {
  const extra = plan === 'both' ? { ...obj(WS.map(x => [x.id, 3])), ...obj(M.worker.do.items.map(x => [x.id, 3])), track: '아직 모르겠다' } : {}
  const s = scoreCareer('worker', plan, { ...a, ...extra }, hexaco)
  const r: CareerReport = buildCareerReport(s, '수호자')
  const diag = r.chapters.find(c => c.title === DIAG)
  return { s, r, diag: JSON.stringify(diag), head: (diag?.blocks[0] as { title?: string } | undefined)?.title, summary: r.summary, title: r.title }
}
// 요약 속 후보 이름은 동점끼리 순서만 바뀔 수 있음(후보 정렬은 이번 범위 밖) → 이름 집합으로 비교
const normSummary = (t: string) => t.replace(/\(([^()]*(?:\([^()]*\)[^()]*)*) 등\)/g, (_, xs: string) => '(' + xs.split(', ').sort().join(', ') + ' 등)')
// 직무 목록 순서를 바꿔 실행하고 반드시 원래대로 되돌림
function withOrder<T>(order: 'reverse' | (() => number), fn: () => T): T {
  const original = [...CAREER_JOBS]
  try {
    if (order === 'reverse') CAREER_JOBS.reverse()
    else for (let n = CAREER_JOBS.length; n > 1; n--) { const j = Math.floor(order() * n); [CAREER_JOBS[n - 1], CAREER_JOBS[j]] = [CAREER_JOBS[j], CAREER_JOBS[n - 1]] }
    return fn()
  } finally { CAREER_JOBS.splice(0, CAREER_JOBS.length, ...original) }
}

test('직장인 지금 직장 진단·요약·제목이 직무 목록 순서와 무관 (가상 응답 400개 × 탐색·묶음 × 역순·섞기 5회)', () => {
  const r = seeded(20261217)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]
  const NAMES = CAREER_JOBS.map(j => j.name)
  const DIRS = M.worker.find.choices[0].options
  let tied = 0
  for (let i = 0; i < 400; i++) {
    // 동점을 많이 만들기 위해 일부 사례는 흥미·가치를 한 값으로 고정, 10건 중 1건은 목록에 없는 직무
    const flat = i % 4 === 0 ? pick([2, 3, 4]) : null
    const val = () => flat ?? pick([1, 2, 3, 3, 4, 5])
    const a: Answers = {
      ...obj([...AT, ...ST, ...I].map(x => [x.id, val()])),
      ...obj(V.map(x => ['V_' + x.id, val()])), ...obj(V.map(x => ['F_' + x.id, val()])),
      ...obj(M.worker.find.items.map(x => [x.id, pick([1, 2, 3, 4, 5])])),
      currentJob: i % 10 === 9 ? '기타' : pick(NAMES), years: '3~5년', direction: pick(DIRS),
    }
    const hexaco = obj([...'HEXACO'].map(f => [f, pick([2, 2.13, 2.5, 3, 3.5, 3.88, 4])])) as Record<HexacoFactor, number>
    for (const plan of ['find', 'both'] as Plan[]) {
      const base = run(a, hexaco, plan)
      const cj = base.s.currentJob
      if (cj && cj.rankLo !== cj.rankHi) tied++
      const variants: [string, ReturnType<typeof run>][] = [['역순', withOrder('reverse', () => run(a, hexaco, plan))]]
      for (let k = 0; k < 5; k++) variants.push([`섞기${k + 1}`, withOrder(r, () => run(a, hexaco, plan))])
      for (const [name, v] of variants) {
        assert.equal(v.diag, base.diag, `#${i} ${plan} ${name}: 지금 직장 진단 장이 달라짐 (${base.head} → ${v.head})`)
        assert.equal(normSummary(v.summary), normSummary(base.summary), `#${i} ${plan} ${name}: 요약`)
        assert.equal(v.title, base.title, `#${i} ${plan} ${name}: 제목`)
      }
      // 점수상 거리(misfit)는 동점 구간 전체가 하위 절반일 때만
      if (base.head === MISFIT) assert.ok(cj && cj.rankLo! > cj.total / 2, `#${i} ${plan}: 구간이 하위 절반이 아닌데 misfit (${cj ? `${cj.rankLo}~${cj.rankHi}` : '목록에 없음'})`)
    }
  }
  assert.ok(tied >= 50, `지금 직무가 동점인 사례가 너무 적음 (${tied}) — 검사가 순서 의존을 드러내지 못함`)
  // 원래 순서로 돌아왔는지
  assert.equal(CAREER_JOBS.length, NAMES.length)
  assert.deepEqual(CAREER_JOBS.map(j => j.name), NAMES)
})

// 고정 사례: 모든 평정 3·간호·보건의료 (45개 모두 동점)
const each = (xs: readonly { id: string }[]) => obj(xs.map(x => [x.id, 3]))
const FIXED: Answers = { ...each([...AT, ...ST, ...I, ...M.worker.find.items]), ...obj(V.map(x => ['V_' + x.id, 3])), ...obj(V.map(x => ['F_' + x.id, 3])), currentJob: '간호·보건의료', years: '3~5년', direction: '한 분야의 깊은 전문가' }
const AVG = obj([...'HEXACO'].map(f => [f, 3])) as Record<HexacoFactor, number>

test('모두 동점이면 순위 번호 없이 "순위를 매기지 않았어요", 진단은 "계산으로 판단하기 어려워요"', () => {
  for (const plan of ['find', 'both'] as Plan[]) {
    const x = run(FIXED, AVG, plan)
    const cj = x.s.currentJob!
    assert.deepEqual([cj.rankLo, cj.rankHi], [1, cj.total], `${plan}: 전부 동점 (전제)`)
    assert.match(x.diag, /순위를 매기지 않았어요/, `${plan}: 진단 문장`)
    assert.doesNotMatch(x.diag, /\d+번째|\d+~\d+위|\d+위/, `${plan}: 진단에 순위 번호`)
    const note = JSON.stringify(x.r).match(/이 목록에서 뺐어요\(([^)]*)\)/)?.[1] ?? ''
    assert.match(note, /모두 같은 점수/, `${plan}: 후보 장 안내`)
    assert.doesNotMatch(note, /\d+위/, `${plan}: 후보 장 안내에 순위 번호`)
    if (plan === 'find') assert.equal(x.head, '지금 하는 일이 맞는지는 계산으로 판단하기 어려워요')
  }
})

test('목록에 없는 직무("기타")는 순위 근거로 쓰지 않음: 직무가 안 맞는다 5점이어도 misfit 아님, "계산하지 못했어요"', () => {
  const x = run({ ...FIXED, currentJob: '기타', WF1: 5 }, AVG, 'find')
  assert.equal(x.s.currentJob, undefined, '전제: 목록에 없음')
  assert.notEqual(x.head, MISFIT)
  assert.match(x.diag, /목록에 없어 흥미와의 거리는 계산하지 못했어요/)
})

test('지금 직무가 하위권(far)인데 맞지 않다는 응답이 강하지 않으면: "크게 부딪히지 않아요"라고 하지 않고 거리가 있다고 밝힘', () => {
  // 흥미·가치를 고르게 흩어 동점을 줄인 응답에서, 동점 구간 전체가 하위 절반인 직무를 찾음 (시드 고정)
  const r = seeded(1217)
  let found = 0
  for (let i = 0; i < 300 && found < 5; i++) {
    const a: Answers = { ...FIXED, ...obj(I.map(it => [it.id, 1 + Math.floor(r() * 5)])), ...obj(V.map(v => ['V_' + v.id, 1 + Math.floor(r() * 5)])), WF1: 2 }
    const all = CAREER_JOBS.map(j => j.name)
    const name = all[Math.floor(r() * all.length)]
    const x = run({ ...a, currentJob: name }, AVG, 'find')
    const cj = x.s.currentJob
    if (!cj || !(cj.rankLo! > cj.total / 2)) continue
    found++
    assert.doesNotMatch(x.diag, /흥미·가치와 크게 부딪히지 않아요/, `${name}: 하위권인데 "크게 부딪히지 않아요"`)
    if (x.head === '지금 자리가 크게 어긋나 있지는 않아요') assert.match(x.diag, /거리가 있는 편이지만, 이것만으로 옮길 이유가 되지는 않아요/, name)
  }
  assert.ok(found >= 5, `하위 절반 사례 부족 (${found})`)
})
