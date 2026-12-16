// 2026-12-16 결과 검토 수정분 회귀 검사 — DB·네트워크 없음. report-golden.ts가 import해서 npm run qa:report에서 함께 실행된다.
// 단독 실행: node --no-warnings --import ./scripts/qa/ts-transpile.mjs scripts/qa/result-fixes-1216.ts
//
// 근거: 요청서 12/16 Claude-Result-Fixes (개인 성격 분석툴 창)
// 1) 실천 팁을 고른 근거(getPracticalTipBasis)가 실제로 고른 팁과 같아야 화면 안내가 거짓이 되지 않음
// 2) 성장 안내가 "가장 치우친 요인" 고정 문구를 쓰지 않음 (조합 팁일 때 틀린 설명이 됨)
// 3) 동률이면 1위 이름으로 "여러 원형이 똑같이 가까워요", 근접이면 2위 이름으로 "거의 같은 거리"
// 4) 공유·카드·비교는 실제로 보내거나 저장했을 때만 완료 이벤트, 누를 때는 *_attempt, 미리보기·결과 링크 복원은 집계 안 함
// 5) 견본 탭은 고른 상품(plan)을 바꾸지 않음
// 6) 공유 카드 이미지는 핵심 특성(traits) 전부를 #키워드로
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { QUESTIONS, scoreHexaco, HIGH_THRESHOLD, LOW_THRESHOLD, type HexacoFactor } from '../../lib/scoring-hexaco'
import { getPracticalTip, getPracticalTipBasis, isLowSignal, type PersonalizeText } from '../../lib/personalize-result'
import { PERSONALIZE_KO } from '../../lib/personalize-text-ko'
import { PERSONALIZE_EN } from '../../lib/en/personalize-text'
import { isDone } from '../../components/hexaco/result-share'

const FACTORS: HexacoFactor[] = ['H', 'E', 'X', 'A', 'C', 'O']
const ROOT = new URL('../../', import.meta.url)
const src = (p: string) => readFileSync(new URL(p, ROOT), 'utf8')
const level = (x: number) => (x >= HIGH_THRESHOLD ? 'high' : x <= LOW_THRESHOLD ? 'low' : 'mid')
function seeded(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}
// 요인별 목표값으로 48문항 응답 만들기 (역문항 반영)
const byFactor = (t: Record<HexacoFactor, number>) => Object.fromEntries(QUESTIONS.map(q => [q.id, q.reverse ? 6 - t[q.factor] : t[q.factor]])) as Record<string, number>
// H만 정문항 6개 합으로 경계값 맞추기 (scoring-oracle.ts와 같은 방식, 나머지 3)
const withHSum = (sum: number) => {
  const a = byFactor({ H: 3, E: 3, X: 3, A: 3, C: 3, O: 3 }); const ids = ['H1', 'H2', 'H3', 'H4', 'H6', 'H8']
  let s = 24, i = 0
  while (s < sum) { a[ids[i++ % 6]]++; s++ }
  while (s > sum) { a[ids[i++ % 6]]--; s-- }
  return a
}
const LANGS: [string, PersonalizeText][] = [['ko', PERSONALIZE_KO], ['en', PERSONALIZE_EN]]

// ── 1. 실천 팁 근거 ──────────────────────────────────────────────────────────
function checkBasis(a: Record<string, number>, label: string) {
  const r = scoreHexaco(a)
  const b = getPracticalTipBasis(r)
  for (const [lang, t] of LANGS) {
    const tip = getPracticalTip(r, t)
    if (b.kind === 'low') {
      assert.ok(isLowSignal(r), `${label}: low인데 lowSignal 아님`)
      assert.equal(tip, t.lowSignalTip, `${label} ${lang}: low 근거인데 다른 팁`)
    } else if (b.kind === 'combo') {
      assert.equal(b.factors.length, 2, `${label}: 조합 근거는 요인 2개`)
      for (const { f, dir } of b.factors) assert.equal(level(r.scores.raw[f]), dir, `${label}: 조합 근거 ${f} ${dir}인데 실제 ${r.scores.raw[f]}`)
      const key = `${b.factors[0].f}_${b.factors[0].dir}+${b.factors[1].f}_${b.factors[1].dir}` as keyof typeof t.comboTips
      assert.equal(tip, t.comboTips[key], `${label} ${lang}: 조합 ${key} 팁과 다름`)
    } else {
      assert.equal(b.factors.length, 1, `${label}: 단일 근거는 요인 1개`)
      const { f, dir } = b.factors[0]
      const maxDev = Math.max(...FACTORS.map(x => Math.abs(r.scores.raw[x] - 3)))
      assert.equal(Math.abs(r.scores.raw[f] - 3), maxDev, `${label}: ${f}가 가장 치우친 요인이 아님`)
      assert.notEqual(level(r.scores.raw[f]), 'mid', `${label}: 단일 근거 요인이 중간`)
      assert.equal(dir, r.scores.raw[f] >= 3 ? 'high' : 'low', `${label}: 방향`)
      assert.equal(tip, t.growthTips[f][dir], `${label} ${lang}: ${f} ${dir} 팁과 다름`)
    }
  }
  return b
}
test('실천 팁 근거(getPracticalTipBasis) = 실제로 고른 팁: 무작위 3,000건 + 경계·대표 사례 (한·영)', () => {
  const r = seeded(20261216)
  for (let i = 0; i < 3000; i++) checkBasis(Object.fromEntries(QUESTIONS.map(q => [q.id, 1 + Math.floor(r() * 5)])), `무작위 ${i}`)
  // 대표 사례 (개발 창 가상 응답 매트릭스와 같은 값)
  const sage = checkBasis(byFactor({ H: 5, E: 3, X: 2, A: 3, C: 3, O: 4 }), '현자 H5 E3 X2 A3 C3 O4')
  assert.deepEqual(sage, { kind: 'combo', factors: [{ f: 'X', dir: 'low' }, { f: 'O', dir: 'high' }] }, '현자 사례는 X 낮음 + O 높음 조합')
  assert.equal(checkBasis(byFactor({ H: 3, E: 3, X: 3, A: 3, C: 3, O: 3 }), '전부 3').kind, 'low')
  // 경계: H 2.5(낮음)·3.5(높음)는 단일 근거, 2.625(중간)면 전부 중간 → low
  assert.deepEqual(checkBasis(withHSum(20), 'H 2.5'), { kind: 'single', factors: [{ f: 'H', dir: 'low' }] })
  assert.deepEqual(checkBasis(withHSum(28), 'H 3.5'), { kind: 'single', factors: [{ f: 'H', dir: 'high' }] })
  assert.equal(checkBasis(withHSum(21), 'H 2.625').kind, 'low')
})

// ── 2. 성장 안내 문구 ────────────────────────────────────────────────────────
test('성장 안내: "가장 치우친 요인" 고정 문구 없음, 근거 요인 이름은 getPracticalTipBasis와 6요인 양 끝 이름에서 (정적)', () => {
  const view = src('components/hexaco/CharacterProfile.tsx')
  assert.doesNotMatch(view, /가장 치우친 요인을 바탕으로|factor that leaned furthest/, '조합 팁일 때 틀리는 고정 문구')
  assert.match(view, /getPracticalTipBasis|tipBasis/, '근거 함수 사용')
  assert.match(view, /t\.growthNoteFor\(tipBasis\.factors\.map\(\(\{ f, dir \}\) => t\.basisPart\(factorLabel\[f\], FACTOR_GUIDE\[lang\]\[f\]\.poles\[dir === 'high' \? 1 : 0\]\)\)\)/, '근거 요인·방향 → 양 끝 이름')
})

// ── 3. 동률·근접 안내 ────────────────────────────────────────────────────────
test('결과 첫 화면 안내: 동률이면 1위 이름으로 tieWith, 근접이면 2위 이름으로 closeTo, 미리보기는 없음 (정적)', () => {
  const hero = src('components/hexaco/ResultHero.tsx')
  assert.match(hero, /closeNote=\{previewId \|\| !isCloseCall\(result\) \? undefined : isExactTie\(result\) \? t\.tieWith\(name\) : t\.closeTo\(archetypes\[result\.secondary\.id\]\?\.name \?\? result\.secondary\.name\)\}/)
  assert.match(hero, /const name = detail\?\.name \?\? primary\.name/, 'tieWith에 넘기는 name은 1위')
  assert.match(hero, /tieWith: \(name: string\) => `여러 원형이 똑같이 가까워요\. \$\{name\}\$\{hasBatchim\(name\) \? '은' : '는'\} 그중 하나예요\.`/, '받침에 맞는 조사 (장인은·수문장은)')
})

// ── 4. 공유 이벤트 ───────────────────────────────────────────────────────────
test('공유 완료 판정 isDone: 보냄·복사·저장만 완료, 취소·실패·주소 표시·링크 없음은 완료 아님', () => {
  for (const r of ['shared', 'copied', 'saved']) assert.equal(isDone(r), true, r)
  for (const r of ['cancelled', 'failed', 'prompted', 'nolink']) assert.equal(isDone(r), false, r)
})
test('공유·카드·비교 이벤트: 누를 때 *_attempt, 완료 이벤트는 isDone일 때만, 미리보기·결과 링크 복원은 집계 안 함 (정적, 결과 첫 화면·상세 결과)', () => {
  for (const f of ['components/hexaco/ResultHero.tsx', 'components/hexaco/ReportBody.tsx']) {
    const s = src(f)
    assert.match(s, /const counted = !previewId && !restoreCode/, `${f}: 집계 조건`)
    for (const [attempt, done] of [['hexaco_share_attempt', 'hexaco_share'], ['hexaco_card_attempt', 'hexaco_card_save'], ['hexaco_compare_attempt', 'hexaco_compare_create']]) {
      assert.match(s, new RegExp(`if \\(counted\\) trackHexaco\\('${attempt}'`), `${f}: ${attempt}`)
      const lines = s.split('\n').filter(l => l.includes(`trackHexaco('${done}'`))
      assert.ok(lines.length >= 1, `${f}: ${done} 이벤트 없음`)
      for (const l of lines) assert.match(l, /if \(counted && isDone\(r\)\) trackHexaco/, `${f}: ${done}가 완료 판정 없이 기록됨 — ${l.trim()}`)
    }
  }
})

// ── 5. 견본 탭 ───────────────────────────────────────────────────────────────
test('진로 견본 탭은 고른 상품(plan)을 바꾸지 않음 (정적)', () => {
  const view = src('components/career/CareerPreview.tsx')
  // 견본(탐색·향상) 탭만 — 같은 화면의 시기 탭(대학생·취준생·직장인)도 role="tab"
  const tabs = view.split('\n').filter(l => l.includes('role="tab"') && l.includes('aria-selected={samplePlan'))
  assert.ok(tabs.length >= 1, '견본 탭 버튼 없음')
  for (const l of tabs) {
    assert.match(l, /onClick=\{\(\) => setSampleTab\(/, '견본 탭은 setSampleTab')
    assert.doesNotMatch(l, /setPlan|setChosenPlan/, `견본 탭이 상품을 바꿈 — ${l.trim().slice(0, 120)}`)
  }
})

// ── 6. 공유 카드 이미지 ──────────────────────────────────────────────────────
test('공유 카드 생성 스크립트는 핵심 특성 전부를 #키워드로 (앞 3개로 자르지 않음, 정적)', () => {
  const py = src('scripts/generate_share_images.py')
  assert.match(py, /\[f'#\{k\}' for k in d0\['traits'\]\]/)
  assert.doesNotMatch(py, /d0\['traits'\]\[:/, 'traits를 잘라 씀')
})
