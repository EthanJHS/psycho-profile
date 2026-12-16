'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { scoreHexaco, HexacoResult, HexacoFactor } from '@/lib/scoring-hexaco'
import { personalizeResult, PersonalizedResult, isCloseCall, isExactTie } from '@/lib/personalize-result'
import CareerPreview, { saveCareerPick } from '@/components/career/CareerPreview'
import type { CareerPreviewData } from '@/lib/career/sample-excerpt'
import { CONTENT, PATHS, STORAGE, type Lang } from '@/lib/i18n'
import { COMPARE_PENDING_KEY, decodeCompareCode } from '@/lib/compare'
import { copyText, saveArchetypeCard, shareCompare, shareLink, isDone } from '@/components/hexaco/result-share'
import { saveResultReturn, scrollToSaved, takeReportFocus, takeResultReturn } from '@/lib/result-return'
import Link from 'next/link'
import { trackHexaco, initScrollDepthTracking, isAdminSim } from '@/lib/analytics'
import ResultFeedback from '@/components/ResultFeedback'
import { encodeHexacoAnswers, decodeHexacoAnswers } from '@/lib/hexaco-encoding'
import WaitlistForm from '@/components/WaitlistForm'
import { w } from '@/lib/career/report-content'

function GoldDivider({ style }: { style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, ...style }}>
      <div style={{ height: 1, flex: 1, background: 'linear-gradient(to right, transparent, rgba(200,168,75,0.35))' }} />
      <span style={{ fontSize: 12, color: 'rgba(200,168,75,0.85)' }}>✦</span>
      <div style={{ height: 1, flex: 1, background: 'linear-gradient(to left, transparent, rgba(200,168,75,0.35))' }} />
    </div>
  )
}

function Tome({ label, children, accent = 'violet' }: { label: string; children: React.ReactNode; accent?: 'violet' | 'gold' | 'red' }) {
  const colors = {
    violet: { border: 'rgba(139,92,246,0.25)', label: 'rgba(167,139,250,0.92)', bg: 'rgba(139,92,246,0.04)' },
    gold:   { border: 'rgba(200,168,75,0.2)',  label: 'rgba(226,192,100,0.9)',  bg: 'rgba(200,168,75,0.03)' },
    red:    { border: 'rgba(239,68,68,0.2)',   label: 'rgba(248,113,113,0.95)',    bg: 'rgba(239,68,68,0.04)' },
  }[accent]
  return (
    <div style={{ borderRadius: 16, overflow: 'hidden', border: `1px solid ${colors.border}`, background: colors.bg, marginBottom: 12 }}>
      <div style={{ padding: '9px 18px', borderBottom: `1px solid ${colors.border}`, background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 8, color: colors.label }}>✦</span>
        <p style={{ fontSize: 12, fontWeight: 700, color: colors.label, letterSpacing: '0.15em', textTransform: 'uppercase' }}>{label}</p>
      </div>
      <div style={{ padding: '16px 18px 18px' }}>{children}</div>
    </div>
  )
}

const KO = {
  flashShare: '공유 링크를 복사했습니다',
  flashNoLink: '결과 링크를 만들 수 없습니다',
  flashLink: '내 결과 링크를 복사했습니다 — 이 링크로 언제든 다시 볼 수 있어요',
  flashTestNo: '검사 번호를 복사했습니다',
  shareTitle: (name: string) => `나는 ${name}`,
  defaultTrait: '나만의 방식',
  // 한국어판은 CORE CAREER(진로 리포트) 미리보기
  teasers: (name: string, trait: string, shadow?: string) => [
    { rune: '⚔', title: '탐색 — 나에게 맞는 길', teaser: `${name} 성향에 흥미와 가치를 더해, 먼저 살펴볼 직무 후보와 지금 할 탐색 계획을 정리해 드려요. 근거가 부족하면 억지로 순위를 매기지 않아요.` },
    { rune: '✦', title: '향상 — 지금 자리에서 더 잘', teaser: `공부·취업 준비·일에서 막힌다고 답한 점을 골라, 먼저 해 볼 방법과 직접 채우는 기록 양식을 드려요.` },
    { rune: '♡', title: '관계 패턴', teaser: `가까운 관계에서 기대는 쪽과 거리를 두는 쪽, 두 가지를 따로 살펴봐요. 뚜렷하지 않다면 그렇다고 알려 드려요.` },
    { rune: '◎', title: '스트레스와 회복', teaser: shadow ? shadow.slice(0, 28) + '…' : `${name}의 그림자는 스트레스 상황에서 가장 선명하게 드러납니다.` },
  ],
  // 다시 하면 바뀔 수 있는 원형 이름을 유료 상품명에 걸지 않음 (심리측정 검토 2026-10-15)
  // 성격 점수만으로 진로를 정하는 것처럼 쓰지 않음 — 직무 후보는 추가로 묻는 흥미·가치가 중심 (GPT 검토 2026-10-27)
  stickyLine: (_name: string) => '⬡ 추가 질문으로 정리하는 진로·실행 계획 · 9,900원부터',
  stickyCta: '진로 리포트 견본 보기',
  // 구매 화면 주소 — 있으면 버튼이 그리로 이동, 없으면(영어판) 출시 알림 신청
  buyHref: '/career' as string | null,
  backToHero: '← 원형 프로필로 돌아가기',
  interpTitle: '원형 소개',
  archetypeCommonNote: '같은 원형이 나온 모든 사람에게 똑같이 보이는 일반 소개예요. 내 응답에서 나온 이야기는 위 “왜 이 원형인가요?”와 아래 6요인을 봐 주세요.',
  skewNote: '48문항 대부분에 같은 답을 골랐어요. 같은 답이 많으면 응답 습관이 점수에 크게 반영돼, 여섯 요인이 함께 높거나 낮게 나올 수 있어요. 결과가 나와 다르게 느껴지면 문항마다 평소의 나를 떠올리며 다시 해 보세요.',
  lowSignalNote: '이번 응답은 여섯 요인이 모두 중간 범위라, 두드러진 개인 특성을 특정하기 어려워요. 아래 “원형 소개”는 응답과 가장 가까운 원형의 일반 소개이며, 강점이나 능력을 확인한 결과는 아니에요.',
  archetypeIntro: (name: string) => `${name} 원형은 이런 모습을 상징해요`,
  dailyLabel: (name: string) => `${name}의 흔한 하루`,
  light: '빛의 면',
  shadow: '그림자의 면',
  shadowNoteLabel: '내 응답 기준 · ',
  lightGeneral: '이 원형의 빛 (일반 소개)',
  shadowGeneral: '이 원형의 그림자 (일반 소개)',
  stressTeaserLow: '스트레스가 쌓였을 때 나는 더 매달리는 쪽일까, 피하는 쪽일까. 네 가지 반응을 따로 살펴봐요.',
  whyTitle: '왜 이 원형인가요?',
  distinguishing: '나를 구분하는 특징',
  secondaryTitle: '두 번째로 가까운 원형',
  closeNote: (a: string, b: string) => `이번 응답에서 ${w(a, '과/와')} ${b}는 거의 같은 거리였어요. 어느 한쪽으로 정하기보다 두 원형 소개를 함께 참고해 주세요.`,
  closeNoteLow: (a: string, b: string) => `이번 응답에서 ${w(a, '과/와')} ${b}는 거의 같은 거리였어요. 여섯 요인이 모두 중간이라 어느 쪽도 나를 뚜렷하게 설명한다고 보기는 어려워요.`,
  tieNote: (a: string, b: string) => `이번 응답에서 ${w(a, '과/와')} ${b}는 똑같은 거리였어요. 같은 거리의 원형이 더 있을 수도 있어서, 맨 위 이름은 미리 정해 둔 규칙(조건이 더 많은 원형 우선, 같으면 목록 순서)으로 하나를 보여 준 거예요. 원형 이름보다 아래 6요인 점수를 중심으로 읽어 주세요.`,
  factorsTitle: 'HEXACO 요인 프로파일',
  factorsLink: '6가지 요인이 각각 무엇인지 보기 →',
  scoreNote: '점수는 요인별 8문항 응답의 평균(1~5)이에요. 3이 중간이고, 다른 사람과 비교한 순위(백분위)는 아니에요. HEXACO는 학술 연구에서 널리 쓰이는 성격 모델이고, 이 48문항과 22가지 원형은 CORE TRAIT가 그 모델을 바탕으로 직접 만든 것으로 아직 대규모 검증 전이에요. 결과는 나를 이해하는 참고 자료이며 진단이나 중요한 결정의 유일한 근거로 쓰지 말아 주세요.',
  tipTitle: '오늘의 실천 팁',
  feedbackTitle: '결과 평가',
  sealedEyebrow: 'CORE CAREER',
  sealedTitle: (_name: string) => '추가 질문으로 정리하는 나의 진로·실행 계획',
  // 질문 수는 lib/paid-v2/items.ts itemCount (판매 시기 기준 46~86개). 소요 시간은 실제로 잰 값이 없어 쓰지 않음
  sealedDesc: <>지금 시기(대학생·취준생·직장인)와 알고 싶은 것을 고르고, 결제 후 흥미·가치·지금 막히는 점 등 추가 질문 46~86개에 답하면 만들어지는 리포트예요. 무료 검사의 성격 점수는 참고로만 쓰고, 직무 후보는 새로 답한 흥미와 가치를 중심으로 골라요.<br /><b style={{ color: 'rgba(226,192,100,0.9)' }}>아래는 미리보기예요. 탐색·향상 각 9,900원 · 묶음 14,900원</b></>,
  notifyCta: '진로 리포트 받기 →',
  preparingTitle: '진로 리포트는 출시 준비 중이에요',
  preparingBody: '열리면 가장 먼저 알려드릴게요. 아래 “내 결과 링크 복사”로 지금 결과를 저장해 두면, 출시 후 질문을 처음부터 다시 풀지 않고 이어갈 수 있어요.',
  share: '원형 공유하기',
  saveCard: '원형 카드 저장 (스토리용)',
  compare: '친구와 비교하기',
  flashCompare: '비교 링크를 복사했습니다 — 친구에게 보내 보세요',
  compareNote: '비교 링크에는 내 원형과 6요인 점수만 담겨요. 친구가 검사하면 두 사람의 결과를 나란히 볼 수 있어요.',
  pendingCompare: '친구가 보낸 비교가 기다리고 있어요',
  pendingCompareCta: '비교 결과 보기 →',
  flashCardSaved: '카드 이미지를 저장했습니다',
  flashCardFail: '이미지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요',
  copyLink: '내 결과 링크 복사',
  // 결과 링크(?r=)는 48개 응답 전체를 담는다 (lib/hexaco-encoding.ts, 암호화 아님)
  shareNote: '원형 공유는 원형 소개만 보여줍니다. 내 결과 링크에는 48개 문항에 대한 내 응답이 모두 담겨 있어, 링크를 가진 사람은 누구나 내 결과를 그대로 볼 수 있어요. 본인만 보관하세요.',
  testNo: '검사 번호',
  deleteNote: (privacy: React.ReactNode) => <>저장된 내 응답의 삭제를 원하면 이 번호와 함께 {privacy}의 연락처로 요청해 주세요.</>,
  privacy: '개인정보 처리방침',
  retake: '다시 검사하기',
  retakeNote: '원형은 6가지 요인 점수에서 가장 가까운 것을 고른 결과예요. 점수가 거의 같아도 다시 검사하면 이웃한 원형이 나올 수 있어요.',
}

// 영어: 원형 이름("The Sage")을 문장 중간에 쓸 때는 소문자 the, 이름만 쓸 때는 The를 뗌
const mid = (name: string) => name.replace(/^The /, 'the ')
const bare = (name: string) => name.replace(/^The /, '')
// 미리보기 문장은 단어 중간에서 자르지 않음
const clip = (text: string, max: number) => (text.length <= max ? text : text.slice(0, text.lastIndexOf(' ', max)) + '…')

// 영어 문구는 한국어와 같은 키를 가져야 함 (빠지면 타입 오류)
const T: Record<Lang, typeof KO> = {
  ko: KO,
  en: {
    flashShare: 'Share link copied',
    flashNoLink: 'Couldn’t create your result link',
    flashLink: 'Your result link is copied — use it to come back anytime',
    flashTestNo: 'Test ID copied',
    shareTitle: (name: string) => `I got ${name}. What are you?`,
    defaultTrait: 'your own way of doing things',
    // 영어판은 진로 리포트(한국 입시·취업 맥락) 대신 원형 심화 리포트 출시 알림
    teasers: (name: string, trait: string, shadow?: string) => [
      { rune: '♡', title: 'Relationships', teaser: `There’s a pattern ${mid(name)} shows only as people get closer. With the people you’re closest to, you tend to…` },
      { rune: '◎', title: 'Stress and recovery', teaser: shadow ? clip(shadow, 60) : `${name}’s shadow shows most clearly under stress.` },
      { rune: '⚔', title: 'Strengths at work', teaser: `With ${trait.toLowerCase()} as your edge, there’s a way of working that fits you best. The first thing to change is…` },
      { rune: '✦', title: 'Your growth path', teaser: `Every archetype has a next step. For ${mid(name)}, it starts with…` },
    ],
    stickyLine: (name: string) => `⬡ Your full ${bare(name)} report · Coming soon`,
    stickyCta: 'Get notified at launch',
    buyHref: null,
    backToHero: '← Back to your archetype profile',
    interpTitle: 'About this archetype',
    archetypeCommonNote: 'This is a general introduction that everyone with this archetype sees. For what came from your own answers, see “Why this archetype?” above and the six factors below.',
    skewNote: 'You chose the same answer for most of the 48 questions. When that happens, answering habits can shape the scores a lot, so all six factors may come out high or low together. If the result doesn’t feel like you, try again, thinking about how you usually are for each question.',
    lowSignalNote: 'All six factors came out in the middle range this time, so no single trait stands out. The “About this archetype” section below is a general introduction to the archetype closest to your answers, not a confirmed strength or ability of yours.',
    archetypeIntro: (name: string) => `What ${mid(name)} archetype stands for`,
    dailyLabel: (name: string) => `A typical day for ${mid(name)}`,
    light: 'Light side',
    shadow: 'Shadow side',
    shadowNoteLabel: 'Based on your answers · ',
    lightGeneral: 'This archetype’s light side (general)',
    shadowGeneral: 'This archetype’s shadow side (general)',
    stressTeaserLow: 'Under stress, do you push harder or pull away? We look at four reactions separately.',
    whyTitle: 'Why this archetype?',
    distinguishing: 'What sets you apart',
    secondaryTitle: 'Your next-closest archetype',
    closeNote: (a: string, b: string) => `${a} and ${mid(b)} were almost equally close this time. Rather than picking one, read both introductions together.`,
    closeNoteLow: (a: string, b: string) => `${a} and ${mid(b)} were almost equally close this time. With all six factors in the middle range, neither one clearly describes you.`,
    tieNote: (a: string, b: string) => `${a} and ${mid(b)} were exactly as close this time. Other archetypes may be just as close, so the name at the top was picked by a fixed rule (more defining factors first, then list order). Read the six factor scores below rather than the archetype name.`,
    factorsTitle: 'HEXACO factor profile',
    factorsLink: 'What each of the six factors means →',
    scoreNote: 'Each score is the average (1–5) of your answers to that factor’s 8 questions. 3 is the midpoint — it isn’t a ranking against other people (percentile). HEXACO is a personality model widely used in academic research; these 48 questions and 22 archetypes were created by CORE TRAIT based on that model and haven’t been validated at scale yet. Use your result as a way to understand yourself, not as a diagnosis or the only basis for an important decision.',
    tipTitle: 'Try this today',
    feedbackTitle: 'Rate your result',
    sealedEyebrow: 'FULL REPORT',
    sealedTitle: (name: string) => `Your full ${bare(name)} report`,
    sealedDesc: <>A deeper report on your relationships, stress, strengths, and growth.<br /><b style={{ color: 'rgba(226,192,100,0.9)' }}>It isn’t out yet — below is a preview.</b></>,
    notifyCta: 'Get notified at launch →',
    preparingTitle: 'The full report is on its way',
    preparingBody: 'We’ll let you know as soon as it’s ready. Save your result with “Copy my result link” below so you won’t need to retake the test.',
    share: 'Share my archetype',
    saveCard: 'Save archetype card (for Stories)',
    compare: 'Compare with a friend',
    flashCompare: 'Comparison link copied — send it to a friend',
    compareNote: 'The comparison link includes only your archetype and six factor scores. Once your friend takes the test, you’ll see both results side by side.',
    pendingCompare: 'Your friend’s comparison is waiting',
    pendingCompareCta: 'See the comparison →',
    flashCardSaved: 'Card image saved',
    flashCardFail: 'Couldn’t load the image. Please try again in a moment',
    copyLink: 'Copy my result link',
    shareNote: 'Sharing shows only your archetype’s description. Your result link contains all your answers to the 48 questions, so anyone with the link can see your full result. Keep it to yourself.',
    testNo: 'Test ID',
    deleteNote: (privacy: React.ReactNode) => <>To have your saved answers deleted, send us this ID using the contact in our {privacy}.</>,
    privacy: 'Privacy Policy',
    retake: 'Take the test again',
    retakeNote: 'Your archetype is the closest match to your six factor scores, so retaking the test can land you on a neighboring archetype even when your scores barely change.',
  },
}

const FACTORS: HexacoFactor[] = ['H', 'E', 'X', 'A', 'C', 'O']

// 결과 리포트 — 한국어(/hexaco-result/report)·영어(/en/result/report) 공용
export default function ReportBody({ lang, career }: { lang: Lang; career?: CareerPreviewData }) {
  return (
    <Suspense fallback={
      <main style={{ minHeight: '100svh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid rgba(200,168,75,0.2)', borderTopColor: 'rgba(200,168,75,0.7)', animation: 'spin 0.8s linear infinite' }} />
      </main>
    }>
      <HexacoReportInner lang={lang} career={career} />
    </Suspense>
  )
}

function HexacoReportInner({ lang, career }: { lang: Lang; career?: CareerPreviewData }) {
  const t = T[lang]
  const { archetypes: ARCHETYPE_DETAILS, personalize: texts } = CONTENT[lang]
  const paths = PATHS[lang]
  const answersKey = STORAGE[lang].answers
  const router = useRouter()
  const searchParams = useSearchParams()
  const previewId = searchParams.get('preview')
  const [result, setResult] = useState<HexacoResult | null>(null)
  const [personalized, setPersonalized] = useState<PersonalizedResult | null>(null)
  const [unlocking, setUnlocking] = useState(false)
  const [chaptersVisible, setChaptersVisible] = useState(false)
  const [toast, setToast] = useState('')
  const [testId, setTestId] = useState<string | null>(null)
  const [pendingCompare, setPendingCompare] = useState<string | null>(null)
  const restoreCode = searchParams.get('r')

  // 친구의 비교 링크로 들어와 검사를 마친 경우 — 비교 화면으로 돌아갈 길을 맨 위에 안내
  useEffect(() => {
    if (previewId) return
    try {
      const code = sessionStorage.getItem(COMPARE_PENDING_KEY)
      if (decodeCompareCode(code)) setPendingCompare(code)
    } catch { /* 저장 공간 없음 */ }
  }, [previewId])

  // 개인정보 열람·삭제 요청용 검사 번호 (이 기기에서 직접 본 검사일 때만)
  useEffect(() => {
    if (previewId || restoreCode) return
    setTestId(sessionStorage.getItem('pp_test_session_id'))
  }, [previewId, restoreCode])

  useEffect(() => {
    if (previewId && ARCHETYPE_DETAILS[previewId]) {
      const detail = ARCHETYPE_DETAILS[previewId]
      const mockResult: HexacoResult = {
        primary: { id: previewId, name: detail.name, profile: { H:0,E:0,X:0,A:0,C:0,O:0 }, note: detail.tagline ?? '' },
        secondary: { id: 'sage', name: ARCHETYPE_DETAILS.sage.name, profile: { H:0,E:0,X:0,A:0,C:0,O:0 }, note: '' },
        primaryDistance: 0, secondaryDistance: 0,
        scores: { raw: { H:3.5,E:3.0,X:3.2,A:3.4,C:3.6,O:3.8 }, direction: { H:1,E:0,X:0,A:1,C:1,O:1 } },
      }
      setResult(mockResult)
      setPersonalized(personalizeResult(mockResult, texts))
      return
    }
    // 결과 링크(?r=)로 들어오면 링크에 담긴 응답으로 복원 (DB 저장·집계 없음)
    const restored = restoreCode ? decodeHexacoAnswers(restoreCode) : null
    if (restoreCode && !restored) { router.replace(paths.test); return }
    const raw = restored ? JSON.stringify(restored) : sessionStorage.getItem(answersKey)
    if (!raw) { router.replace(paths.test); return }
    try {
      const answers = JSON.parse(raw) as Record<string, number>
      if (restored) sessionStorage.setItem(answersKey, raw)
      const r = scoreHexaco(answers)
      setResult(r)
      setPersonalized(personalizeResult(r, texts, answers))
      if (!restored) trackHexaco('hexaco_report_view', { archetype_primary: r.primary.id }).catch(() => {})
    } catch {
      router.replace(paths.test)
    }
  }, [router, previewId, restoreCode, ARCHETYPE_DETAILS, texts, paths, answersKey])

  // 프로필의 "왜 ○○일까?"로 들어왔으면 그 칸으로, 6요인 안내에서 돌아왔으면 읽던 위치로 (2026-12-16)
  useEffect(() => {
    if (!result) return
    const y = takeResultReturn()
    if (y != null) { scrollToSaved(y); return }
    if (takeReportFocus() === 'why') requestAnimationFrame(() => document.getElementById('report-why')?.scrollIntoView({ block: 'start' }))
  }, [result])

  // 봉인 챕터가 화면에 보이면 하단 고정 버튼을 숨김 (같은 버튼 중복 노출 방지)
  useEffect(() => {
    const el = document.getElementById('sealed-chapters')
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setChaptersVisible(entry.isIntersecting), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [result])

  function flash(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 2200)
  }

  // 집계는 이 기기에서 방금 끝낸 검사만 — 미리보기·결과 링크(?r=) 복원은 세지 않음.
  // 누른 순간은 *_attempt, 실제로 보내거나 저장했을 때만 완료 이벤트 (2026-12-16)
  const counted = !previewId && !restoreCode
  async function shareArchetype(id: string, name: string, tagline?: string) {
    const meta = { archetype_primary: id, from: 'report' }
    if (counted) trackHexaco('hexaco_share_attempt', meta).catch(() => {})
    const r = await shareLink(`${window.location.origin}${paths.share(id)}`, t.shareTitle(name), tagline ?? name, t.share)
    if (counted && isDone(r)) trackHexaco('hexaco_share', { ...meta, method: r }).catch(() => {})
    if (r === 'copied') flash(t.flashShare)
  }

  // 스토리용 세로 카드 — 휴대폰에서는 공유 창(사진 저장·인스타 등), PC에서는 파일로 내려받기
  async function saveCard(id: string, name: string) {
    const meta = { archetype_primary: id, from: 'report' }
    if (counted) trackHexaco('hexaco_card_attempt', meta).catch(() => {})
    const r = await saveArchetypeCard(lang, id, t.shareTitle(name))
    if (counted && isDone(r)) trackHexaco('hexaco_card_save', { ...meta, method: r }).catch(() => {})
    if (r === 'saved') flash(t.flashCardSaved)
    else if (r === 'failed') flash(t.flashCardFail)
  }

  // 친구와 비교하기 — 원형과 6요인 점수만 담은 링크 (응답 전체는 넣지 않음)
  async function shareCompareLink(name: string) {
    if (!result) { flash(t.flashNoLink); return }
    const meta = { archetype_primary: result.primary.id, from: 'report' }
    if (counted) trackHexaco('hexaco_compare_attempt', meta).catch(() => {})
    const r = await shareCompare(result, paths.compare, t.shareTitle(name), t.compare)
    if (counted && isDone(r)) trackHexaco('hexaco_compare_create', { ...meta, method: r }).catch(() => {})
    if (r === 'nolink') flash(t.flashNoLink)
    else if (r === 'copied') flash(t.flashCompare)
  }

  async function copyMyResultLink() {
    const raw = sessionStorage.getItem(answersKey)
    const code = raw ? encodeHexacoAnswers(JSON.parse(raw)) : null
    if (!code) { flash(t.flashNoLink); return }
    if (await copyText(`${window.location.origin}${paths.report}?r=${code}`, t.copyLink)) flash(t.flashLink)
  }

  useEffect(() => {
    if (previewId || isAdminSim()) return
    return initScrollDepthTracking('hexaco-report')
  }, [previewId])

  function onUnlockClick(source: 'sticky' | 'chapter' | 'sample') {
    if (counted && result) trackHexaco('hexaco_unlock_click', { source, archetype_primary: result.primary.id }).catch(() => {})
  }

  if (!result) {
    return (
      <main style={{ minHeight: '100svh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid rgba(200,168,75,0.2)', borderTopColor: 'rgba(200,168,75,0.7)', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ fontSize: 13.5, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.1em' }}>READING THE TOME...</p>
      </main>
    )
  }

  const { primary, secondary, scores } = result
  const factors = FACTORS
  const primaryDetail = ARCHETYPE_DETAILS[primary.id]
  const secondaryDetail = ARCHETYPE_DETAILS[secondary.id]
  // 화면에 보이는 이름은 언어별 콘텐츠에서 (채점 모듈의 이름은 한국어)
  const primaryName = primaryDetail?.name ?? primary.name
  const secondaryName = secondaryDetail?.name ?? secondary.name
  const previewSuffix = previewId ? `?preview=${previewId}` : ''

  // 리포트 맛보기 — 원형 맞춤 첫 줄만 공개, 나머지 blur (한국어: 진로 리포트, 영어: 원형 심화 리포트)
  // 여섯 요인 모두 중간이면 원형 특성을 개인 강점처럼 쓰지 않음
  const CHAPTER_TEASERS = t.teasers(primaryName, personalized?.lowSignal ? t.defaultTrait : (primaryDetail?.traits?.[0] ?? t.defaultTrait), personalized?.lowSignal ? t.stressTeaserLow : primaryDetail?.shadow)

  return (
    <>
      {/* Sticky CTA */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
        padding: '12px 20px 20px',
        background: 'linear-gradient(to top, rgba(8,6,14,0.98) 60%, transparent)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
        transform: chaptersVisible ? 'translateY(110%)' : 'none',
        transition: 'transform 0.25s ease',
      }} aria-hidden={chaptersVisible}>
        <p style={{ fontSize: 12.5, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.05em' }}>
          {t.stickyLine(primaryName)}
        </p>
        <button
          tabIndex={chaptersVisible ? -1 : 0}
          onClick={() => {
            onUnlockClick('sticky')
            if (t.buyHref && !career) { router.push(t.buyHref); return }
            if (career) { document.getElementById('sealed-chapters')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
            setUnlocking(true)
            document.getElementById('sealed-chapters')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}
          style={{
            width: '100%', maxWidth: 380, padding: '15px', borderRadius: 14, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, #92680a, #c8a030, #92680a)',
            color: '#1a1000', fontSize: 15, fontWeight: 900, letterSpacing: '0.03em',
            boxShadow: '0 0 40px rgba(200,168,75,0.3)',
          }}
        >
          {t.stickyCta}
        </button>
      </div>

      {toast && (
        <div role="status" style={{
          position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 60,
          maxWidth: 'calc(100% - 32px)', padding: '10px 16px', borderRadius: 12, fontSize: 15, textAlign: 'center',
          background: 'rgba(20,16,30,0.96)', border: '1px solid rgba(200,168,75,0.35)', color: '#fff',
        }}>{toast}</div>
      )}

    <main className="min-h-screen flex flex-col items-center" style={{ paddingBottom: 120 }}>

      {/* 헤더 카드 — 위 고정 메뉴(64px)에 돌아가기 버튼이 가리지 않게 (2026-12-15) */}
      <div style={{ width: '100%', maxWidth: 480, padding: '84px 20px 0' }}>
        <button
          onClick={() => router.push(paths.result + (previewSuffix || (restoreCode ? `?r=${restoreCode}` : '')))}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(200,168,75,0.85)', fontSize: 13.5, padding: '0 0 16px', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          {t.backToHero}
        </button>

        {pendingCompare && (
          <Link href={`${paths.compare}?f=${pendingCompare}`} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '13px 16px', borderRadius: 12, marginBottom: 16, textDecoration: 'none',
            background: 'rgba(200,168,75,0.12)', border: '1px solid rgba(226,192,100,0.55)',
          }}>
            <span style={{ fontSize: 14, color: '#efe6d2' }}>{t.pendingCompare}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: '#e2c064', flexShrink: 0 }}>{t.pendingCompareCta}</span>
          </Link>
        )}

        {/* 카드 이미지 + 텍스트 */}
        <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', border: '1px solid rgba(200,168,75,0.2)', marginBottom: 20 }}>
          <div style={{ height: 220, overflow: 'hidden' }}>
            <img
              src={`/archetypes/w/${primary.id}.webp`}
              alt={primaryName}
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
            />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(8,6,14,0.2) 0%, transparent 40%, rgba(8,6,14,0.92) 100%)' }} />
          </div>
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 18px 18px' }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: 4 }}>ARCHETYPE REPORT</p>
            {personalized?.subLabel && (
              <p style={{ fontSize: 12.5, color: 'rgba(200,168,75,0.85)', marginBottom: 2, fontStyle: 'italic' }}>{personalized.subLabel}</p>
            )}
            <p style={{ fontSize: 28, fontWeight: 900, color: '#fff', letterSpacing: '-0.04em', lineHeight: 1.1, marginBottom: 3 }}>{primaryName}</p>
            {lang === 'ko' && primaryDetail?.nameEn && (
              <p style={{ fontSize: 12, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.18em' }}>{primaryDetail.nameEn}</p>
            )}
          </div>
        </div>

        <GoldDivider style={{ marginBottom: 20 }} />
      </div>

      {/* 보고서 본문 */}
      <div className="w-full px-4" style={{ maxWidth: 480 }}>

        {/* 왜 이 원형인가 + 구분하는 특징 — 내 응답에서 나온 이야기를 원형 공통 소개보다 먼저 (2026-10-29) */}
        {personalized && (
          <div id="report-why" style={{ scrollMarginTop: 76 }}>
          <Tome label={t.whyTitle} accent="gold">
            {/* 48문항 대부분 같은 답 — 응답 습관 영향 안내 (모두 중간이면 아래 lowSignal 안내가 대신함) */}
            {personalized.answerSkew && !personalized.lowSignal && (
              <p style={{ fontSize: 13, color: 'rgba(200,168,75,0.85)', lineHeight: 1.7, marginBottom: 14, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(200,168,75,0.25)' }}>{t.skewNote}</p>
            )}
            {personalized?.lowSignal && (
              <p style={{ fontSize: 13, color: 'rgba(200,168,75,0.85)', lineHeight: 1.7, marginBottom: 14, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(200,168,75,0.25)' }}>{t.lowSignalNote}</p>
            )}
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.65)', lineHeight: 1.85, marginBottom: 14 }}>
              {personalized.whyText}
            </p>
            {personalized.distinguishingTraits.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 2 }}>{t.distinguishing}</p>
                {personalized.distinguishingTraits.map((trait, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <span style={{ fontSize: 12, color: 'rgba(200,168,75,0.85)', marginTop: 2, flexShrink: 0 }}>⬡</span>
                    <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.65 }}>{trait}</p>
                  </div>
                ))}
              </div>
            )}
          </Tome>
          </div>
        )}

        {/* 원형 소개 — 같은 원형이면 누구에게나 같은 공통 문구 (개인 결과와 구분) */}
        <Tome label={t.interpTitle} accent="violet">
          <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, marginBottom: 12 }}>{t.archetypeCommonNote}</p>
          {!personalized?.lowSignal && primaryDetail?.daily && (
            <div style={{ background: 'rgba(200,168,75,0.06)', border: '1px solid rgba(200,168,75,0.18)', borderRadius: 10, padding: '10px 14px', marginBottom: 14 }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 5 }}>{t.dailyLabel(primaryName)}</p>
              <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.75)', lineHeight: 1.6, fontStyle: 'italic' }}>{primaryDetail.daily}</p>
            </div>
          )}
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.6)', lineHeight: 1.85, marginBottom: 14 }}>
            {personalized?.lowSignal
              ? <><span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'rgba(200,168,75,0.85)', marginBottom: 4 }}>{t.archetypeIntro(primaryName)}</span>{primaryDetail?.tagline ?? primary.note}</>
              : (primaryDetail?.shortDesc ?? primary.note)}
          </p>
          {primaryDetail?.light && (
            <div style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.18)', borderRadius: 10, padding: '10px 14px', marginBottom: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: 'rgba(167,139,250,0.9)', letterSpacing: '0.1em', marginBottom: 5 }}>{personalized?.lowSignal ? t.lightGeneral : t.light}</p>
              <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.65 }}>{primaryDetail.light}</p>
            </div>
          )}
          {primaryDetail?.shadow && (
            <div style={{ background: 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 10, padding: '10px 14px' }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: 'rgba(248,113,113,0.95)', letterSpacing: '0.1em', marginBottom: 5 }}>{personalized?.lowSignal ? t.shadowGeneral : t.shadow}</p>
              <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.74)', lineHeight: 1.65 }}>{primaryDetail.shadow}</p>
              {personalized?.shadowNote && (
                <p style={{ fontSize: 12.5, color: 'rgba(200,168,75,0.85)', lineHeight: 1.6, marginTop: 8, fontStyle: 'italic', borderTop: '1px solid rgba(239,68,68,0.12)', paddingTop: 8 }}>{t.shadowNoteLabel}{personalized.shadowNote}</p>
              )}
            </div>
          )}
        </Tome>

        {/* 부가 성향 */}
        <Tome label={t.secondaryTitle} accent="gold">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
            <p style={{ fontSize: 18, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>{secondaryName}</p>
            {lang === 'ko' && secondaryDetail?.nameEn && (
              <p style={{ fontSize: 12, fontWeight: 600, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.12em' }}>{secondaryDetail.nameEn}</p>
            )}
          </div>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.74)', lineHeight: 1.75 }}>
            {personalized?.lowSignal ? (secondaryDetail?.tagline ?? secondary.note) : (secondaryDetail?.shortDesc ?? secondary.note)}
          </p>
          {personalized?.secondaryWhy && (
            <p style={{ fontSize: 13.5, color: 'rgba(226,192,100,0.85)', lineHeight: 1.65, marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(200,168,75,0.15)' }}>
              {personalized.secondaryWhy}
            </p>
          )}
          {/* 1·2위가 거의 붙어 있으면 두 원형을 함께 읽도록 안내 (미리보기 제외) */}
          {!previewId && isCloseCall(result) && (
            <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.8)', lineHeight: 1.65, marginTop: 10, padding: '10px 12px', borderRadius: 10, background: 'rgba(200,168,75,0.08)', border: '1px solid rgba(200,168,75,0.25)' }}>
              {isExactTie(result) ? t.tieNote(primaryName, secondaryName) : personalized?.lowSignal ? t.closeNoteLow(primaryName, secondaryName) : t.closeNote(primaryName, secondaryName)}
            </p>
          )}
        </Tome>

        {/* HEXACO 요인 */}
        <Tome label={t.factorsTitle} accent="gold">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {factors.map(f => {
              const raw = scores.raw[f]
              const dir = scores.direction[f]
              const pct = ((raw - 1) / 4) * 100
              // 낮은 점수는 결점이 아니라 방향의 차이 — 빨간색 대신 은청색
              const barColor = dir === 1
                ? 'linear-gradient(90deg, #a8781f, #e2c064)'
                : dir === -1 ? 'linear-gradient(90deg, #5d6f94, #93a6cc)'
                : 'rgba(160,160,180,0.45)'
              return (
                <div key={f}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.86)', fontWeight: 600 }}>{texts.factorLabel[f]}</span>
                    <span style={{ fontSize: 13.5, color: 'rgba(226,192,100,0.9)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{raw.toFixed(1)}<span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 400 }}> / 5</span></span>
                  </div>
                  <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.08)' }}>
                    <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: barColor, transition: 'width 0.7s ease' }} />
                  </div>
                  {personalized?.factorLines[f] && (
                    <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.74)', lineHeight: 1.6, marginTop: 5 }}>{personalized.factorLines[f]}</p>
                  )}
                </div>
              )
            })}
          </div>
          <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.62)', lineHeight: 1.65, marginTop: 16, paddingTop: 12, borderTop: '1px solid rgba(200,168,75,0.15)' }}>
            {t.scoreNote}
          </p>
          <Link href={paths.factors} onClick={saveResultReturn} style={{ display: 'inline-block', marginTop: 10, padding: '6px 0', fontSize: 14, fontWeight: 700, color: 'rgba(226,192,100,0.95)', textDecoration: 'underline', textUnderlineOffset: 4 }}>{t.factorsLink}</Link>
        </Tome>

        {/* 실천 팁 */}
        {personalized?.practicalTip && (
          <Tome label={t.tipTitle} accent="gold">
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.65)', lineHeight: 1.85 }}>
              {personalized.practicalTip}
            </p>
          </Tome>
        )}

        {/* 만족도 — 이 기기에서 실제로 끝낸 검사일 때만 (미리보기·결과 링크·관리자 시뮬레이션 제외) */}
        {testId && !previewId && !isAdminSim() && (
          <Tome label={t.feedbackTitle} accent="gold">
            <ResultFeedback testId={testId} lang={lang} />
          </Tome>
        )}

        {/* 진로 리포트 견본 (한국어) — 가짜 흐림 대신 가상 인물의 실제 리포트 일부 + 상품·가격 (2026-11-24) */}
        {career ? (
          <div id="sealed-chapters" style={{ scrollMarginTop: 16, borderRadius: 16, border: '1px solid rgba(200,168,75,0.25)', background: 'rgba(8,6,14,0.97)', padding: '22px 16px 20px', marginBottom: 16 }}>
            <CareerPreview data={career} mode="result" id="result-career" onEvent={e => {
              if (previewId) return
              // 결과 링크(?r=) 복원은 집계하지 않음 — 상품 고르기(CTA)는 그대로 동작
              if (e.type === 'concern') { if (!restoreCode) trackHexaco('hexaco_concern_select', { concern: e.concern }).catch(() => {}) }
              else if (e.type === 'sample') { if (!restoreCode) trackHexaco('hexaco_sample_view', { stage: e.stage, plan: e.plan }).catch(() => {}) }
              else {
                // 마지막으로 고른 상품을 기억 — 결과 화면으로 돌아와도 그 상품에서 시작 (2026-12-10)
                saveCareerPick(e.stage, e.plan)
                onUnlockClick('sample')
              }
            }} />
          </div>
        ) : (
        /* 봉인된 챕터 — 티저 (영어판: 원형 심화 리포트 출시 알림) */
        <div id="sealed-chapters" style={{ scrollMarginTop: 16,
          borderRadius: 16, overflow: 'hidden',
          border: '1px solid rgba(200,168,75,0.25)',
          background: 'rgba(8,6,14,0.97)',
          marginBottom: 16,
          boxShadow: '0 0 40px rgba(200,168,75,0.07)',
        }}>
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid rgba(200,168,75,0.15)',
            background: 'linear-gradient(to bottom, rgba(200,168,75,0.07), transparent)',
            textAlign: 'center',
          }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: 4 }}>⬡ &nbsp; {t.sealedEyebrow}</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'rgba(255,255,255,0.85)' }}>{t.sealedTitle(primaryName)}</p>
            <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.66)', marginTop: 4, lineHeight: 1.6 }}>
              {t.sealedDesc}
            </p>
          </div>

          <div style={{ padding: '14px 18px 18px' }}>
            {CHAPTER_TEASERS.map((item, i) => (
              <div key={i} style={{ position: 'relative', marginBottom: 10, borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(200,168,75,0.12)', background: 'rgba(255,255,255,0.02)' }}>
                {/* 챕터 헤더 — 공개 */}
                <div style={{ padding: '10px 14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 15, color: 'rgba(200,168,75,0.85)', flexShrink: 0 }}>{item.rune}</span>
                  <p style={{ fontSize: 13.5, fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>{item.title}</p>
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: 'rgba(200,168,75,0.85)' }}>⬡</span>
                </div>
                {/* 티저 첫 줄 — 살짝 보임 */}
                <div style={{ padding: '6px 14px', position: 'relative' }}>
                  <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.74)', lineHeight: 1.65, marginBottom: 2 }}>
                    {item.teaser}
                  </p>
                  {/* 하단 fade-out blur */}
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 28, background: 'linear-gradient(transparent, rgba(8,6,14,0.92))' }} />
                </div>
                {/* blur 처리된 나머지 내용 */}
                <div style={{ padding: '0 14px 12px', filter: 'blur(4px)', userSelect: 'none', pointerEvents: 'none' }}>
                  <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 }}>
                    {'█'.repeat(18)} {'█'.repeat(12)}<br />{'█'.repeat(22)} {'█'.repeat(8)}
                  </p>
                </div>
              </div>
            ))}

            <GoldDivider style={{ marginTop: 14, marginBottom: 14 }} />

            {!unlocking ? (
              <button
                onClick={() => { onUnlockClick('chapter'); if (t.buyHref) router.push(t.buyHref); else setUnlocking(true) }}
                style={{
                  width: '100%', padding: '14px', borderRadius: 12, border: 'none', cursor: 'pointer',
                  background: 'linear-gradient(135deg, #92680a, #c8a030, #92680a)',
                  color: '#1a1000', fontSize: 14, fontWeight: 800, letterSpacing: '0.03em',
                  boxShadow: '0 0 30px rgba(200,168,75,0.3)',
                }}
              >
                {t.notifyCta}
              </button>
            ) : (
              <div>
                <p style={{ fontSize: 15, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginBottom: 4 }}>{t.preparingTitle}</p>
                <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.7)', lineHeight: 1.6, marginBottom: 12 }}>
                  {t.preparingBody}
                </p>
                <WaitlistForm source="report" archetypeId={primary.id} lang={lang} />
              </div>
            )}
          </div>
        </div>
        )}

        {/* 공유 + 결과 링크 + 다시하기 */}
        {!previewId && (
          <>
            <button
              onClick={() => shareCompareLink(primaryName)}
              style={{ width: '100%', padding: '15px', borderRadius: 12, cursor: 'pointer', border: 'none', background: 'linear-gradient(135deg, #a8781f 0%, #e2c064 50%, #a8781f 100%)', color: '#1a1206', fontSize: 15.5, fontWeight: 800 }}
            >
              {t.compare}
            </button>
            <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, margin: '8px 2px 14px', textAlign: 'center' }}>{t.compareNote}</p>
          </>
        )}
        <button
          onClick={() => saveCard(primary.id, primaryName)}
          style={{ width: '100%', padding: '14px', borderRadius: 12, cursor: 'pointer', marginBottom: 10, background: 'rgba(200,168,75,0.1)', border: '1px solid rgba(200,168,75,0.45)', color: '#e2c064', fontSize: 15, fontWeight: 700 }}
        >
          {t.saveCard}
        </button>
        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
          <button
            onClick={() => shareArchetype(primary.id, primaryName, primaryDetail?.tagline)}
            style={{ flex: 1, padding: '13px', borderRadius: 12, cursor: 'pointer', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,168,75,0.2)', color: 'rgba(200,168,75,0.85)', fontSize: 15, fontWeight: 600 }}
          >
            {t.share}
          </button>
          {!previewId && (
            <button
              onClick={copyMyResultLink}
              style={{ flex: 1, padding: '13px', borderRadius: 12, cursor: 'pointer', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,168,75,0.2)', color: 'rgba(200,168,75,0.85)', fontSize: 15, fontWeight: 600 }}
            >
              {t.copyLink}
            </button>
          )}
        </div>
        <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, marginBottom: 14, textAlign: 'center' }}>
          {t.shareNote}
        </p>
        {testId && (
          <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginBottom: 14, lineHeight: 1.6 }}>
            {t.testNo} <button
              onClick={async () => { if (await copyText(testId, t.testNo)) flash(t.flashTestNo) }}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'rgba(226,192,100,0.8)', fontFamily: 'monospace', fontSize: 12.5, textDecoration: 'underline' }}
            >{testId.slice(0, 8)}</button>
            <br />{t.deleteNote(<a href={paths.privacy} style={{ color: 'rgba(226,192,100,0.8)' }}>{t.privacy}</a>)}
          </p>
        )}
        <div style={{ display: 'flex' }}>
          <button
            onClick={() => {
              sessionStorage.removeItem(answersKey)
              sessionStorage.removeItem(STORAGE[lang].completed)
              router.push(paths.test + '?start=1')
            }}
            style={{ flex: 1, padding: '13px', borderRadius: 12, cursor: 'pointer', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.66)', fontSize: 15, fontWeight: 600 }}
          >
            {t.retake}
          </button>
        </div>
        <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, textAlign: 'center', marginTop: 10 }}>{t.retakeNote}</p>

      </div>
    </main>
    </>
  )
}
