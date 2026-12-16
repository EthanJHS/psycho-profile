'use client'

import { useState } from 'react'
import type { HexacoFactor, HexacoResult } from '@/lib/scoring-hexaco'
import { HIGH_THRESHOLD, LOW_THRESHOLD } from '@/lib/scoring-hexaco'
import type { PersonalizedResult, TipBasis } from '@/lib/personalize-result'
import type { ArchetypeDetail } from '@/lib/archetypes-hexaco'
import { PATHS, type Lang } from '@/lib/i18n'
import { FACTOR_GUIDE } from '@/lib/factor-guide'
import { saveResultReturn } from '@/lib/result-return'
import Link from 'next/link'
import { GOLD_BRIGHT, GOLD_BUTTON, GOLD_SOFT, INK, MUTED, FAINT, TEXT } from '@/lib/theme'

// 결과 첫 화면 — 원형 캐릭터 프로필 (2026-12-15)
// 원형 공통 내용(이름·대사·한 줄 요약·키워드·빛과 그림자)과 내 응답으로 계산한 내용(6요인 위치·두드러진 점·성장의 열쇠)을
// 칸을 나눠 보여 준다. 같은 원형이라도 점수가 다르면 아래쪽 "내 응답" 칸이 달라진다.
// 점수는 1~5 평균을 위치로만 보여 준다 — 백분위·등급·능력 점수처럼 보이지 않게 숫자와 높낮이 색을 쓰지 않는다.

const FACTORS: HexacoFactor[] = ['H', 'E', 'X', 'A', 'C', 'O']

const KO = {
  keywords: '키워드',
  mineTitle: '내 응답으로 본 6가지 성향',
  mineNote: '같은 원형이라도 응답에 따라 이 칸은 달라져요.',
  midBand: '중간 범위',
  leansTo: (pole: string) => `${pole} 쪽`,
  // 화면 낭독용 — 점이 가운데에서 얼마나 떨어졌는지 (1.25 이상 = 많이)
  howFar: (far: boolean): string => (far ? '가운데에서 많이 기울어짐' : '가운데에서 조금 기울어짐'),
  graphNote: '가운데 띠는 중간 범위예요. 어느 쪽이 더 좋다는 뜻은 없고, 다른 사람과 비교한 순위도 아니에요.',
  factorsLink: '6가지 요인이 각각 무엇인지 보기 →',
  standout: '내 응답에서 두드러진 점',
  lowSignal: '이번 응답은 여섯 요인이 모두 중간 범위라, 두드러진 특징을 따로 고르지 않았어요.',
  skew: '48문항 대부분에 같은 답을 골라, 응답 습관이 위치에 크게 반영됐을 수 있어요.',
  commonTitle: '원형 소개',
  commonNote: '같은 원형이 나온 모든 사람에게 똑같이 보이는 내용이에요.',
  commonNoteLow: '응답과 가장 가까운 원형의 일반 소개예요. 내 강점이나 약점을 확인한 결과는 아니에요.',
  light: '빛의 면',
  shadow: '그림자의 면',
  mineTag: '내 응답 기준',
  growth: '성장의 열쇠',
  // 실천 팁을 고른 실제 규칙(조합 우선 → 가장 치우친 요인)과 같은 요인을 적는다 (2026-12-16)
  growthNote: '이번 응답에서 눈에 띈 성향을 바탕으로 고른 제안이에요.',
  growthNoteFor: (parts: string[]): string => `이번 응답에서 눈에 띈 ${joinKo(parts)}${eulReul(parts[parts.length - 1])} 바탕으로 고른 제안이에요.`,
  basisPart: (label: string, pole: string): string => `${label}(${pole} 쪽)`,
  cueLabel: '내 응답에서',
  why: (name: string): string => `왜 ${name}일까? →`,
  inviteCta: '보내 준 친구와 비교 결과 보기 →',
  inviteNote: '친구가 보낸 비교 링크로 검사를 시작했어요.',
  pickCta: (label: string): string => `${label} 이어 보기 →`,
  pickNote: '검사 전에 고른 진로 리포트',
  compareAgain: '다른 친구 초대하기',
  growthNoteLow: '여섯 요인이 모두 중간이라, 특정 성향을 전제하지 않는 방법을 골랐어요.',
  cta: '상세 결과 보기 →',
  ctaNote: '왜 이 원형인지 · 요인별 해석 · 두 번째로 가까운 원형',
  share: '원형 공유하기',
  saveCard: '원형 카드 저장',
  compare: '친구와 비교하기',
  shareNote: '원형 카드와 공유 링크에는 원형 소개(이름·한 줄 요약·키워드)만, 비교 링크에는 원형과 6요인 점수만 담겨요. 48개 응답과 이 화면의 내 응답 칸은 담기지 않아요.',
}

// 영어 문구는 한국어와 같은 키를 가져야 함 (빠지면 타입 오류)
const T: Record<Lang, typeof KO> = {
  ko: KO,
  en: {
    keywords: 'Keywords',
    mineTitle: 'Your six tendencies, from your answers',
    mineNote: 'Even within the same archetype, this part changes with your answers.',
    midBand: 'Middle range',
    leansTo: (pole: string) => `Leans to “${pole}”`,
    howFar: (far: boolean) => (far ? 'well away from the middle' : 'a little away from the middle'),
    graphNote: 'The middle band is the mid range. Neither side is better, and this isn’t a ranking against other people.',
    factorsLink: 'What each of the six factors means →',
    standout: 'What stood out in your answers',
    lowSignal: 'All six factors came out in the middle range this time, so no single trait was picked out.',
    skew: 'You chose the same answer for most of the 48 questions, so answering habits may have shaped these positions a lot.',
    commonTitle: 'About this archetype',
    commonNote: 'Everyone with this archetype sees this same introduction.',
    commonNoteLow: 'A general introduction to the archetype closest to your answers — not a confirmed strength or weakness.',
    light: 'Light side',
    shadow: 'Shadow side',
    mineTag: 'From your answers',
    growth: 'Key to growth',
    growthNote: 'Picked from the tendencies that stood out in your answers this time.',
    growthNoteFor: (parts: string[]) => `Picked from what stood out in your answers this time: ${parts.join(' and ')}.`,
    basisPart: (label: string, pole: string) => `${label} (toward “${pole}”)`,
    cueLabel: 'From your answers',
    why: (name: string) => `Why ${name.replace(/^The /, 'the ')}? →`,   // 문장 중간이라 the 소문자
    inviteCta: 'See the comparison with your friend →',
    inviteNote: 'You started this test from a friend’s comparison link.',
    pickCta: (label: string) => `Continue with ${label} →`,
    pickNote: 'The career report you picked before the test',
    compareAgain: 'Invite another friend',
    growthNoteLow: 'With all six factors in the middle, this tip doesn’t assume any particular tendency.',
    cta: 'See full results →',
    ctaNote: 'Why this archetype · each factor explained · your next-closest archetype',
    share: 'Share my archetype',
    saveCard: 'Save archetype card',
    compare: 'Compare with a friend',
    shareNote: 'The archetype card and share link show only the archetype introduction (name, tagline, keywords); the comparison link holds only your archetype and six factor scores — never your 48 answers or the “from your answers” parts of this page.',
  },
}

// 받침 유무로 조사 고르기 — 요인 이름 끝 글자 기준
const hasBatchim = (w: string) => { const c = w.replace(/[^가-힣]/g, '').slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 }
const eulReul = (w: string) => (hasBatchim(w) ? '을' : '를')
const joinKo = (parts: string[]) => parts.reduce((acc, p, i) => (i === 0 ? p : `${acc}${hasBatchim(parts[i - 1].replace(/\(.*\)$/, '')) ? '과' : '와'} ${p}`), '')

const level = (raw: number) => (raw >= HIGH_THRESHOLD ? 'high' : raw <= LOW_THRESHOLD ? 'low' : 'mid')
const pos = (raw: number) => ((Math.min(5, Math.max(1, raw)) - 1) / 4) * 100

const LABEL: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.12em', textTransform: 'uppercase' }

// ── 6요인 양극 막대 — 가운데(3)에서 어느 쪽으로 얼마나 기울었는지만 ──────────
function FactorScale({ f, raw, label, poles, t }: { f: HexacoFactor; raw: number; label: string; poles: [string, string]; t: typeof KO }) {
  const lv = level(raw)
  const p = pos(raw)
  const desc = lv === 'mid' ? t.midBand : t.leansTo(poles[lv === 'high' ? 1 : 0])
  return (
    <div role="img" aria-label={`${label} (${f}): ${desc}${lv === 'mid' ? '' : `, ${t.howFar(Math.abs(raw - 3) >= 1.25)}`}`}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 7 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: TEXT }}>{label}</span>
        <span style={{ fontSize: 13, color: lv === 'mid' ? FAINT : GOLD_BRIGHT }}>{desc}</span>
      </div>
      <div style={{ position: 'relative', height: 18 }}>
        {/* 바탕 선 */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 2, borderRadius: 2, background: 'rgba(239,230,210,0.14)' }} />
        {/* 중간 범위 띠 (2.5~3.5) */}
        <div style={{ position: 'absolute', left: `${pos(LOW_THRESHOLD)}%`, width: `${pos(HIGH_THRESHOLD) - pos(LOW_THRESHOLD)}%`, top: 4, height: 10, borderRadius: 3, background: 'rgba(239,230,210,0.07)', border: '1px solid rgba(239,230,210,0.1)' }} />
        {/* 가운데 눈금 */}
        <div style={{ position: 'absolute', left: '50%', top: 2, width: 1, height: 14, background: 'rgba(239,230,210,0.3)' }} />
        {/* 가운데에서 내 위치까지 */}
        <div style={{ position: 'absolute', top: 8, height: 2, left: `${Math.min(50, p)}%`, width: `${Math.abs(p - 50)}%`, background: 'rgba(226,192,100,0.6)' }} />
        {/* 내 위치 */}
        <div style={{ position: 'absolute', top: 3, left: `calc(${p}% - 6px)`, width: 12, height: 12, borderRadius: '50%', background: TEXT, border: `2px solid ${GOLD_BRIGHT}` }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 3 }}>
        <span style={{ fontSize: 12.5, color: lv === 'low' ? TEXT : FAINT }}>{poles[0]}</span>
        <span style={{ fontSize: 12.5, color: lv === 'high' ? TEXT : FAINT, textAlign: 'right' }}>{poles[1]}</span>
      </div>
    </div>
  )
}

function Section({ title, note, children, tag }: { title: string; note?: string; children: React.ReactNode; tag?: string }) {
  return (
    <section style={{ padding: '22px 0', borderTop: `1px solid ${GOLD_SOFT}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: note ? 4 : 14 }}>
        <h2 style={{ ...LABEL, margin: 0 }}>{title}</h2>
        {tag && <span style={{ fontSize: 11.5, color: MUTED, padding: '2px 8px', borderRadius: 999, border: `1px solid ${GOLD_SOFT}` }}>{tag}</span>}
      </div>
      {note && <p style={{ fontSize: 13.5, color: FAINT, lineHeight: 1.6, marginBottom: 14 }}>{note}</p>}
      {children}
    </section>
  )
}

export interface CharacterProfileProps {
  lang: Lang
  result: HexacoResult
  detail: ArchetypeDetail | undefined
  personalized: PersonalizedResult | null   // 미리보기(?preview=)에서는 null — 내 응답 칸을 숨김
  factorLabel: Record<HexacoFactor, string>
  eyebrow: string
  closeNote?: string                         // 1·2위가 같거나 거의 같은 거리일 때 — 이름 바로 아래에
  tipBasis?: TipBasis                        // 실천 팁을 고른 요인 (안내 문구용)
  invite?: string                            // 친구가 보낸 비교 링크로 검사한 경우 그 비교 화면 주소
  pick?: { label: string; href: string }     // 검사 전에 고른 진로 리포트 (초대가 있으면 초대가 먼저)
  onWhy: () => void                          // 상세 결과의 "왜 이 원형인가요?"로
  onCta: () => void
  onShare: () => void
  onSaveCard: () => void
  onCompare?: () => void                    // 미리보기에서는 없음
}

export default function CharacterProfile({ lang, result, detail, personalized, factorLabel, eyebrow, closeNote, tipBasis, invite, pick, onWhy, onCta, onShare, onSaveCard, onCompare }: CharacterProfileProps) {
  const t = T[lang]
  const [imgOk, setImgOk] = useState(true)
  const id = result.primary.id
  const name = detail?.name ?? result.primary.name
  const low = personalized?.lowSignal ?? false
  const raw = result.scores.raw

  // 이번 응답의 개인 특징 한 줄 — 상세 결과 "왜 이 원형인가요?"와 같은 규칙으로 고른 첫 특징 (새 문장을 만들지 않음)
  const cue = personalized && !low ? personalized.distinguishingTraits[0] : undefined
  const growthNote = low ? t.growthNoteLow
    : tipBasis && tipBasis.kind !== 'low'
      ? t.growthNoteFor(tipBasis.factors.map(({ f, dir }) => t.basisPart(factorLabel[f], FACTOR_GUIDE[lang][f].poles[dir === 'high' ? 1 : 0])))
      : t.growthNote
  const btnPrimary: React.CSSProperties = { display: 'block', width: '100%', padding: '14px 16px', borderRadius: 14, border: 'none', cursor: 'pointer', background: GOLD_BUTTON, color: '#1a1206', fontSize: 15.5, fontWeight: 800, textAlign: 'center', textDecoration: 'none' }
  const btnOutline: React.CSSProperties = { display: 'block', width: '100%', padding: '12px 16px', borderRadius: 14, cursor: 'pointer', background: 'rgba(226,192,100,0.06)', border: `1.5px solid ${GOLD_BRIGHT}`, color: GOLD_BRIGHT, fontSize: 15, fontWeight: 700, textAlign: 'center', textDecoration: 'none' }
  const btnGhost: React.CSSProperties = { flex: 1, minWidth: 0, padding: '13px 10px', borderRadius: 12, cursor: 'pointer', background: 'rgba(239,230,210,0.04)', border: `1px solid ${GOLD_SOFT}`, color: GOLD_BRIGHT, fontSize: 15, fontWeight: 600 }

  return (
    <main style={{ paddingTop: 64, background: INK, minHeight: '100svh' }}>
      <div className="mx-auto w-full max-w-[560px] lg:max-w-[1180px] lg:grid lg:grid-cols-[45fr_55fr] lg:gap-14 lg:px-10 lg:pt-8 lg:pb-16">

        {/* ── 원형 이미지 + 이름 + 대사 (첫 화면) ── */}
        <div className="lg:sticky lg:top-[88px] lg:self-start">
          {/* 글자를 키우거나 대사가 길어도 이름 칸이 그림 위로 넘치지 않게 — 높이는 최소값, 글이 길면 칸이 늘어남 (2026-12-16) */}
          <div className="relative overflow-hidden flex flex-col justify-end min-h-[min(66svh,600px)] lg:min-h-0 lg:aspect-[2/3] lg:max-h-[calc(100svh-120px)] lg:rounded-[20px]" style={{ background: '#120f18' }}>
            {imgOk && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/archetypes/w/${id}.webp`} alt={name} onError={() => setImgOk(false)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }} />
            )}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(11,9,16,0.55) 0%, transparent 18%, transparent 48%, rgba(11,9,16,0.97) 92%)' }} />
            <p style={{ position: 'absolute', top: 16, left: 0, right: 0, textAlign: 'center', fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', color: GOLD_BRIGHT, textTransform: 'uppercase', padding: '0 16px' }}>{eyebrow}</p>
            <div style={{ position: 'relative', padding: '56px 20px 22px', textAlign: 'center' }}>
              <h1 style={{ fontFamily: 'var(--font-serif), serif', fontSize: 'clamp(34px, 9vw, 46px)', fontWeight: 700, color: TEXT, letterSpacing: '-0.02em', lineHeight: 1.1, margin: 0 }}>{name}</h1>
              {lang === 'ko' && detail?.nameEn && (
                <p style={{ fontSize: 11.5, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.22em', marginTop: 6 }}>{detail.nameEn}</p>
              )}
              {detail?.daily && (
                <p style={{ fontSize: 18, fontWeight: 700, color: TEXT, lineHeight: 1.5, marginTop: 12, textWrap: 'balance', textShadow: '0 2px 12px rgba(11,9,16,0.9)' }}>{detail.daily}</p>
              )}
            </div>
          </div>
        </div>

        {/* ── 프로필 본문 ── */}
        <div className="px-5 lg:px-0 lg:pt-2">

          {/* 첫 화면 — 이번 응답의 특징 한 줄 + 다음 행동 하나 (2026-12-16)
              초대받아 온 경우 > 검사 전에 상품을 고른 경우 > 일반 방문(원형 근거) 순으로 주 버튼을 정한다 */}
          <div id="profile-cue" style={{ padding: '18px 0 20px', display: 'flex', flexDirection: 'column', gap: 12, scrollMarginTop: 72 }}>
            {closeNote && (
              <p style={{ fontSize: 14.5, color: GOLD_BRIGHT, lineHeight: 1.55, margin: 0 }}>{closeNote}</p>
            )}
            {cue && (
              <p style={{ margin: 0, fontSize: 17, color: TEXT, lineHeight: 1.5 }}>
                <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.08em', marginBottom: 4 }}>{t.cueLabel}</span>
                {cue}
              </p>
            )}
            {invite ? (
              <div>
                <Link href={invite} style={btnPrimary}>{t.inviteCta}</Link>
                <p style={{ fontSize: 12.5, color: FAINT, textAlign: 'center', marginTop: 6 }}>{t.inviteNote}</p>
              </div>
            ) : pick ? (
              <div>
                <Link href={pick.href} style={btnPrimary}>{t.pickCta(pick.label)}</Link>
                <p style={{ fontSize: 12.5, color: FAINT, textAlign: 'center', marginTop: 6 }}>{t.pickNote}</p>
              </div>
            ) : null}
            <button type="button" onClick={onWhy} style={invite || pick ? btnOutline : btnPrimary}>{t.why(name)}</button>
          </div>

          {/* 내 응답 — 6요인 위치 + 두드러진 점 */}
          {personalized && (
            <Section title={t.mineTitle} note={t.mineNote}>
              {personalized.answerSkew && !low && (
                <p style={{ fontSize: 14, color: GOLD_BRIGHT, lineHeight: 1.6, marginBottom: 14, padding: '9px 12px', borderRadius: 10, border: `1px solid ${GOLD_SOFT}` }}>{t.skew}</p>
              )}
              <div className="grid gap-x-8 gap-y-[18px] sm:grid-cols-2">
                {FACTORS.map(f => <FactorScale key={f} f={f} raw={raw[f]} label={factorLabel[f]} poles={FACTOR_GUIDE[lang][f].poles} t={t} />)}
              </div>
              <p style={{ fontSize: 13, color: FAINT, lineHeight: 1.6, marginTop: 14 }}>{t.graphNote}</p>
              <Link href={PATHS[lang].factors} onClick={saveResultReturn} style={{ display: 'inline-block', marginTop: 8, padding: '6px 0', fontSize: 14.5, fontWeight: 700, color: GOLD_BRIGHT, textDecoration: 'underline', textUnderlineOffset: 4 }}>{t.factorsLink}</Link>
              <div style={{ marginTop: 18 }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: TEXT, marginBottom: 8 }}>{t.standout}</p>
                {low || personalized.distinguishingTraits.length === 0 ? (
                  <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.65 }}>{t.lowSignal}</p>
                ) : (
                  <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 0, listStyle: 'none' }}>
                    {personalized.distinguishingTraits.map(s => (
                      <li key={s} style={{ display: 'flex', gap: 8, fontSize: 16, color: TEXT, lineHeight: 1.55 }}>
                        <span aria-hidden style={{ color: GOLD_BRIGHT, fontSize: 12, marginTop: 5 }}>◆</span>{s}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Section>
          )}

          {/* 원형 공통 — 빛과 그림자 */}
          {(detail?.light || detail?.shadow || detail?.tagline) && (
            <Section title={t.commonTitle} note={low ? t.commonNoteLow : t.commonNote}>
              {detail?.tagline && (
                <p style={{ fontFamily: 'var(--font-serif), serif', fontSize: 19, color: TEXT, lineHeight: 1.55, textWrap: 'balance', marginBottom: 12 }}>{detail.tagline}</p>
              )}
              {detail?.traits?.length ? (
                <ul aria-label={t.keywords} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 16px', padding: 0, listStyle: 'none' }}>
                  {detail.traits.map(k => (
                    <li key={k} style={{ fontSize: 13.5, color: MUTED, padding: '5px 11px', borderRadius: 999, border: `1px solid ${GOLD_SOFT}` }}>#{k}</li>
                  ))}
                </ul>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                {detail?.light && (
                  <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(226,192,100,0.05)', border: `1px solid ${GOLD_SOFT}` }}>
                    <p style={{ fontSize: 13, fontWeight: 700, color: GOLD_BRIGHT, marginBottom: 6 }}>☼ {t.light}</p>
                    <p style={{ fontSize: 15.5, color: MUTED, lineHeight: 1.65 }}>{detail.light}</p>
                  </div>
                )}
                {detail?.shadow && (
                  <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(147,166,204,0.06)', border: '1px solid rgba(147,166,204,0.25)' }}>
                    <p style={{ fontSize: 13, fontWeight: 700, color: '#b4c2e0', marginBottom: 6 }}>☾ {t.shadow}</p>
                    <p style={{ fontSize: 15.5, color: MUTED, lineHeight: 1.65 }}>{detail.shadow}</p>
                    {personalized?.shadowNote && (
                      <p style={{ fontSize: 14, color: TEXT, lineHeight: 1.6, marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(147,166,204,0.2)' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#b4c2e0', marginRight: 6 }}>{t.mineTag}</span>{personalized.shadowNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* 성장의 열쇠 — 내 응답 기준 */}
          {personalized?.practicalTip && (
            <Section title={t.growth} tag={t.mineTag} note={growthNote}>
              <p style={{ fontSize: 16, color: TEXT, lineHeight: 1.75 }}>{personalized.practicalTip}</p>
            </Section>
          )}

          {/* 상세 결과로 + 공유 */}
          <div style={{ padding: '22px 0 40px', borderTop: `1px solid ${GOLD_SOFT}` }}>
            <button onClick={onCta} style={{ width: '100%', padding: '16px', borderRadius: 14, border: 'none', cursor: 'pointer', background: GOLD_BUTTON, color: '#1a1206', fontSize: 16, fontWeight: 800 }}>
              {t.cta}
            </button>
            <p style={{ fontSize: 13, color: FAINT, textAlign: 'center', marginTop: 8, lineHeight: 1.5 }}>{t.ctaNote}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
              {onCompare && <button onClick={onCompare} style={{ ...btnGhost, flexBasis: '100%' }}>{invite ? t.compareAgain : t.compare}</button>}
              <button onClick={onSaveCard} style={btnGhost}>{t.saveCard}</button>
              <button onClick={onShare} style={btnGhost}>{t.share}</button>
            </div>
            <p style={{ fontSize: 12.5, color: FAINT, textAlign: 'center', marginTop: 10, lineHeight: 1.6 }}>{t.shareNote}</p>
          </div>
        </div>
      </div>
    </main>
  )
}
