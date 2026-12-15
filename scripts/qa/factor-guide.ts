// HEXACO 6요인 안내·결과 캐릭터 프로필 회귀 검사 — DB·네트워크 없음. report-golden.ts가 import해서 npm run qa:report에서 함께 실행된다.
// 단독 실행: node --no-warnings --import ./scripts/qa/ts-transpile.mjs scripts/qa/factor-guide.ts
//
// 근거: 2026-12-15 문구 검토 (QA 창 → 개인 성격 분석툴 창, 제안 11개 반영)
// - 어느 쪽 끝도 더 낫거나 부족하게 읽히지 않게, 능력·단정 표현 금지
// - 하위 요인은 요인마다 4개 × 2문항(48문항) — 점수는 따로 내지 않음
// - "중간 범위" 안내는 실제 판정 기준(HIGH_THRESHOLD 이상 높음, LOW_THRESHOLD 이하 낮음)과 같아야 함
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { QUESTIONS, HIGH_THRESHOLD, LOW_THRESHOLD, type HexacoFactor } from '../../lib/scoring-hexaco'
import { FACTOR_GUIDE } from '../../lib/factor-guide'

const FACTORS: HexacoFactor[] = ['H', 'E', 'X', 'A', 'C', 'O']
const ROOT = new URL('../../', import.meta.url)
const src = (p: string) => readFileSync(new URL(p, ROOT), 'utf8')
const strs = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strs) : v && typeof v === 'object' ? Object.values(v).flatMap(strs) : [])
// 기존 QA 금지어 (free-result·archetype-trust와 같은 목록)
const BANNED_KO = /습니다|됩니다|힘이 있|철저|반드시|당신|능숙|탁월|유능|거인|소유자|꿰뚫|실행력|설득력|통찰|신뢰성|장악력/
const BANNED_EN = /exceptional|expert|master|giant|skilled/i
const SCREENS = ['components/hexaco/FactorGuidePage.tsx', 'components/hexaco/CharacterProfile.tsx']

test('6요인 안내 구조: 한·영 모두 6요인 × 하위 요인 4개(= 48문항 ÷ 2), 양 끝 이름·설명 2개씩, 빈 문구 없음', () => {
  for (const lang of ['ko', 'en'] as const) {
    const g = FACTOR_GUIDE[lang]
    assert.deepEqual(Object.keys(g).sort(), [...FACTORS].sort(), `${lang} 요인`)
    let facets = 0
    for (const f of FACTORS) {
      assert.equal(g[f].poles.length, 2, `${lang} ${f} poles`)
      assert.equal(g[f].ends.length, 2, `${lang} ${f} ends`)
      assert.equal(g[f].facets.length, 4, `${lang} ${f} 하위 요인`)
      for (const [name, desc] of g[f].facets) assert.ok(name.trim() && desc.trim(), `${lang} ${f} 하위 요인 빈 칸`)
      for (const s of strs(g[f])) assert.ok(s.trim().length > 0, `${lang} ${f} 빈 문구`)
      facets += g[f].facets.length
    }
    assert.equal(facets * 2, QUESTIONS.length, `${lang}: 하위 요인 ${facets}개 × 2문항 ≠ ${QUESTIONS.length}문항`)
  }
})

test('6요인 안내·두 화면 문구에 기존 금지어 없음 (한국어 단정·당신·능력 장담 / 영어 능력 장담)', () => {
  assert.ok(!strs(FACTOR_GUIDE.ko).some(s => BANNED_KO.test(s)), `factor-guide KO: ${strs(FACTOR_GUIDE.ko).filter(s => BANNED_KO.test(s)).join(' | ')}`)
  assert.ok(!strs(FACTOR_GUIDE.en).some(s => BANNED_EN.test(s)), `factor-guide EN: ${strs(FACTOR_GUIDE.en).filter(s => BANNED_EN.test(s)).join(' | ')}`)
  for (const f of SCREENS) {
    const text = src(f)
    assert.doesNotMatch(text, BANNED_KO, f)
    assert.doesNotMatch(text, BANNED_EN, f)
  }
})

test('양 끝 이름이 한쪽을 장점어로 만들지 않음: 성실성 낮은 쪽에 "유연"(원만성 하위 요인 이름과 겹침), 정서성 높은 쪽에 "섬세" 없음', () => {
  assert.doesNotMatch(FACTOR_GUIDE.ko.C.poles[0], /유연/, 'C 낮은 쪽')
  assert.doesNotMatch(FACTOR_GUIDE.en.C.poles[0], /flexib/i, 'C low (en)')
  assert.doesNotMatch(FACTOR_GUIDE.ko.E.poles[1], /섬세/, 'E 높은 쪽 — 문항은 공감을 재지 않음')
  assert.doesNotMatch(FACTOR_GUIDE.en.E.poles[1], /sensitiv|empath/i, 'E high (en)')
  // 높은 쪽만 "화를 내지 않음"처럼 장점을 말하고 낮은 쪽은 장점만 남는 비대칭 — A 낮은 쪽은 문항 내용(잘 안 넘김·짜증)을 말해야 함
  assert.match(FACTOR_GUIDE.ko.A.ends[0], /쉽게 넘기지 않|짜증/, 'A 낮은 쪽 설명이 문항 내용과 맞아야 함')
  assert.doesNotMatch(FACTOR_GUIDE.ko.H.ends[0], /거리낌/, 'H 낮은 쪽에 도덕 판단 표현')
})

test('"중간 범위" 안내가 실제 판정 기준과 같음 (한·영 안내 페이지)', () => {
  const page = src('components/hexaco/FactorGuidePage.tsx')
  assert.ok(page.includes(`${LOW_THRESHOLD}보다 크고 ${HIGH_THRESHOLD}보다 작으면 중간 범위`), '한국어: 중간 범위 경계')
  assert.ok(page.includes(`${HIGH_THRESHOLD} 이상은 높은 쪽, ${LOW_THRESHOLD} 이하는 낮은 쪽`), '한국어: 경계값이 어느 쪽인지')
  assert.ok(page.includes(`Above ${LOW_THRESHOLD} and below ${HIGH_THRESHOLD} counts as the middle range`), '영어: 중간 범위 경계')
  assert.ok(page.includes(`${HIGH_THRESHOLD} or more leans high, ${LOW_THRESHOLD} or less leans low`), '영어: 경계값')
  assert.doesNotMatch(page, /대략 2\.5~3\.5|roughly 2\.5[–-]3\.5/i, '경계를 흐리는 옛 문구')
})

test('결과 프로필 막대: 높음·낮음·중간 띠가 판정 기준(HIGH/LOW_THRESHOLD)을 그대로 씀 (정적 확인)', () => {
  const view = src('components/hexaco/CharacterProfile.tsx')
  assert.match(view, /raw >= HIGH_THRESHOLD \? 'high' : raw <= LOW_THRESHOLD \? 'low' : 'mid'/, '수준 판정')
  assert.match(view, /pos\(LOW_THRESHOLD\)/, '중간 띠 왼쪽 끝')
  assert.match(view, /pos\(HIGH_THRESHOLD\)/, '중간 띠 오른쪽 끝')
  assert.match(view, /FACTOR_GUIDE|poles/, '막대 양 끝 이름은 factor-guide에서')
})
