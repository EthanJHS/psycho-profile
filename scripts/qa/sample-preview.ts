// 진로 견본·상품 카드·글자 대비 회귀 검사 — DB·네트워크 없음. report-golden.ts가 import해서 npm run qa:report에서 함께 실행된다.
// 단독 실행: node --no-warnings --import ./scripts/qa/ts-transpile.mjs scripts/qa/sample-preview.ts
//
// 근거: 2026-11-24 견본·상품 화면 정리 (개인 성격 분석툴 창)
// - 견본은 가상 인물의 실제 리포트에서 블록을 "잘라" 보여 준다 — 견본에만 있는 내용을 덧붙이지 않는다
// - 상품 카드의 가격·질문 수·"향상에는 직무 추천이 없음"이 실제와 맞아야 한다
// - 공용 글자색 토큰(lib/theme.ts)은 바탕 대비 WCAG AA(4.5:1) 이상, 화면에 그보다 흐린 글자색을 직접 쓰지 않는다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCareerPreviewData } from '../../lib/career/sample-excerpt'
import { PERSONAS, samplePersonaScores } from '../../lib/career/samples'
import { buildCareerReport, type Block } from '../../lib/career/report-content'
import { itemCount } from '../../lib/paid-v2/items'
import { ITEM_BANK_VERSION } from '../../lib/career/flow'
import { PRICES, SELLABLE_STAGES } from '../../lib/career/pricing'
import * as THEME from '../../lib/theme'

const ROOT = new URL('../../', import.meta.url)
const src = (p: string) => readFileSync(new URL(p, ROOT), 'utf8')
const STAGES = ['college', 'jobseeker', 'worker'] as const
const data = getCareerPreviewData()
const strs = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strs) : v && typeof v === 'object' ? Object.values(v).flatMap(strs) : [])

// ── 견본 ─────────────────────────────────────────────────────────────────────
test('견본 6개(대학생·취준생·직장인 × 탐색·향상): 블록 2개 이상, 직접 채우는 양식 1개 이상, 탐색은 직무 후보 1개(또는 보류 안내)', () => {
  assert.deepEqual(Object.keys(data.excerpts).sort(), STAGES.flatMap(s => [`${s}-do`, `${s}-find`]).sort())
  for (const [key, e] of Object.entries(data.excerpts)) {
    assert.ok(e.items.length >= 2, `${key}: 블록 ${e.items.length}개`)
    assert.ok(e.items.some(i => i.block.type === 'form'), `${key}: 양식 없음`)
    if (e.plan === 'find') {
      const picks = e.items.filter(i => i.block.type === 'picks')
      const hold = e.items.some(i => i.chapter.includes('보류'))
      assert.ok(hold || (picks.length === 1 && picks[0].block.type === 'picks' && picks[0].block.items.length === 1), `${key}: 직무 후보 블록 ${picks.length}개`)
    }
  }
})

test('견본은 실제 리포트의 일부: 모든 블록이 같은 가상 인물 리포트에 그대로 있음 (직무 후보는 앞부분만 자름)', () => {
  for (const [key, e] of Object.entries(data.excerpts)) {
    const persona = PERSONAS.find(p => p.stage === e.stage && p.plan === e.plan)
    assert.ok(persona, `${key}: 가상 인물 없음`)
    const s = samplePersonaScores(persona!)!
    const report = buildCareerReport(s, s.archetype.name)
    for (const it of e.items) {
      const chapter = report.chapters.find(c => c.title === it.chapter)
      assert.ok(chapter, `${key}: 리포트에 없는 장 "${it.chapter}"`)
      const same = (chapter!.blocks as Block[]).some(b => JSON.stringify(b) === JSON.stringify(it.block))
      if (it.trimmed && it.block.type === 'form') {
        // 미리 채운 비교표(2026-12-07): 견본은 1위 후보만 공개하므로 원래 양식을 rows 1·prefill 첫 줄로 줄인 것만 허용
        const b = it.block
        const orig = (chapter!.blocks as Block[]).find(x => x.type === 'form' && x.title === b.title)
        assert.ok(orig && orig.type === 'form' && orig.prefill?.length, `${key}: 자른 양식의 원래 양식(미리 채운 줄 있음)이 없음`)
        assert.deepEqual(b, { ...orig, rows: 1, prefill: orig!.type === 'form' ? orig!.prefill!.slice(0, 1) : [] }, `${key}: 자른 양식이 원래 양식을 1줄로 줄인 것과 다름`)
      } else if (it.trimmed) {
        assert.equal(it.block.type, 'picks', `${key}: 자른 블록은 직무 후보·미리 채운 양식만`)
        const orig = (chapter!.blocks as Block[]).find(b => b.type === 'picks')
        assert.ok(orig && orig.type === 'picks' && it.block.type === 'picks', `${key}: 원래 직무 후보 블록 없음`)
        assert.deepEqual(it.block.items, (orig as Extract<Block, { type: 'picks' }>).items.slice(0, it.block.items.length), `${key}: 자른 후보가 원래 앞부분과 다름`)
      } else assert.ok(same, `${key}: "${it.chapter}"의 ${it.block.type} 블록이 실제 리포트와 다름 (견본에만 있는 내용)`)
    }
  }
})

test('견본 양식의 미리 채운 후보는 1줄 이하이고, 그 이름은 견본에 보인 1위 후보와 같음 (2위 후보 노출 금지)', () => {
  for (const [key, e] of Object.entries(data.excerpts)) {
    const shown = e.items.flatMap(i => (i.block.type === 'picks' ? i.block.items.map(p => p.name) : []))
    for (const i of e.items) if (i.block.type === 'form' && i.block.prefill) {
      assert.ok(i.block.prefill.length <= 1, `${key}: 미리 채운 줄 ${i.block.prefill.length}개`)
      for (const row of i.block.prefill) for (const cell of row) if (cell && !shown.includes(cell)) {
        // 이름 칸이 아닌 칸(하는 일)은 후보 카드의 desc와 같아야 함
        const descs = e.items.flatMap(x => (x.block.type === 'picks' ? x.block.items.map(p => p.desc) : []))
        assert.ok(descs.includes(cell), `${key}: 견본에 보이지 않은 후보 정보 "${cell}"`)
      }
    }
  }
})

test('견본 글에 "당신" 없음 (가상 인물 리포트를 방문자 개인 결과처럼 쓰지 않음)', () => {
  for (const [key, e] of Object.entries(data.excerpts)) assert.ok(!strs(e).some(x => x.includes('당신')), key)
  assert.ok(!src('components/career/CareerPreview.tsx').includes('당신'), 'CareerPreview.tsx')
})

// ── 상품 카드 ────────────────────────────────────────────────────────────────
// 추가 질문 수 — 문항 은행 버전과 함께 고정. 문항이 바뀌면 ITEM_BANK_VERSION을 올리고 이 표를 갱신한다
const ITEM_COUNTS: Record<string, Record<string, number>> = {
  'career-v2': {
    'college-find': 56, 'college-do': 46, 'college-both': 72,
    'jobseeker-find': 56, 'jobseeker-do': 49, 'jobseeker-both': 75,
    'worker-find': 64, 'worker-do': 52, 'worker-both': 86,
  },
}
test('상품 카드 질문 수 = itemCount = 문항 은행 버전별 고정값', () => {
  const expected = ITEM_COUNTS[ITEM_BANK_VERSION]
  assert.ok(expected, `ITEM_BANK_VERSION ${ITEM_BANK_VERSION}의 질문 수 표가 없음 — 문항을 바꿨으면 이 표를 갱신`)
  for (const s of STAGES) for (const p of ['find', 'do', 'both'] as const) {
    assert.equal(data.counts[`${s}-${p}`], itemCount(s, p), `${s}-${p} 화면값`)
    assert.equal(data.counts[`${s}-${p}`], expected[`${s}-${p}`], `${s}-${p}: 문항 수가 바뀌었는데 ITEM_BANK_VERSION이 그대로`)
  }
})

test('상품 카드 가격은 PRICES에서만 읽음 (화면에 가격 숫자를 직접 쓰지 않음)', () => {
  const view = src('components/career/CareerPreview.tsx')
  assert.match(view, /formatWon\(PRICES\[/)
  assert.doesNotMatch(view, /9,?900|14,?900/, '가격 숫자 하드코딩')
})

test('"향상에는 직무 추천이 들어 있지 않아요" 안내가 사실: 향상 단독 리포트에는 직무 후보 블록이 없음', () => {
  assert.match(src('components/career/CareerPreview.tsx'), /p === 'do' \? ' · 직무 추천은 들어 있지 않아요'/)
  for (const persona of PERSONAS.filter(p => p.plan === 'do')) {
    const s = samplePersonaScores(persona)!
    const types = buildCareerReport(s, s.archetype.name).chapters.flatMap(c => (c.blocks as Block[]).map(b => b.type))
    assert.ok(!types.includes('picks'), `${persona.id}: 향상 리포트에 직무 후보`)
  }
})

test('/career 미리 선택: 판매 대상 시기(고등학생 제외)와 정해진 상품만 받음', () => {
  assert.ok(!(SELLABLE_STAGES as string[]).includes('high'), '고등학생은 판매 대상 아님')
  const page = src('app/career/page.tsx')
  assert.match(page, /\(SELLABLE_STAGES as string\[\]\)\.includes\(sp\.stage\)/, 'stage는 SELLABLE_STAGES로 거름')
  assert.match(page, /\(PLANS as string\[\]\)\.includes\(sp\.plan\)/, 'plan은 PLANS로 거름')
  assert.match(page, /const PLANS: Plan\[\] = \['find', 'do', 'both'\]/)
  assert.equal(PRICES.find, PRICES.do, '탐색·향상 같은 가격 (상품 카드 문구 전제)')
})

// ── 글자 대비 ────────────────────────────────────────────────────────────────
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const parse = (c: string): { rgb: number[]; a: number } => {
  const m = c.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/)
  return m ? { rgb: [+m[1], +m[2], +m[3]], a: +m[4] } : { rgb: hex(c), a: 1 }
}
const lum = (rgb: number[]) => {
  const [r, g, b] = rgb.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrastOnInk = (color: string) => {
  const bg = hex(THEME.INK), { rgb, a } = parse(color)
  const blended = rgb.map((v, i) => v * a + bg[i] * (1 - a))
  const [l1, l2] = [lum(blended), lum(bg)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}
test('공용 글자색 토큰: 바탕(INK) 대비 4.5:1 이상, FAINT 투명도 0.6 이상', () => {
  for (const k of ['TEXT', 'MUTED', 'FAINT', 'GOLD', 'GOLD_BRIGHT'] as const) {
    const c = contrastOnInk(THEME[k])
    assert.ok(c >= 4.5, `${k} ${THEME[k]} 대비 ${c.toFixed(2)}:1`)
  }
  assert.ok(parse(THEME.FAINT).a >= 0.6, `FAINT 투명도 ${parse(THEME.FAINT).a}`)
})

test('화면 파일에 FAINT보다 흐린 아이보리 글자색(투명도 0.6 미만)을 직접 쓰지 않음', () => {
  const files: string[] = []
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx$/.test(f)) files.push(p) } }
  for (const d of ['app', 'components']) walk(fileURLToPath(new URL(d, ROOT)))
  const bad: string[] = []
  for (const f of files) readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/(?<![a-zA-Z])color:\s*['"`]rgba\(239,\s*230,\s*210,\s*([\d.]+)\)/g)) if (+m[1] < 0.6) bad.push(`${f.replace(fileURLToPath(ROOT), '')}:${i + 1} (${m[1]})`)
  })
  assert.deepEqual(bad, [], 'FAINT(0.6)보다 흐린 글자색 — lib/theme.ts 토큰을 쓰세요')
})
