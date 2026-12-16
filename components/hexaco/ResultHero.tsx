'use client'

import { useEffect, useRef, useState, useSyncExternalStore, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { scoreHexaco, HexacoResult } from '@/lib/scoring-hexaco'
import { saveHexacoResult, trackHexaco } from '@/lib/analytics'
import { decodeHexacoAnswers } from '@/lib/hexaco-encoding'
import { CONTENT, HEXACO_VERSION_BY_LANG, PATHS, STORAGE, type Lang } from '@/lib/i18n'
import { getPracticalTipBasis, isCloseCall, isExactTie, isLowSignal, personalizeResult } from '@/lib/personalize-result'
import { COMPARE_PENDING_KEY, decodeCompareCode } from '@/lib/compare'
import { PICK_KEY, parseCareerPick } from '@/lib/career/pick'
import { PLAN_INFO, STAGE_LABEL } from '@/lib/career/products'
import { scrollToSaved, setReportFocus, takeResultReturn } from '@/lib/result-return'
import CharacterProfile from '@/components/hexaco/CharacterProfile'
import { saveArchetypeCard, shareCompare, shareLink, isDone } from '@/components/hexaco/result-share'

// 결과 첫 화면(각성 로딩 → 원형 히어로) — 한국어(/hexaco-result)·영어(/en/result) 공용
const KO = {
  loading: ['응답 패턴을 분석하는 중...', '원형과의 거리를 계산하는 중...', '당신의 원형이 깨어나고 있습니다...', '가장 가까운 원형을 고르는 중...'],
  yourArchetype: '나와 가장 가까운 원형',
  yourArchetypeLow: '응답과 가장 가까운 원형 · 여섯 요인 모두 중간',
  closeTo: (name: string) => `거의 같은 거리에 ${name}도 있어요`,
  // 1·2위가 똑같은 거리 — 맨 위 이름은 동률 규칙으로 고른 하나일 뿐임을 이름 바로 아래에서 알림 (2026-12-16)
  tieWith: (name: string) => `여러 원형이 똑같이 가까워요. ${name}${hasBatchim(name) ? '은' : '는'} 그중 하나예요.`,
  shareTitle: (name: string) => `나는 ${name}`,
  flashShare: '공유 링크를 복사했습니다',
  flashCardSaved: '카드 이미지를 저장했습니다',
  flashCardFail: '이미지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요',
  flashCompare: '비교 링크를 복사했습니다 — 친구에게 보내 보세요',
  flashNoLink: '결과 링크를 만들 수 없습니다',
  shareLabel: '원형 공유하기',
  compareLabel: '친구와 비교하기',
}

// 영어 문구는 한국어와 같은 키를 가져야 함 (빠지면 타입 오류)
const T: Record<Lang, typeof KO> = {
  ko: KO,
  en: {
    loading: ['Analyzing your answer patterns...', 'Measuring the distance to each archetype...', 'Your archetype is waking up...', 'Picking your closest archetype...'],
    yourArchetype: 'Your closest archetype',
    yourArchetypeLow: 'Closest to your answers · all six factors mid-range',
    closeTo: (name: string) => `${name} is almost as close`,   // 문장 첫머리라 The 그대로
    tieWith: (name: string) => `Several archetypes are exactly as close. ${name} is one of them.`,
    shareTitle: (name: string) => `I got ${name}. What are you?`,
    flashShare: 'Share link copied',
    flashCardSaved: 'Card image saved',
    flashCardFail: 'Couldn’t load the image. Please try again in a moment',
    flashCompare: 'Comparison link copied — send it to a friend',
    flashNoLink: 'Couldn’t create your result link',
    shareLabel: 'Share my archetype',
    compareLabel: 'Compare with a friend',
  },
}

const hasBatchim = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 }
// 같은 응답으로 이미 한 번 본 결과면 각성 로딩을 다시 보여 주지 않음 (안내 페이지에서 돌아올 때 "다시 분석"처럼 보이지 않게)
const AWAKENED_KEY = 'ct_awakened'

// 이 탭에 저장된 값 읽기 (서버 렌더에서는 null)
const noSubscribe = () => () => {}
function useSessionValue(key: string): string | null {
  return useSyncExternalStore(noSubscribe, () => { try { return sessionStorage.getItem(key) } catch { return null } }, () => null)
}

// ── 각성 로딩 화면 ────────────────────────────────────────────────────────────
function AwakeningScreen({ onDone, messages }: { onDone: () => void; messages: string[] }) {
  const [pct, setPct] = useState(0)
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const start = performance.now()
    const duration = 2400
    let raf: number
    function tick(now: number) {
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      setPct(Math.round(eased * 100))
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        setPhase(1)
        setTimeout(onDone, 600)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  const msg = messages[pct >= 90 ? 3 : pct >= 60 ? 2 : pct >= 30 ? 1 : 0]

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: '#080610',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      opacity: phase === 1 ? 0 : 1,
      transition: phase === 1 ? 'opacity 0.5s ease' : undefined,
    }}>
      <div style={{
        position: 'absolute', top: '30%', left: '50%', transform: 'translate(-50%, -50%)',
        width: 500, height: 400, pointerEvents: 'none',
        background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 65%)',
        filter: 'blur(2px)',
      }} />
      <div style={{ fontSize: 48, color: 'rgba(200,168,75,0.85)', marginBottom: 32, animation: 'spin 8s linear infinite' }}>⬡</div>
      <div style={{ fontSize: 72, fontWeight: 900, color: '#fff', letterSpacing: '-0.05em', lineHeight: 1, marginBottom: 20, fontVariantNumeric: 'tabular-nums' }}>
        {pct}<span style={{ fontSize: 28, color: 'rgba(200,168,75,0.85)', marginLeft: 4 }}>%</span>
      </div>
      <div style={{ width: 200, height: 2, background: 'rgba(255,255,255,0.06)', borderRadius: 99, marginBottom: 24 }}>
        <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: 'linear-gradient(90deg, #7c3aed, #c8a030)', transition: 'width 0.05s linear', boxShadow: '0 0 8px rgba(200,168,75,0.4)' }} />
      </div>
      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.05em', minHeight: 20 }}>{msg}</p>
    </div>
  )
}

// ── 메인 ─────────────────────────────────────────────────────────────────────
export default function ResultHero({ lang }: { lang: Lang }) {
  return (
    <Suspense fallback={
      <main style={{ minHeight: '100svh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid rgba(200,168,75,0.2)', borderTopColor: 'rgba(200,168,75,0.7)', animation: 'spin 0.8s linear infinite' }} />
      </main>
    }>
      <ResultHeroInner lang={lang} />
    </Suspense>
  )
}

function ResultHeroInner({ lang }: { lang: Lang }) {
  const t = T[lang]
  const archetypes = CONTENT[lang].archetypes
  const paths = PATHS[lang]
  const answersKey = STORAGE[lang].answers
  const router = useRouter()
  const searchParams = useSearchParams()
  const previewId = searchParams.get('preview')
  const restoreCode = searchParams.get('r')
  const [result, setResult] = useState<HexacoResult | null>(null)
  const [answers, setAnswers] = useState<Record<string, number> | undefined>(undefined)
  const [saved, setSaved] = useState(false)
  const [toast, setToast] = useState('')
  const [awakening, setAwakening] = useState(!previewId && !restoreCode)
  const returnY = useRef<number | null>(null)
  // 각성 로딩을 보일지는 화면을 열 때 한 번만 정함 (저장 상태가 바뀌어 아래 효과가 다시 돌아도 바뀌지 않게)
  const awakeDecided = useRef(false)

  // 다음 행동 — 친구가 보낸 비교 링크로 검사했으면 그 비교, 아니면 검사 전에 고른 진로 리포트(한국어) (미리보기 제외)
  // 초대가 있으면 상품 선택은 화면에서만 뒤로 미루고 저장값은 그대로 둔다
  const pendingCode = useSessionValue(COMPARE_PENDING_KEY)
  const pickRaw = useSessionValue(PICK_KEY)
  const invite = !previewId && decodeCompareCode(pendingCode) ? `${paths.compare}?f=${pendingCode}` : undefined
  const p = !previewId && !invite && lang === 'ko' ? parseCareerPick(pickRaw) : null
  const pick = p ? { label: `${STAGE_LABEL[p.stage]} · ${PLAN_INFO[p.plan].name}`, href: `/career?stage=${p.stage}&plan=${p.plan}` } : undefined

  // 안내 페이지에서 돌아왔으면 읽던 위치로
  useEffect(() => {
    if (result && returnY.current != null) { scrollToSaved(returnY.current); returnY.current = null }
  }, [result])

  useEffect(() => {
    if (previewId && archetypes[previewId]) {
      const detail = archetypes[previewId]
      const mockResult: HexacoResult = {
        primary: { id: previewId, name: detail.name, profile: { H:0,E:0,X:0,A:0,C:0,O:0 }, note: detail.tagline ?? '' },
        secondary: { id: 'sage', name: archetypes.sage.name, profile: { H:0,E:0,X:0,A:0,C:0,O:0 }, note: '' },
        primaryDistance: 0, secondaryDistance: 0,
        scores: { raw: { H:3.5,E:3.0,X:3.2,A:3.4,C:3.6,O:3.8 }, direction: { H:1,E:0,X:0,A:1,C:1,O:1 } },
      }
      setResult(mockResult)
      return
    }
    // 결과 링크(?r=)로 들어오면 복원만 하고 DB 저장·집계는 하지 않음
    const restored = restoreCode ? decodeHexacoAnswers(restoreCode) : null
    if (restoreCode && !restored) { router.replace(paths.test); return }
    if (restored) {
      returnY.current = takeResultReturn()
      sessionStorage.setItem(answersKey, JSON.stringify(restored))
      setAnswers(restored)
      setResult(scoreHexaco(restored))
      return
    }
    const raw = sessionStorage.getItem(answersKey)
    if (!raw) { router.replace(paths.test); return }
    try {
      const answers = JSON.parse(raw) as Record<string, number>
      const r = scoreHexaco(answers)
      if (!awakeDecided.current) {
        awakeDecided.current = true
        const back = takeResultReturn()
        if (back != null || sessionStorage.getItem(AWAKENED_KEY) === raw) setAwakening(false)
        else sessionStorage.setItem(AWAKENED_KEY, raw)
        returnY.current = back
      }
      setAnswers(answers)
      setResult(r)
      if (!saved) {
        setSaved(true)
        saveHexacoResult(answers, HEXACO_VERSION_BY_LANG[lang])
          .then(() => trackHexaco('hexaco_result_view', { archetype_primary: r.primary.id }))
          .catch(() => {})
      }
    } catch {
      router.replace(paths.test)
    }
  }, [router, saved, previewId, restoreCode, archetypes, paths, answersKey, lang])

  if (!result) {
    return (
      <main style={{ minHeight: '100svh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid rgba(200,168,75,0.2)', borderTopColor: 'rgba(200,168,75,0.7)', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ fontSize: 12, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.1em' }}>READING THE TOME...</p>
      </main>
    )
  }

  const { primary } = result
  const detail = archetypes[primary.id]
  const previewSuffix = previewId ? `?preview=${previewId}` : restoreCode ? `?r=${restoreCode}` : ''

  // 집계는 이 기기에서 방금 끝낸 검사만 — 미리보기·결과 링크(?r=) 복원은 세지 않음
  const counted = !previewId && !restoreCode

  function goToReport(from: 'cta' | 'why' = 'cta') {
    if (counted) trackHexaco('hexaco_report_click', { archetype_primary: primary.id, from }).catch(() => {})
    if (from === 'why') setReportFocus('why')
    router.push(paths.report + previewSuffix)
  }

  function flash(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 2200)
  }

  const name = detail?.name ?? primary.name

  // 누른 순간은 *_attempt, 실제로 보내거나 저장했을 때만 완료 이벤트 — 취소·실패는 완료로 세지 않음 (2026-12-16)
  async function share() {
    const meta = { archetype_primary: primary.id, from: 'profile' }
    if (counted) trackHexaco('hexaco_share_attempt', meta).catch(() => {})
    const r = await shareLink(`${window.location.origin}${paths.share(primary.id)}`, t.shareTitle(name), detail?.tagline ?? name, t.shareLabel)
    if (counted && isDone(r)) trackHexaco('hexaco_share', { ...meta, method: r }).catch(() => {})
    if (r === 'copied') flash(t.flashShare)
  }

  async function saveCard() {
    const meta = { archetype_primary: primary.id, from: 'profile' }
    if (counted) trackHexaco('hexaco_card_attempt', meta).catch(() => {})
    const r = await saveArchetypeCard(lang, primary.id, t.shareTitle(name))
    if (counted && isDone(r)) trackHexaco('hexaco_card_save', { ...meta, method: r }).catch(() => {})
    if (r === 'saved') flash(t.flashCardSaved)
    else if (r === 'failed') flash(t.flashCardFail)
  }

  async function compare() {
    const meta = { archetype_primary: primary.id, from: 'profile' }
    if (counted) trackHexaco('hexaco_compare_attempt', meta).catch(() => {})
    const r = await shareCompare(result!, paths.compare, t.shareTitle(name), t.compareLabel)
    if (counted && isDone(r)) trackHexaco('hexaco_compare_create', { ...meta, method: r }).catch(() => {})
    if (r === 'nolink') flash(t.flashNoLink)
    else if (r === 'copied') flash(t.flashCompare)
  }

  return (
    <>
      {awakening && <AwakeningScreen messages={t.loading} onDone={() => setAwakening(false)} />}
      {toast && (
        <div role="status" style={{
          position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)', zIndex: 60,
          maxWidth: 'calc(100% - 32px)', padding: '10px 16px', borderRadius: 12, fontSize: 15, textAlign: 'center',
          background: 'rgba(20,16,30,0.96)', border: '1px solid rgba(200,168,75,0.35)', color: '#fff',
        }}>{toast}</div>
      )}
      <CharacterProfile
        lang={lang}
        result={result}
        detail={detail}
        // 미리보기(?preview=)는 가짜 점수라 내 응답 칸을 숨김
        personalized={previewId ? null : personalizeResult(result, CONTENT[lang].personalize, answers)}
        factorLabel={CONTENT[lang].personalize.factorLabel}
        eyebrow={isLowSignal(result) ? t.yourArchetypeLow : t.yourArchetype}
        // 1·2위가 똑같으면 동률 안내, 거의 붙어 있으면 두 번째 원형도 함께 알림 (미리보기 제외)
        closeNote={previewId || !isCloseCall(result) ? undefined : isExactTie(result) ? t.tieWith(name) : t.closeTo(archetypes[result.secondary.id]?.name ?? result.secondary.name)}
        tipBasis={previewId ? undefined : getPracticalTipBasis(result)}
        invite={invite}
        pick={pick}
        onWhy={() => goToReport('why')}
        onCta={() => goToReport('cta')}
        onShare={share}
        onSaveCard={saveCard}
        onCompare={previewId ? undefined : compare}
      />
    </>
  )
}
