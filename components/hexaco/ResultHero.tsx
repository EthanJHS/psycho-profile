'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { scoreHexaco, HexacoResult } from '@/lib/scoring-hexaco'
import { saveHexacoResult, trackHexaco } from '@/lib/analytics'
import { decodeHexacoAnswers } from '@/lib/hexaco-encoding'
import { CONTENT, HEXACO_VERSION_BY_LANG, PATHS, STORAGE, type Lang } from '@/lib/i18n'
import { isCloseCall, isExactTie, isLowSignal, getDistinguishingTraits } from '@/lib/personalize-result'

// 결과 첫 화면(각성 로딩 → 원형 히어로) — 한국어(/hexaco-result)·영어(/en/result) 공용
const KO = {
  loading: ['응답 패턴을 분석하는 중...', '원형과의 거리를 계산하는 중...', '당신의 원형이 깨어나고 있습니다...', '가장 가까운 원형을 고르는 중...'],
  yourArchetype: '나와 가장 가까운 원형',
  yourArchetypeLow: '응답과 가장 가까운 원형 · 여섯 요인 모두 중간',
  closeTo: (name: string) => `거의 같은 거리에 ${name}도 있어요`,
  tieWith: (name: string) => `${name}도 똑같은 거리예요 · 같은 거리의 원형이 더 있을 수 있어요`,
  cta: '원형에 대해 자세히 알아보기 →',
  standout: '내 응답에서 두드러진 점',
}

// 영어 문구는 한국어와 같은 키를 가져야 함 (빠지면 타입 오류)
const T: Record<Lang, typeof KO> = {
  ko: KO,
  en: {
    loading: ['Analyzing your answer patterns...', 'Measuring the distance to each archetype...', 'Your archetype is waking up...', 'Picking your closest archetype...'],
    yourArchetype: 'Your closest archetype',
    yourArchetypeLow: 'Closest to your answers · all six factors mid-range',
    closeTo: (name: string) => `${name} is almost as close`,   // 문장 첫머리라 The 그대로
    tieWith: (name: string) => `${name} is exactly as close · other archetypes may be too`,
    cta: 'Explore your archetype →',
    standout: 'What stood out in your answers',
  },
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

// ── 풀스크린 히어로 ──────────────────────────────────────────────────────────
// 첫 화면에서 클릭 없이 "맞네"가 먼저 오게 — 원형의 일상 대사와 내 응답에서 두드러진 점 2개 (2026-11-27)
function ArchetypeHero({ id, name, nameEn, tagline, daily, standout, standoutLabel, eyebrow, cta, onCta, closeNote }: {
  id: string; name: string; nameEn?: string; tagline?: string; daily?: string; standout: string[]; standoutLabel: string
  eyebrow: string; cta: string; onCta: () => void; closeNote?: string
}) {
  const [visible, setVisible] = useState(true)
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100svh', overflow: 'hidden' }}>
      {visible && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/archetypes/w/${id}.webp`}
          alt={name}
          onError={() => setVisible(false)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
        />
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(8,6,14,0.35) 0%, transparent 30%, transparent 50%, rgba(8,6,14,0.96) 90%)' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(8,6,14,0.5) 0%, transparent 20%)' }} />

      <div style={{ position: 'absolute', top: 24, left: 0, right: 0, textAlign: 'center' }}>
        <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.2em', color: 'rgba(200,168,75,0.85)', textTransform: 'uppercase' }}>{eyebrow}</p>
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 24px 40px', textAlign: 'center' }}>
        <p style={{ fontSize: 42, fontWeight: 900, color: '#fff', letterSpacing: '-0.04em', lineHeight: 1.1, marginBottom: 6 }}>{name}</p>
        {nameEn && (
          <p style={{ fontSize: 11, fontWeight: 700, color: 'rgba(200,168,75,0.85)', letterSpacing: '0.2em', marginBottom: 14 }}>{nameEn}</p>
        )}
        {daily ? (
          // 대사는 원형 데이터에 따옴표까지 들어 있음
          <p style={{ fontSize: 18, fontWeight: 700, color: '#fff', lineHeight: 1.5, marginBottom: 16, marginTop: nameEn ? 0 : 12, textWrap: 'balance', textShadow: '0 2px 12px rgba(8,6,14,0.8)' }}>{daily}</p>
        ) : tagline && (
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', fontStyle: 'italic', lineHeight: 1.55, marginBottom: 16, marginTop: nameEn ? 0 : 12 }}>&ldquo;{tagline}&rdquo;</p>
        )}
        {standout.length > 0 && (
          <div style={{ marginBottom: closeNote ? 12 : 26 }}>
            <p style={{ fontSize: 11.5, fontWeight: 700, color: 'rgba(226,192,100,0.9)', letterSpacing: '0.08em', marginBottom: 8 }}>{standoutLabel}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
              {standout.map(s => (
                <span key={s} style={{ fontSize: 13.5, color: '#efe6d2', padding: '6px 12px', borderRadius: 999, border: '1px solid rgba(226,192,100,0.45)', background: 'rgba(8,6,14,0.55)', lineHeight: 1.35 }}>{s}</span>
              ))}
            </div>
          </div>
        )}
        {closeNote && (
          <p style={{ fontSize: 13.5, color: 'rgba(226,192,100,0.9)', lineHeight: 1.55, marginBottom: 24 }}>{closeNote}</p>
        )}
        <button
          onClick={onCta}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '14px 32px', borderRadius: 14, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
            color: '#fff', fontSize: 15, fontWeight: 700, letterSpacing: '0.02em',
            boxShadow: '0 0 40px rgba(139,92,246,0.45)',
          }}
        >
          {cta}
        </button>
      </div>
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
  const [saved, setSaved] = useState(false)
  const [awakening, setAwakening] = useState(!previewId && !restoreCode)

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
      sessionStorage.setItem(answersKey, JSON.stringify(restored))
      setResult(scoreHexaco(restored))
      return
    }
    const raw = sessionStorage.getItem(answersKey)
    if (!raw) { router.replace(paths.test); return }
    try {
      const answers = JSON.parse(raw) as Record<string, number>
      const r = scoreHexaco(answers)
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

  function goToReport() {
    if (!previewId && !restoreCode) trackHexaco('hexaco_report_click', { archetype_primary: primary.id }).catch(() => {})
    router.push(paths.report + previewSuffix)
  }

  return (
    <>
      {awakening && <AwakeningScreen messages={t.loading} onDone={() => setAwakening(false)} />}
      <main>
        <ArchetypeHero
          id={primary.id}
          name={detail?.name ?? primary.name}
          // 영어판은 이름 자체가 영문이라 보조 표기를 생략
          nameEn={lang === 'ko' ? detail?.nameEn : undefined}
          tagline={detail?.tagline}
          daily={detail?.daily}
          // 중간이 아닌 요인 중 가장 치우친 2개 (모두 중간이면 비워 둠 — 억지로 뽑지 않음)
          standout={previewId ? [] : getDistinguishingTraits(result, CONTENT[lang].personalize).slice(0, 2)}
          standoutLabel={t.standout}
          eyebrow={isLowSignal(result) ? t.yourArchetypeLow : t.yourArchetype}
          cta={t.cta}
          onCta={goToReport}
          // 1·2위가 거의 붙어 있으면 두 번째 원형도 함께 알림 (미리보기 제외)
          closeNote={!previewId && isCloseCall(result) ? (isExactTie(result) ? t.tieWith : t.closeTo)(archetypes[result.secondary.id]?.name ?? result.secondary.name) : undefined}
        />
      </main>
    </>
  )
}
