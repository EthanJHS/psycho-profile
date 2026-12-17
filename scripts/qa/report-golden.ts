// 유료 리포트 회귀 검사 — 리포트 조립(lib/career/report-content.ts)의 현재 동작을 고정한다. DB·네트워크 없음.
// 실행: node --no-warnings --import ./scripts/qa/ts-transpile.mjs scripts/qa/report-golden.ts
// 골든 갱신(문구를 의도적으로 바꾸고 REPORT_VERSION을 올린 뒤에만): QA_UPDATE_GOLDEN=1 을 붙여 실행
//
// 왜 필요한가 (2026-10-24 리포트 무결성 감사)
// - 발급된 리포트는 DB에 저장본으로 고정된다(report·report_version). 문구를 바꾸면 REPORT_VERSION을 올려야
//   "어느 버전 문장으로 발급됐는지"가 맞게 남는다 → 문장이 바뀌었는데 버전이 그대로면 실패
// - 1.5단계 수정에서 취준생 "서류" 장이 한 줄 삭제로 통째로 빠졌는데 tsc·채점 오라클은 통과했다 → 장 구조·모순 사례를 직접 단언
// - 묻기만 하고 리포트에 쓰지 않는 문항이 새로 생기지 않게 → 문항 하나만 바꿔 리포트가 달라지는지 확인
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { QUESTIONS, ARCHETYPES, scoreHexaco } from '../../lib/scoring-hexaco'
import { personalizeResult, isLowSignal } from '../../lib/personalize-result'
import { PERSONALIZE_KO } from '../../lib/personalize-text-ko'
import { PERSONALIZE_EN } from '../../lib/en/personalize-text'
import { encodeHexacoAnswers } from '../../lib/hexaco-encoding'
import { buildScreens } from '../../lib/career/flow'
import { computeScores } from '../../lib/career/compute'
import { sanitizeAnswers } from '../../lib/career/server'
import { buildCareerReport, REPORT_VERSION, type Block, type CareerReport } from '../../lib/career/report-content'
import { VALUE_CARDS, INTEREST_ITEMS } from '../../lib/paid-v2/items'
// 무료 결과 문구·저장 검증 검사도 같은 실행에서 돈다 (npm run qa:report)
import './free-result'
import './archetype-trust'
import './sample-preview'
import './factor-guide'
import './result-fixes-1216'
import './worker-order'

type Stage = 'high' | 'college' | 'jobseeker' | 'worker'
type Plan = 'find' | 'do' | 'both'
type Ans = Record<string, unknown>
const STAGES: Stage[] = ['high', 'college', 'jobseeker', 'worker']
const PLANS: Plan[] = ['find', 'do', 'both']
const ROOT = new URL('../../', import.meta.url)
const GOLDEN = new URL('./report-golden.json', import.meta.url)

function seeded(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}
const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)]

// 화면 구성에서 문항·선택지를 읽음 (문항이 바뀌어도 테스트 코드는 그대로)
type Key = { key: string; values: unknown[] }
function keysFor(stage: Stage, plan: Plan): Key[] {
  const ks: Key[] = []
  for (const s of buildScreens(stage, plan)) {
    if (s.kind === 'scale') ks.push({ key: s.id, values: s.scale.map((_: string, i: number) => i + 1) })
    else if (s.kind === 'cards') for (const v of VALUE_CARDS) ks.push({ key: `${s.keyPrefix}${v.id}`, values: [1, 2, 3, 4, 5] })
    else ks.push({ key: s.item.id, values: [...s.item.options.map((o: string) => (s.item.maxSelect ? [o] : o)), ...(s.item.optional ? [undefined] : [])] })
  }
  return ks
}
// 기준 응답: 척도·카드 3, 선택형 첫 선택지
const baseAnswers = (stage: Stage, plan: Plan): Ans => Object.fromEntries(keysFor(stage, plan).map(k => [k.key, k.values.find(v => v !== undefined && v !== 1 && v !== 2) ?? k.values[0]]))
const randomAnswers = (stage: Stage, plan: Plan, r: () => number): Ans => Object.fromEntries(keysFor(stage, plan).map(k => [k.key, pick(r, k.values.filter(v => v !== undefined))]))
const freeAll = (v: number) => encodeHexacoAnswers(Object.fromEntries(QUESTIONS.map(q => [q.id, v]))) as string
const freeRandom = (r: () => number) => encodeHexacoAnswers(Object.fromEntries(QUESTIONS.map(q => [q.id, 1 + Math.floor(r() * 5)]))) as string

function report(stage: Stage, plan: Plan, answers: Ans, free: string) {
  const clean = sanitizeAnswers(stage, plan, Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== undefined)))
  assert.ok(clean, `${stage}/${plan} 응답이 서버 검증을 통과하지 못함`)
  const s = computeScores(stage, plan, clean, free)
  assert.ok(s, `${stage}/${plan} 무료 결과 코드 해독 실패`)
  // DB에 저장됐다 다시 읽는 것과 같게 JSON 왕복
  const stored = JSON.parse(JSON.stringify(s))
  return { s: stored, rep: buildCareerReport(stored, stored.archetype.name) }
}
// 블록 종류마다 필드가 달라서, 글자가 들어 있는 필드를 이름으로 모은다
type Loose = Record<string, unknown>
const strs = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strs) : [])
const blockText = (b: Block): string[] => {
  const o = b as unknown as Loose
  const items = Array.isArray(o.items) ? (o.items as unknown[]).flatMap(x => (typeof x === 'string' ? [x] : ['when', 'what', 'label', 'name', 'desc', 'why', 'caution'].flatMap(k => strs((x as Loose)[k])))) : []
  return [...strs(o.title), ...strs(o.text), ...strs(o.note), ...strs(o.fields), ...items]
}
const plain = (rep: CareerReport): string => [rep.summary, ...rep.chapters.flatMap(c => [c.title, c.sub ?? '', ...c.blocks.flatMap(blockText)])].join('\n')
const textOnly = (rep: CareerReport) => JSON.stringify({ ...rep, chapters: rep.chapters.map(c => ({ ...c, blocks: c.blocks.filter(b => b.type !== 'bars') })) })

// 골든·안정성에 쓰는 가상 인물: 조합마다 기준 응답 1 + 흥미 일자응답 1(탐색) + 무작위 8 — 시드 고정
function personas(stage: Stage, plan: Plan) {
  const r = seeded(STAGES.indexOf(stage) * 10 + PLANS.indexOf(plan) + 20261024)
  const list: { answers: Ans; free: string }[] = [{ answers: baseAnswers(stage, plan), free: freeAll(3) }]
  if (plan !== 'do') list.push({ answers: { ...baseAnswers(stage, plan), ...Object.fromEntries(INTEREST_ITEMS.map(i => [i.id, 4])) }, free: freeAll(4) })
  for (let i = 0; i < 8; i++) list.push({ answers: randomAnswers(stage, plan, r), free: freeRandom(r) })
  return list
}

// ── 1. 안정성 ───────────────────────────────────────────────────────────────
test('12조합 가상 인물 리포트: 오류 없이 만들어지고, undefined·NaN 문자열이 없고, 화면이 그릴 수 있는 블록만 씀', () => {
  // components/career/ReportView.tsx가 처리하는 블록 종류 (case '...')
  const view = readFileSync(new URL('components/career/ReportView.tsx', ROOT), 'utf8')
  const rendered = new Set([...view.matchAll(/case '([a-z]+)'/g)].map(m => m[1]))
  for (const stage of STAGES) for (const plan of PLANS) for (const p of personas(stage, plan)) {
    const { rep } = report(stage, plan, p.answers, p.free)
    assert.ok(rep.chapters.length > 0, `${stage}/${plan} 장 없음`)
    assert.doesNotMatch(plain(rep), /undefined|NaN/, `${stage}/${plan} 깨진 문자열`)
    for (const c of rep.chapters) for (const b of c.blocks) assert.ok(rendered.has(b.type), `${stage}/${plan} "${c.title}"의 블록 ${b.type}을 ReportView가 그리지 않음`)
  }
})

test('같은 저장 점수로 두 번 만들면 같은 리포트 (결정성)', () => {
  for (const stage of STAGES) for (const plan of PLANS) for (const p of personas(stage, plan).slice(0, 3)) {
    const a = report(stage, plan, p.answers, p.free).rep
    const b = report(stage, plan, p.answers, p.free).rep
    assert.deepEqual(a, b, `${stage}/${plan}`)
  }
})

// ── 2. 문장 엔진 버전 ↔ 골든 ─────────────────────────────────────────────────
test('리포트 문장이 바뀌면 REPORT_VERSION도 바뀌어야 함 (골든 해시)', () => {
  const hashes: Record<string, string> = {}
  for (const stage of STAGES) for (const plan of PLANS) {
    const h = createHash('sha256')
    for (const p of personas(stage, plan)) h.update(JSON.stringify(report(stage, plan, p.answers, p.free).rep))
    hashes[`${stage}/${plan}`] = h.digest('hex').slice(0, 16)
  }
  if (process.env.QA_UPDATE_GOLDEN === '1') {
    writeFileSync(GOLDEN, JSON.stringify({ reportVersion: REPORT_VERSION, note: '리포트 문장 골든 해시 — scripts/qa/report-golden.ts. 문구를 바꿨으면 REPORT_VERSION을 올린 뒤 QA_UPDATE_GOLDEN=1로 갱신', hashes }, null, 2) + '\n')
    console.log(`골든 갱신: ${REPORT_VERSION}`)
    return
  }
  assert.ok(existsSync(GOLDEN), 'scripts/qa/report-golden.json 없음 — QA_UPDATE_GOLDEN=1로 처음 한 번 만든다')
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8')) as { reportVersion: string; hashes: Record<string, string> }
  const changed = Object.keys(hashes).filter(k => hashes[k] !== golden.hashes[k])
  if (golden.reportVersion === REPORT_VERSION) {
    assert.deepEqual(changed, [], `리포트 문장이 바뀌었는데 REPORT_VERSION(${REPORT_VERSION})이 그대로예요. lib/career/report-content.ts의 REPORT_VERSION을 올린 뒤 QA_UPDATE_GOLDEN=1로 골든을 갱신하세요. 바뀐 조합: ${changed.join(', ')}`)
  } else {
    assert.fail(`REPORT_VERSION이 ${golden.reportVersion} → ${REPORT_VERSION}로 바뀌었어요. 의도한 변경이면 QA_UPDATE_GOLDEN=1로 골든을 갱신하세요. (문장이 바뀐 조합: ${changed.join(', ') || '없음 — 문장 변화 없이 버전만 올렸는지 확인'})`)
  }
})

// ── 3. 리포트 고정 구조 (정적 확인) ─────────────────────────────────────────
test('발급 리포트 고정: 완료 시 본문·버전 저장, 열람은 저장본 우선, DB 트리거 존재', () => {
  const src = (p: string) => readFileSync(new URL(p, ROOT), 'utf8')
  const complete = src('app/api/career/[id]/complete/route.ts')
  assert.match(complete, /report_version:\s*REPORT_VERSION/, '완료 시 report_version 저장')
  assert.match(complete, /buildCareerReport\(/, '완료 시 본문 생성')
  const get = src('app/api/career/[id]/route.ts')
  assert.match(get, /select\([^)]*report[^)]*\)/, '조회 시 저장본(report) 읽기')
  assert.match(get, /if \(!data\.report/, '저장본이 없을 때만 다시 조립')
  assert.match(src('app/career/report/[id]/page.tsx'), /d\.report \?\?/, '화면은 저장본 우선')
  assert.match(src('supabase/migrations/20261024_assessments_report_snapshot.sql'), /create trigger assessments_report_immutable/, '덮어쓰기 방지 트리거')
})

// ── 4. 감사에서 찾은 모순이 다시 생기지 않음 (2026-10-24 L-1~L-5, V-1) ──────────
const t = (stage: Stage, plan: Plan, over: Ans, free = freeAll(3)) => plain(report(stage, plan, { ...baseAnswers(stage, plan), ...over }, free).rep)
const titles = (stage: Stage, plan: Plan) => report(stage, plan, baseAnswers(stage, plan), freeAll(4)).rep.chapters.map(c => c.title)

test('L-1 취준생 향상·묶음: "서류" 장이 있고 면접 장보다 앞', () => {
  for (const plan of ['do', 'both'] as Plan[]) {
    const ts = titles('jobseeker', plan)
    const doc = ts.findIndex(x => x.startsWith('서류')), iv = ts.findIndex(x => x.startsWith('면접'))
    assert.ok(doc >= 0, `jobseeker/${plan} 서류 장 없음: ${ts.join(' | ')}`)
    assert.ok(iv < 0 || doc < iv, `jobseeker/${plan} 서류 장이 면접 장 뒤`)
  }
})

test('L-2 흥미 18문항을 전부 4·5점으로 답하면 "끌리는 유형 없음"으로 쓰지 않음', () => {
  for (const v of [4, 5]) {
    const txt = t('jobseeker', 'find', Object.fromEntries(INTEREST_ITEMS.map(i => [i.id, v])))
    assert.doesNotMatch(txt, /올라온 활동 유형(이|은) (아직 )?없|끌린다고 답한 활동 유형이 없|이상으로 뚜렷하게 답한 활동 유형이 아직 없/, `흥미 전부 ${v}점`)
  }
})

test('L-3 직장인: "지금 직무가 맞지 않는다" 5점이면 "크게 어긋나 있지 않다"로 진단하지 않음 (지금 직무 순위가 높아도)', () => {
  const txt = t('worker', 'find', { WF1: 5, currentJob: '백엔드 개발자', II1: 5, II2: 5, II3: 5 })
  assert.ok(!txt.includes('지금 자리가 크게 어긋나 있지는 않아요'))
})

test('L-4 직장인: 지금 직무가 "기타"(점수 없음)면 직무-흥미 적합을 단정하지 않음', () => {
  assert.ok(!t('worker', 'find', { currentJob: '기타' }).includes('흥미·가치와 크게 부딪히지 않아요'))
})

test('L-5 직장인 묶음: 초점이 "회복 먼저"면 같은 리포트에 전환 준비 행동이 없음', () => {
  const txt = t('worker', 'both', { WD1: 5, WD2: 5, WF1: 5, WF2: 3, currentJob: '재무·회계', IA1: 5, IA2: 5, IA3: 5, IC1: 1, IC2: 1, IC3: 1 })
  assert.ok(txt.includes('회복 먼저'), '이 입력은 회복 초점이어야 함 (전제 확인)')
  assert.doesNotMatch(txt, /사이드 프로젝트나 사내 겸직|추천 직무 중 지금 경력과 가장 가까운/)
})

test('V-1 중간 점수(외향성·원만성 3.0)를 성향으로 단정하지 않음', () => {
  assert.ok(!t('jobseeker', 'do', {}).includes('차분한 인상을 주는 편'), '취준생 면접')
  assert.ok(!t('worker', 'do', { track: '팀을 이끄는 관리자' }).includes('소모가 클 수 있어요'), '직장인 관리자 트랙')
})

// ── 향상 단품 초점 (2026-11-26 GPT 만족도 검토 반영) ─────────────────────────
// 로드맵 장의 부제 "이번 리포트의 초점: ○○." 와 로드맵 양식 제목으로 확인
const roadmapOf = (rep: CareerReport) => rep.chapters.find(c => c.title === '성장 로드맵')
const focusLabel = (rep: CareerReport) => roadmapOf(rep)?.sub?.match(/초점: (.+?)\./)?.[1]
const formTitle = (rep: CareerReport) => (roadmapOf(rep)?.blocks.find(b => b.type === 'form') as { title?: string } | undefined)?.title
const rep1 = (stage: Stage, plan: Plan, over: Ans) => report(stage, plan, { ...baseAnswers(stage, plan), ...over }, freeAll(3)).rep
test('향상 단품 초점: 응답에 맞는 초점·양식이 켜지고, 요약이 가리키는 양식이 로드맵에 있음', () => {
  const cases: [string, Stage, Ans, string, string][] = [
    ['직장인 관리자 트랙', 'worker', { track: '팀을 이끄는 관리자' }, '리드 역할 작게 해 보기', '리드 경험 기록'],
    ['직장인 전문가 트랙', 'worker', { track: '지금 직무의 깊은 전문가' }, '전문 과제 깊게 해 보기', '전문 과제 기록'],
    ['직장인 미정 + 역할 욕구 보통', 'worker', { track: '아직 모르겠다', WD6: 3 }, '리드와 전문 과제 비교해 보기', '두 역할 비교표'],
    ['대학생 팀 조율(CD3)·무임승차 부담(CD4) 모두 높음', 'college', { CD3: 5, CD4: 5 }, '팀 프로젝트 조율하기', '다음 팀플 역할표'],
    ['취준생 가장 큰 병목이 면접 긴장', 'jobseeker', { JD5: 5 }, '면접 답변 다듬기', '모의 답변 다듬기'],
  ]
  for (const [name, stage, over, focus, form] of cases) {
    const rep = rep1(stage, 'do', over)
    assert.equal(focusLabel(rep), focus, `${name}: 초점`)
    assert.equal(formTitle(rep), form, `${name}: 로드맵 양식`)
    assert.equal(rep.summary.match(/「(.+?)」/)?.[1], form, `${name}: 요약이 가리키는 양식`)
  }
  // 켜지면 안 되는 경우
  assert.notEqual(focusLabel(rep1('worker', 'do', { track: '아직 모르겠다', WD6: 1 })), '리드와 전문 과제 비교해 보기', '역할 욕구 낮음이면 비교 초점 아님')
  assert.notEqual(focusLabel(rep1('college', 'do', { CD3: 5 })), '팀 프로젝트 조율하기', 'CD3만 높으면 팀플 초점 아님')
  assert.notEqual(focusLabel(rep1('jobseeker', 'do', { JD5: 4, JD3: 5 })), '면접 답변 다듬기', '경험 고르기가 더 큰 병목이면 면접 초점 아님')
})

test('지친 정도가 높으면 관리자 트랙이어도 초점은 회복, 로드맵에 리드 시도 없음', () => {
  const rep = rep1('worker', 'do', { track: '팀을 이끄는 관리자', WD1: 5, WD2: 5 })
  assert.equal(focusLabel(rep), '회복 먼저')
  assert.doesNotMatch(plain({ ...rep, summary: '', chapters: [roadmapOf(rep)!] }), /리드를 맡|이끌어 보/)
})

test('면접 초점이면 "면접" 장이 "서류" 장보다 앞', () => {
  const ts = rep1('jobseeker', 'do', { JD5: 5 }).chapters.map(c => c.title)
  const iv = ts.findIndex(x => x.startsWith('면접')), doc = ts.findIndex(x => x.startsWith('서류'))
  assert.ok(iv >= 0 && doc >= 0 && iv < doc, ts.join(' | '))
})

// 추천 카드(picks)의 카드별 이유는 같은 흥미를 근거로 여러 카드에 붙을 수 있어 제외 — 행동·안내 문장의 중복만 본다
test('한 리포트 안에서 같은 문장이 3번 이상 반복되지 않음 (요약·본문·로드맵 중복 제거, 추천 카드 이유 제외)', () => {
  for (const stage of STAGES) for (const plan of PLANS) for (const p of personas(stage, plan)) {
    const r = report(stage, plan, p.answers, p.free).rep
    const noPicks = { ...r, chapters: r.chapters.map(c => ({ ...c, blocks: c.blocks.filter(b => b.type !== 'picks') })) }
    const sentences = plain(noPicks).split(/(?<=[.?!요])\s+|\n/).map(x => x.trim()).filter(x => x.length > 25)
    const cnt = new Map<string, number>()
    for (const x of sentences) cnt.set(x, (cnt.get(x) ?? 0) + 1)
    const over = [...cnt].filter(([, n]) => n >= 3)
    assert.deepEqual(over, [], `${stage}/${plan}`)
  }
})

test('원형 장면 장(시범): 투사·전사에만, 고등학생 제외, 관련 응답이 없으면 "응답만으로는 알 수 없어요"로 끝남', () => {
  const ideal = (id: string) => { const a = ARCHETYPES.find(x => x.id === id)!.profile; return encodeHexacoAnswers(Object.fromEntries(QUESTIONS.map(q => { const p = a[q.factor]; const want = p > 0 ? 5 : p < 0 ? 1 : 3; return [q.id, q.reverse ? 6 - want : want] }))) as string }
  const scene = (rep: CareerReport) => rep.chapters.find(c => c.title.includes('카드에서 이어지는 일 장면'))
  for (const id of ['warrior', 'fighter']) {
    for (const stage of ['college', 'jobseeker', 'worker'] as Stage[]) {
      const rep = report(stage, 'find', baseAnswers(stage, 'find'), ideal(id)).rep
      const ch = scene(rep)
      assert.ok(ch, `${id} ${stage}: 장면 장 없음`)
      // 탐색 단품은 확인 문장의 근거(발언 부담·역할 분담·일하는 방식)를 묻지 않으므로 단정 없이 끝나야 함
      assert.match(JSON.stringify(ch!.blocks[ch!.blocks.length - 1]), /응답만으로는 알 수 없어요/, `${id} ${stage}`)
    }
    assert.equal(scene(report('high', 'find', baseAnswers('high', 'find'), ideal(id)).rep), undefined, `${id} 고등학생`)
  }
  for (const id of ['guardian', 'sage', 'cynic']) assert.equal(scene(report('worker', 'both', baseAnswers('worker', 'both'), ideal(id)).rep), undefined, id)
})

// ── 흥미가 고르게 높을 때 (2026-12-07 광고 전 검수, 12/4 보고서 회귀) ─────────
const ALL_INTEREST = (v: number) => Object.fromEntries(INTEREST_ITEMS.map(i => [i.id, v]))
const VALUE_SPREAD = { V_기여: 5, V_동료: 5, V_성장: 4, V_보상: 2, V_도전: 2 }
const jobChapter = (rep: CareerReport) => rep.chapters.find(c => c.blocks.some(b => b.type === 'picks') || c.title.includes('보류'))
test('흥미 전부 5 + 가치 차이: 요약·후보 장 도입부·부제가 모두 "흥미로는 갈리지 않음, 가치 조건 기준" — "흥미를 가장 크게 반영" 없음', () => {
  for (const [stage, plan, extra] of [['college', 'find', {}], ['jobseeker', 'find', {}], ['jobseeker', 'both', {}], ['worker', 'find', { currentJob: '기타' }]] as [Stage, Plan, Ans][]) {
    const rep = rep1(stage, plan, { ...ALL_INTEREST(5), ...VALUE_SPREAD, ...extra })
    const ch = jobChapter(rep)
    assert.ok(ch && ch.blocks.some(b => b.type === 'picks'), `${stage}/${plan}: 후보 카드가 나와야 함 (전제)`)
    assert.ok(ch!.blocks.some(b => b.type === 'callout' && b.title === '흥미로는 후보가 갈리지 않았어요'), `${stage}/${plan}: 도입부`)
    assert.doesNotMatch(ch!.sub ?? '', /흥미를 가장 크게 반영/, `${stage}/${plan}: 부제`)
    assert.match(rep.summary, /끌린다고 답한 활동을 중심으로 고른 참고 후보/, `${stage}/${plan}: 요약`)
    assert.match(rep.summary, /'(기여·동료|동료·기여)'/, `${stage}/${plan}: 요약이 가치 상위 조건(같은 점수는 카드 순서)을 말함`)
  }
})

// 같은 날 후속: 카드가 3개 이상이면 요약 이름 뒤 "등", 가치 점수가 모두 같으면 가치 조건을 근거로 말하지 않음
test('흥미 고르게 높음 후속: 카드 3개 이상이면 "A, B 등", 가치가 모두 같으면(flat) 요약·도입부·부제에 가치 "조건" 근거 없음', () => {
  const r = seeded(20261207)
  let flatSeen = 0, manySeen = 0
  for (let i = 0; i < 600 && (flatSeen < 3 || manySeen < 3); i++) {
    const stage = (['college', 'jobseeker', 'worker'] as Stage[])[i % 3]
    const a = randomAnswers(stage, 'find', r)
    for (const it of INTEREST_ITEMS) a[it.id] = 4 + Math.floor(r() * 2)
    const flat = i % 2 === 0
    if (flat) for (const v of VALUE_CARDS) a[`V_${v.id}`] = 4
    const { s, rep } = report(stage, 'find', a, freeRandom(r))
    const ch = rep.chapters.find(c => c.blocks.some(b => b.type === 'callout' && b.title === '흥미로는 후보가 갈리지 않았어요'))
    if (!ch) continue
    const cards = ch.blocks.flatMap(b => (b.type === 'picks' ? b.items : [])).length
    const names = rep.summary.match(/직무 후보\((.+)\)는/)?.[1] ?? ''
    if (cards >= 3) { manySeen++; assert.match(names, / 등$/, `${stage}: 카드 ${cards}개인데 "${names}"`) }
    if (s.values.flat) {
      flatSeen++
      const callout = ch.blocks.find(b => b.type === 'callout' && b.title === '흥미로는 후보가 갈리지 않았어요')!
      assert.doesNotMatch(blockText(callout).join(' '), /조건/, `${stage}: 가치가 평평한데 도입부가 조건을 말함`)
      assert.doesNotMatch(ch.sub ?? '', /가치 조건/, `${stage}: 부제`)
      assert.doesNotMatch(rep.summary, /조건과 끌린다고 답한 활동을 중심으로/, `${stage}: 요약`)
    }
  }
  assert.ok(flatSeen >= 3 && manySeen >= 3, `확인 사례 부족 (가치 평평 ${flatSeen}, 카드 3개 이상 ${manySeen})`)
})

test('흥미 전부 5 + 가치 전부 3: 추천 보류, 직무명·순위 없음, 양식에 미리 채운 후보 없음', () => {
  for (const [stage, extra] of [['college', {}], ['jobseeker', {}], ['worker', { currentJob: '기타' }]] as [Stage, Ans][]) {
    const rep = rep1(stage, 'find', { ...ALL_INTEREST(5), ...extra })
    assert.ok(!rep.chapters.some(c => c.blocks.some(b => b.type === 'picks')), `${stage}: 후보 카드가 있음`)
    assert.ok(!rep.chapters.some(c => c.blocks.some(b => b.type === 'form' && b.prefill?.length)), `${stage}: 미리 채운 양식`)
    const ch = jobChapter(rep)
    if (ch) assert.doesNotMatch(plain({ ...rep, summary: '', chapters: [ch] }), /\d+위/, `${stage}: 순위 표현`)
    assert.doesNotMatch(rep.summary, /끌린다고 답한 활동을 중심으로 고른 참고 후보/, `${stage}: 보류인데 후보 근거 문장`)
  }
})

test('미리 채운 비교표: 후보 이름·하는 일 = 후보 장에 보인 카드 앞부분, 추천 보류면 채우지 않음, 이용자가 정하는 양식(선택지·정한 방향)은 채우지 않음', () => {
  let checked = 0
  for (const stage of ['college', 'jobseeker', 'worker'] as Stage[]) for (const plan of ['find', 'both'] as Plan[]) for (const p of personas(stage, plan)) {
    const rep = report(stage, plan, p.answers, p.free).rep
    const shown = rep.chapters.flatMap(c => c.blocks.flatMap(b => (b.type === 'picks' ? b.items : [])))
    const hold = rep.chapters.some(c => c.title.includes('보류')) || !shown.length
    for (const c of rep.chapters) for (const b of c.blocks) if (b.type === 'form' && b.prefill) {
      checked++
      assert.ok(!hold, `${stage}/${plan}: 보류인데 미리 채움`)
      assert.ok(!['선택지 비교표', '정한 방향 점검표'].includes(b.title), `${stage}/${plan}: ${b.title}에 미리 채움`)
      const ni = b.fields.findIndex(f => f === '후보' || f === '후보 직무'), di = b.fields.indexOf('실제로 하는 일')
      b.prefill.forEach((row, k) => {
        assert.equal(row[ni], shown[k]?.name, `${stage}/${plan}: ${k + 1}번째 줄 이름`)
        if (di >= 0) assert.equal(row[di], shown[k]?.desc, `${stage}/${plan}: ${k + 1}번째 줄 하는 일`)
      })
    }
  }
  // 무작위 인물에 미리 채움이 하나도 없으면 검사가 비어 있는 것 — 직장인 전환·관심 분야 좁히기 사례로 직접 확인
  const sw = rep1('worker', 'find', { WF1: 5, currentJob: '재무·회계', IA1: 5, IA2: 5, IA3: 5, IC1: 1, IC2: 1, IC3: 1 })
  const f = roadmapOf(sw)?.blocks.find(b => b.type === 'form')
  assert.ok(f && f.type === 'form' && f.prefill?.length, `직무 전환 초점(${focusLabel(sw)})에 미리 채운 점검표가 없음`)
  const swShown = sw.chapters.flatMap(c => c.blocks.flatMap(b => (b.type === 'picks' ? b.items : [])))
  if (f && f.type === 'form' && f.prefill) f.prefill.forEach((row, k) => assert.equal(row[f.fields.indexOf('후보 직무')], swShown[k]?.name, `직무 전환 점검표 ${k + 1}번째 줄 = ${k + 1}위 후보`))
  assert.ok(checked >= 0)
})

// 주간 제품 검토 2026-10-25 Q02: 추천을 보류했으면 지원 직무군 안내에서 순위를 말하지 않음
test('추천 보류인 취준생 묶음: 지원 직무군 안내에 "N위"·"상위 5개" 같은 순위 문장이 없음', () => {
  for (const v of [3, 5]) {
    const rep = report('jobseeker', 'both', { ...baseAnswers('jobseeker', 'both'), ...Object.fromEntries(INTEREST_ITEMS.map(i => [i.id, v])), targetGroup: ['개발'] }, freeAll(3)).rep
    assert.ok(rep.chapters.some(c => c.title.includes('보류')), `흥미 전부 ${v}점: 추천 보류여야 함 (전제 확인)`)
    const boxes = rep.chapters.flatMap(c => c.blocks).filter(b => b.type === 'callout' && (b.title ?? '').startsWith('지원하려는 직무군'))
    for (const b of boxes) assert.doesNotMatch(blockText(b).join(' '), /\d+위|상위 5개/, `흥미 전부 ${v}점: 직무군 안내`)
  }
})

// 주간 제품 검토 2026-10-25: 여섯 요인이 모두 중간인 무료 결과는 능력·모집단 비교 표현을 쓰지 않음
test('무료 결과 — 여섯 요인 모두 중간(lowSignal)이면 요인 한 줄 해석에 "평균·균형 있게·유연하게·조율" 같은 표현이 없음', () => {
  const r = scoreHexaco(Object.fromEntries(QUESTIONS.map(q => [q.id, 3])))
  assert.ok(isLowSignal(r), '전부 3점은 lowSignal (전제 확인)')
  const ko = Object.values(personalizeResult(r, PERSONALIZE_KO).factorLines).join(' ')
  assert.doesNotMatch(ko, /평균|균형 있게|유연하게|조율/, '한국어')
  const en = Object.values(personalizeResult(r, PERSONALIZE_EN).factorLines).join(' ')
  assert.doesNotMatch(en, /average|balanced|flexib|adapt/i, '영어')
})

// ── 5. 물어본 문항은 리포트에 영향 ───────────────────────────────────────────
// "영향" = 막대 숫자가 아니라 문장이 달라지는 것 (감사의 "실질적 영향" 기준)
// 2026-10-24 기준 영향 0으로 확인된 문항 — 줄이는 것이 목표. 새 문항이 여기 없이 영향 0이면 실패
const KNOWN_UNUSED = new Set([
  'high/find:grade', 'high/do:grade', 'high/both:grade',
  'college/find:major', 'college/find:year', 'college/do:major', 'college/do:year', 'college/both:major', 'college/both:year',
  'jobseeker/find:major', 'jobseeker/find:prepPeriod', 'jobseeker/find:orgType', 'jobseeker/do:major', 'jobseeker/do:prepPeriod',
  'jobseeker/both:major', 'jobseeker/both:prepPeriod', 'jobseeker/both:orgType',
  'worker/find:years', 'worker/find:WF4', 'worker/do:currentJob', 'worker/do:years', 'worker/both:years', 'worker/both:WF4',
])
test('물어본 문항은 리포트 문장에 영향 — 알려진 미사용 문항 목록 밖에서 새로 생기면 실패', () => {
  const unused: string[] = []
  for (const stage of STAGES) for (const plan of PLANS) {
    const ks = keysFor(stage, plan)
    const r = seeded(STAGES.indexOf(stage) * 10 + PLANS.indexOf(plan) + 100)
    const effect: Record<string, boolean> = {}
    for (let b = 0; b < 40; b++) {
      const base = randomAnswers(stage, plan, r), free = freeRandom(r)
      const baseJson = textOnly(report(stage, plan, base, free).rep)
      for (const k of ks) {
        if (effect[k.key]) continue
        for (const v of k.values) {
          if (JSON.stringify(v) === JSON.stringify(base[k.key])) continue
          if (textOnly(report(stage, plan, { ...base, [k.key]: v }, free).rep) !== baseJson) { effect[k.key] = true; break }
        }
      }
    }
    for (const k of ks) if (!effect[k.key]) unused.push(`${stage}/${plan}:${k.key}`)
  }
  const fresh = unused.filter(x => !KNOWN_UNUSED.has(x))
  const nowUsed = [...KNOWN_UNUSED].filter(x => !unused.includes(x))
  if (nowUsed.length) console.log(`참고: 이제 리포트에 쓰이는 문항 (KNOWN_UNUSED에서 빼도 됨): ${nowUsed.join(', ')}`)
  assert.deepEqual(fresh, [], `묻지만 리포트에 영향이 없는 문항이 새로 생김: ${fresh.join(', ')}`)
})
