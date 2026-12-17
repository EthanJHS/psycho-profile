// 리포트 검사 변이 테스트 — 리포트 코드를 일부러 망가뜨린 임시 사본에서 report-golden.ts가 실패를 잡는지 확인한다.
// 원본 파일은 건드리지 않는다: 필요한 폴더만 OS 임시 폴더에 복사(node_modules는 연결만)해 거기서 변이·실행하고 지운다.
// "잡음"은 변이 사본이 정상적으로 로드되고 테스트 수가 원본과 같으며, 기대한 테스트가 실제로 실패한 경우만 센다.
// 실행: node scripts/qa/report-mutation.mjs
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const ROOT = process.cwd()
const COPY = ['lib', 'app/api/career', 'app/career', 'components/career', 'components/hexaco', 'supabase/migrations', 'scripts/qa', 'scripts/generate_share_images.py']
const RC = 'lib/career/report-content.ts'

// 찾을 문자열에는 줄바꿈을 넣지 않는다 (파일이 CRLF·LF 어느 쪽이어도 맞도록)
// { name, file, edits: [[찾을 문자열, 바꿀 문자열]], expect: 실패해야 하는 테스트 이름 일부 }
const MUTANTS = [
  { name: '취준생 서류 장 빠짐 (1.5단계 회귀 재현)', file: RC, edits: [["chapters.push(...(focus === 'interview' ? [ivChapter, docChapter] : [docChapter, ivChapter]))", 'chapters.push(ivChapter)']], expect: 'L-1' },
  { name: '문구만 바꾸고 REPORT_VERSION 그대로', file: RC, edits: [['혼자 버티기 어렵다면 전문가와 이야기해 보는 것도 좋은 방법이에요', '혼자 버티기 어렵다면 전문가와 상의해 보세요']], expect: 'REPORT_VERSION' },
  // 버전 값은 바뀌므로 파일에서 현재 값을 읽어 뒤에 '-x'를 붙인다 (하드코딩하면 버전을 올릴 때마다 "건너뜀")
  { name: '문구 변경 없이 REPORT_VERSION만 올림', file: RC, edits: src => { const m = src.match(/REPORT_VERSION = '([^']+)'/); return m ? [[m[0], `REPORT_VERSION = '${m[1]}-x'`]] : [["REPORT_VERSION = '", "REPORT_VERSION = '"]] }, expect: 'REPORT_VERSION' },
  { name: '직장인 "본인은 안 맞다고 느낌" 진단 제거 (L-3 회귀)', file: RC, edits: [["if (hi(d.misfit)) return 'feltMisfit'", '']], expect: 'L-3' },
  { name: '강점 인식(WS12) 응답을 리포트에서 안 씀', file: RC, edits: [['if (lo(st.strengthClarity))', 'if (false && lo(st.strengthClarity))']], expect: '물어본 문항' },
  { name: '화면이 form 블록을 못 그림', file: 'components/career/ReportView.tsx', edits: [["case 'form':", "case 'form-old':"]], expect: '화면이 그릴 수 있는 블록' },
  { name: '무료 문구에 단정 표현 추가', file: 'lib/personalize-text-ko.ts', edits: [["mid: '두려움, 걱정, 기대고 싶은 마음", "mid: '반드시 두려움, 걱정, 기대고 싶은 마음"]], expect: '단정·보장 표현' },
  { name: '구분 특징에 중간 요인도 포함 (감사 A-2 회귀)', file: 'lib/personalize-result.ts', edits: [[".filter(x => x.lv !== 'mid')", '']], expect: '나를 구분하는 특징' },
  { name: '무료 응답 검증 범위 0~5로 느슨해짐', file: 'lib/analytics.ts', edits: [['v >= 1 && v <= 5', 'v >= 0 && v <= 5']], expect: 'isValidHexacoAnswers' },
  { name: '저장 전 응답 검증 건너뜀 (감사 A-3 회귀)', file: 'lib/analytics.ts', edits: [['if (!isValidHexacoAnswers(answers)) {', 'if (false) {']], expect: '저장 순서' },
  { name: '원형 소개를 "당신은"으로 (개인 사실처럼)', file: 'lib/archetypes-hexaco.ts', edits: [["shortDesc: '이 원형은 약속을 지키고", "shortDesc: '당신은 약속을 지키고"]], expect: '"당신" 0건' },
  { name: '영어 원형 소개에 you', file: 'lib/en/archetypes-hexaco.ts', edits: [["shortDesc: 'This archetype pictures someone who lives by keeping their word", "shortDesc: 'You live by keeping your word"]], expect: '"당신" 0건' },
  { name: '원형 빛의 면에 능력 장담', file: 'lib/archetypes-hexaco.ts', edits: [["light: '원칙과 책임감으로 주변을 지탱하려는", "light: '탁월한 원칙과 책임감으로 주변을 지탱하려는"]], expect: '능력·탁월함' },
  { name: '같은 답 몰림 기준 0.85 → 0.8', file: 'lib/personalize-result.ts', edits: [['SKEW_SHARE = 0.85', 'SKEW_SHARE = 0.8']], expect: '같은 답 몰림' },
  { name: '동률 판정을 근접 수준(0.05)으로 느슨하게', file: 'lib/personalize-result.ts', edits: [['result.primaryDistance < 1e-9', 'result.primaryDistance < 0.05']], expect: '동률' },
  { name: '여섯 요인 모두 중간이어도 몰림 안내 표시', file: 'components/hexaco/ReportBody.tsx', edits: [['personalized.answerSkew && !personalized.lowSignal', 'personalized.answerSkew']], expect: '몰림 안내' },
  { name: '견본 직무 후보를 1개 대신 3개', file: 'lib/career/sample-excerpt.ts', edits: [['picks.block.items.slice(0, 1)', 'picks.block.items.slice(0, 3)']], expect: '견본 6개' },
  { name: '견본에만 있는 문구 덧붙임', file: 'lib/career/sample-excerpt.ts', edits: [['if (next) items.push(next)', "if (next) items.push({ ...next, block: { ...next.block, title: '견본 전용 안내' } as Block })"]], expect: '실제 리포트의 일부' },
  { name: '상품 카드 가격 하드코딩', file: 'components/career/CareerPreview.tsx', edits: [['formatWon(PRICES[p])', "'9,900원'"]], expect: 'PRICES에서만' },
  { name: '/career가 고등학생 등 아무 시기나 받음', file: 'app/career/page.tsx', edits: [['(SELLABLE_STAGES as string[]).includes(sp.stage)', 'sp.stage.length > 0']], expect: '/career 미리 선택' },
  { name: '공용 FAINT 0.6 → 0.45', file: 'lib/theme.ts', edits: [["FAINT = 'rgba(239,230,210,0.6)'", "FAINT = 'rgba(239,230,210,0.45)'"]], expect: '공용 글자색 토큰' },
  { name: '원형 특성에 능력 장담 (실행력)', file: 'lib/archetypes-hexaco.ts', edits: [["traits: ['책임감',", "traits: ['높은 실행력',"]], expect: '핵심 특성' },
  { name: '취준생 면접 초점이 켜지지 않음', file: RC, edits: [["if (s.stage === 'jobseeker' && jobseekerBottlenecks(dd)[0]?.key === 'interviewNerves') f = 'interview'", '']], expect: '향상 단품 초점' },
  { name: '직장인 역할 욕구가 낮아도 비교 초점', file: RC, edits: [["if (track === '아직 모르겠다' && !lo(s.modules.do?.dims.roleAppetite)) return 'roleCompare'", "if (track === '아직 모르겠다') return 'roleCompare'"]], expect: '향상 단품 초점' },
  { name: '면접 초점이어도 서류 장이 먼저', file: RC, edits: [["focus === 'interview' ? [ivChapter, docChapter] : [docChapter, ivChapter]", '[docChapter, ivChapter]']], expect: '면접 초점이면' },
  { name: '흥미 고르게 높음 도입부 빠짐 (12/4 회귀)', file: RC, edits: [["if (stage !== 'high' && unsplitInterest(s)) blocks.push(unsplitBlock(s, picks))", '']], expect: '흥미 전부 5 + 가치 차이' },
  { name: '비교표에 2위부터 채움', file: RC, edits: [['shownPicks.slice(0, Math.max(form.rows ?? 1, 1))', 'shownPicks.slice(1, 1 + Math.max(form.rows ?? 1, 1))']], expect: '미리 채운 비교표' },
  { name: '견본 비교표에 2위 후보까지 노출', file: 'lib/career/sample-excerpt.ts', edits: [['prefill: b.prefill.slice(0, 1)', 'prefill: b.prefill']], expect: '견본' },
  { name: '성실성 낮은 쪽 이름을 "유연함"으로 (12/15 검토 회귀)', file: 'lib/factor-guide.ts', edits: [["poles: ['즉흥적', '계획성']", "poles: ['유연함', '계획성']"]], expect: '양 끝 이름' },
  { name: '6요인 안내에서 하위 요인 하나 빠짐', file: 'lib/factor-guide.ts', edits: [["['활기', '사람들 속에서 기운이 나고 분위기를 띄우는 정도'],", '']], expect: '6요인 안내 구조' },
  { name: '6요인 안내에 단정 표현', file: 'lib/factor-guide.ts', edits: [["asks: '사람들 앞에 나서기, 어울리기, 분위기 띄우기'", "asks: '반드시 사람들 앞에 나서기, 어울리기, 분위기 띄우기'"]], expect: '금지어' },
  { name: '중간 범위 안내를 경계 흐린 옛 문구로', file: 'components/hexaco/FactorGuidePage.tsx', edits: [['2.5보다 크고 3.5보다 작으면 중간 범위로 봐요(3.5 이상은 높은 쪽, 2.5 이하는 낮은 쪽).', '대략 2.5~3.5 사이는 중간 범위로 봐요.']], expect: '중간 범위' },
  { name: '프로필 중간 띠를 판정 기준과 다르게', file: 'components/hexaco/CharacterProfile.tsx', edits: [['pos(HIGH_THRESHOLD) - pos(LOW_THRESHOLD)', 'pos(3.6) - pos(LOW_THRESHOLD)']], expect: '결과 프로필 막대' },
  { name: '실천 팁 근거의 방향을 반대로 (12/16)', file: 'lib/personalize-result.ts', edits: [["dir: result.scores.raw[top] >= 3 ? 'high' : 'low'", "dir: result.scores.raw[top] >= 3 ? 'low' : 'high'"]], expect: '실천 팁 근거' },
  { name: '성장 안내를 "가장 치우친 요인" 고정 문구로', file: 'components/hexaco/CharacterProfile.tsx', edits: [["growthNote: '이번 응답에서 눈에 띈 성향을 바탕으로 고른 제안이에요.',", "growthNote: '내 응답에서 가장 치우친 요인을 바탕으로 골랐어요.',"]], expect: '성장 안내' },
  { name: '동률 안내에 2위 이름', file: 'components/hexaco/ResultHero.tsx', edits: [['isExactTie(result) ? t.tieWith(name)', 'isExactTie(result) ? t.tieWith(archetypes[result.secondary.id]?.name ?? name)']], expect: '결과 첫 화면 안내' },
  { name: '공유 취소도 완료로 셈', file: 'components/hexaco/result-share.ts', edits: [["r === 'shared' || r === 'copied' || r === 'saved'", "r === 'shared' || r === 'copied' || r === 'saved' || r === 'cancelled'"]], expect: '공유 완료 판정' },
  { name: '상세 결과 공유 완료를 판정 없이 기록', file: 'components/hexaco/ReportBody.tsx', edits: [["if (counted && isDone(r)) trackHexaco('hexaco_share',", "if (counted) trackHexaco('hexaco_share',"]], expect: '공유·카드·비교 이벤트' },
  { name: '견본 탭이 상품까지 바꿈', file: 'components/career/CareerPreview.tsx', edits: [['onClick={() => setSampleTab(p)}', 'onClick={() => { setSampleTab(p); setPlan(p) }}']], expect: '견본 탭' },
  { name: '공유 카드 키워드를 앞 3개로 자름', file: 'scripts/generate_share_images.py', edits: [["for k in d0['traits']]", "for k in d0['traits'][:3]]"]], expect: '공유 카드' },
  { name: '직장인 하위권 판정을 목록 자리(rank)로 (12/17 순서 의존 회귀)', file: RC, edits: [["if (lo > cj.total / 2) return 'far'", "if (cj.rank > cj.total / 2) return 'far'"]], expect: '목록 순서와 무관' },
  { name: '지금 직무 동점 구간 시작을 목록 자리로', file: 'lib/career/score.ts', edits: [['rankLo: 1 + allJobs.filter(x => x.score > m.score).length,', 'rankLo: idx + 1,']], expect: '목록 순서와 무관' },
  { name: '모두 동점이어도 순위 번호 표시', file: RC, edits: [['if (lo === 1 && top === cj.total) return', 'if (false) return']], expect: '모두 동점이면' },
  { name: '목록에 없는 직무를 하위권으로', file: RC, edits: [["if (!cj) return 'none'", "if (!cj) return 'far'"]], expect: '목록에 없는 직무' },
  { name: '열람할 때마다 다시 조립 (저장본 무시)', file: 'app/api/career/[id]/route.ts', edits: [['if (!data.report && data.scores)', 'if (data.scores)']], expect: '발급 리포트 고정' },
]

function run(dir) {
  const r = spawnSync(process.execPath, ['--no-warnings', '--import', './scripts/qa/ts-transpile.mjs', 'scripts/qa/report-golden.ts'], { cwd: dir, encoding: 'utf8' })
  const num = re => { const m = r.stdout.match(re); return m ? Number(m[1]) : null }
  const failed = [...r.stdout.matchAll(/^✖ (.+?)(?: \(\d|$)/gm)].map(m => m[1])
  return { exit: r.status, tests: num(/^ℹ tests (\d+)/m), failed }
}

const dir = mkdtempSync(join(tmpdir(), 'ct-report-mutation-'))
try {
  for (const p of COPY) cpSync(join(ROOT, p), join(dir, p), { recursive: true })
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'junction')
  const base = run(dir)
  if (base.exit !== 0 || !base.tests) {
    console.error(`원본 상태에서 report-golden.ts가 통과하지 않음 (테스트 ${base.tests ?? '?'}개, 실패: ${base.failed.join(', ') || '?'}) — 변이 테스트를 할 수 없음`)
    process.exitCode = 1
  } else {
    let killed = 0
    for (const m of MUTANTS) {
      const path = join(dir, m.file)
      const orig = readFileSync(path, 'utf8')
      let src = orig
      const edits = typeof m.edits === 'function' ? m.edits(orig) : m.edits
      const bad = edits.find(([from, to]) => src.split(from).length - 1 !== 1 || from === to)
      if (bad) { console.log(`⚠ 건너뜀   ${m.name} — 대상 문자열이 ${m.file}에 정확히 한 번 있지 않음 (코드가 바뀌었으면 변이 목록 갱신)`); continue }
      for (const [from, to] of edits) src = src.replace(from, to)
      writeFileSync(path, src)
      const r = run(dir)
      writeFileSync(path, orig)
      if (r.tests !== base.tests) console.log(`⚠ 로드 실패 ${m.name} — 테스트 ${r.tests ?? 0}개만 실행됨 (원본 ${base.tests}개)`)
      else if (r.exit !== 0 && r.failed.some(f => f.includes(m.expect))) { killed++; console.log(`✔ 잡음     ${m.name} (실패: ${r.failed.join(' / ')})`) }
      else console.log(`✖ 놓침     ${m.name}${r.failed.length ? ` (다른 테스트만 실패: ${r.failed.join(' / ')})` : ''}`)
    }
    console.log(`\n변이 ${MUTANTS.length}개 중 ${killed}개를 리포트 검사가 잡음 (원본 테스트 ${base.tests}개 기준)`)
    if (killed < MUTANTS.length) process.exitCode = 1
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
