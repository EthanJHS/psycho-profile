import Link from 'next/link'
import type { HexacoFactor } from '@/lib/scoring-hexaco'
import { CONTENT, PATHS, type Lang } from '@/lib/i18n'
import { FACTOR_GUIDE } from '@/lib/factor-guide'
import GuideResultLink from '@/components/hexaco/GuideResultLink'
import { GOLD_BRIGHT, GOLD_BUTTON, GOLD_SOFT, INK, MUTED, FAINT, TEXT } from '@/lib/theme'

// HEXACO 6요인 안내 페이지 — 한국어(/hexaco)·영어(/en/hexaco) 공용 (2026-12-15)
// 결과 화면의 6요인 막대 아래 링크로 들어온다. 요인 이름·양 끝 이름은 결과 화면과 같은 lib/factor-guide.ts를 쓴다.

const FACTORS: HexacoFactor[] = ['H', 'E', 'X', 'A', 'C', 'O']

const KO = {
  eyebrow: 'HEXACO 6요인 안내',
  title: '성격을 여섯 방향으로 보는 법',
  intro: 'HEXACO는 성격을 여섯 가지 큰 방향으로 나눠 보는 학술 성격 모델이에요. CORE TRAIT 검사는 요인마다 8문항, 모두 48문항으로 내 응답이 각 방향의 어느 쪽에 가까운지 살펴봐요.',
  readTitle: '읽는 법',
  read: [
    '요인마다 양쪽 끝이 있어요. 어느 쪽이 더 좋거나 나쁜 게 아니라, 방향이 다를 뿐이에요.',
    '점수는 요인별 8문항 응답의 평균(1~5)이고 3이 가운데예요. 2.5보다 크고 3.5보다 작으면 중간 범위로 봐요(3.5 이상은 높은 쪽, 2.5 이하는 낮은 쪽).',
    '다른 사람과 비교한 순위(백분위)가 아니라, 내가 문항에 답한 방향을 보여 줘요.',
    '요인마다 HEXACO 하위 요인이 4개씩 있어요. 검사는 하위 요인마다 2문항씩 묻지만, 2문항으로는 믿을 만한 점수를 내기 어려워 하위 요인 점수는 따로 계산하지 않아요.',
  ],
  facetsLabel: 'HEXACO 하위 요인',
  asksLabel: '이런 문항으로 봐요',
  lowLabel: '낮은 쪽',
  highLabel: '높은 쪽',
  archTitle: '22가지 원형과의 관계',
  arch: '원형은 이 여섯 요인의 조합으로 정해져요. 내 여섯 점수와 가장 가까운 조합의 원형이 결과로 나오고, 점수가 비슷하면 다시 검사했을 때 이웃한 원형이 나올 수도 있어요.',
  note: '이 48문항과 22가지 원형은 CORE TRAIT가 HEXACO 모델을 바탕으로 직접 만든 것으로, 아직 대규모 검증 전이에요. 결과는 나를 이해하는 참고 자료이며, 진단이나 중요한 결정의 유일한 근거로 쓰지 말아 주세요.',
  cta: '무료 검사 시작하기 →',
  ctaNote: '48문항 · 약 8분',
}

// 영어 문구는 한국어와 같은 키를 가져야 함 (빠지면 타입 오류)
const T: Record<Lang, typeof KO> = {
  ko: KO,
  en: {
    eyebrow: 'The six HEXACO factors',
    title: 'Six directions for reading personality',
    intro: 'HEXACO is an academic personality model that looks at personality along six broad directions. The CORE TRAIT test uses 8 questions per factor — 48 in all — to see which side of each direction your answers lean toward.',
    readTitle: 'How to read it',
    read: [
      'Each factor has two ends. Neither end is better or worse — they are simply different directions.',
      'A score is the average (1–5) of the 8 answers for that factor, with 3 in the middle. Above 2.5 and below 3.5 counts as the middle range (3.5 or more leans high, 2.5 or less leans low).',
      'It isn’t a ranking against other people (percentile); it shows the direction of your own answers.',
      'Each factor has four HEXACO facets. The test asks 2 questions per facet, but 2 questions aren’t enough for a dependable score, so facet scores aren’t calculated.',
    ],
    facetsLabel: 'HEXACO facets',
    asksLabel: 'Measured with questions about',
    lowLabel: 'Lower end',
    highLabel: 'Higher end',
    archTitle: 'How this connects to the 22 archetypes',
    arch: 'Each archetype is defined by a combination of these six factors. The result is the archetype whose combination is closest to your six scores — so when scores are close, retaking the test can land on a neighboring archetype.',
    note: 'These 48 questions and 22 archetypes were created by CORE TRAIT based on the HEXACO model and haven’t been validated at scale yet. Use the result as a way to understand yourself, not as a diagnosis or the only basis for an important decision.',
    cta: 'Take the free test →',
    ctaNote: '48 questions · about 8 minutes',
  },
}

const H2: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 12 }

export default function FactorGuidePage({ lang }: { lang: Lang }) {
  const t = T[lang]
  const guide = FACTOR_GUIDE[lang]
  const label = CONTENT[lang].personalize.factorLabel

  return (
    <main style={{ background: INK, minHeight: '100svh', padding: '96px 20px 72px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <GuideResultLink lang={lang} place="top" />
        <p style={{ ...H2, marginBottom: 10 }}>{t.eyebrow}</p>
        <h1 style={{ fontFamily: 'var(--font-serif), serif', fontSize: 'clamp(28px, 7vw, 38px)', fontWeight: 700, color: TEXT, lineHeight: 1.25, letterSpacing: '-0.01em', textWrap: 'balance' }}>{t.title}</h1>
        <p style={{ fontSize: 16, color: MUTED, lineHeight: 1.8, marginTop: 16 }}>{t.intro}</p>

        {/* 읽는 법 */}
        <section style={{ marginTop: 28, padding: '18px 20px', borderRadius: 14, border: `1px solid ${GOLD_SOFT}`, background: 'rgba(226,192,100,0.04)' }}>
          <h2 style={H2}>{t.readTitle}</h2>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 0, margin: 0, listStyle: 'none' }}>
            {t.read.map(r => (
              <li key={r} style={{ display: 'flex', gap: 10, fontSize: 15, color: MUTED, lineHeight: 1.7 }}>
                <span aria-hidden style={{ color: GOLD_BRIGHT, fontSize: 11, marginTop: 6 }}>◆</span>{r}
              </li>
            ))}
          </ul>
        </section>

        {/* 6요인 */}
        <div style={{ marginTop: 12 }}>
          {FACTORS.map(f => {
            const g = guide[f]
            return (
              <section key={f} id={f.toLowerCase()} style={{ padding: '28px 0', borderBottom: `1px solid ${GOLD_SOFT}`, scrollMarginTop: 80 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                  <span aria-hidden style={{ fontFamily: 'var(--font-serif), serif', fontSize: 30, fontWeight: 700, color: GOLD_BRIGHT, lineHeight: 1, width: 28 }}>{f}</span>
                  <h2 style={{ fontFamily: 'var(--font-serif), serif', fontSize: 22, fontWeight: 700, color: TEXT, lineHeight: 1.3 }}>{label[f]}</h2>
                </div>
                <p style={{ fontSize: 16.5, color: TEXT, lineHeight: 1.6, marginTop: 10 }}>{g.summary}</p>
                <p style={{ fontSize: 14, color: FAINT, lineHeight: 1.6, marginTop: 6 }}>{t.asksLabel}: {g.asks}</p>

                {/* 양 끝 — 가운데 축을 사이에 두고 나란히 */}
                <div aria-hidden style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 12px' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: TEXT, whiteSpace: 'nowrap' }}>{g.poles[0]}</span>
                  <span style={{ flex: 1, position: 'relative', height: 2, background: 'rgba(239,230,210,0.18)' }}>
                    <span style={{ position: 'absolute', left: '37.5%', width: '25%', top: -4, height: 10, borderRadius: 3, background: 'rgba(239,230,210,0.07)', border: '1px solid rgba(239,230,210,0.1)' }} />
                    <span style={{ position: 'absolute', left: '50%', top: -6, width: 1, height: 14, background: 'rgba(239,230,210,0.35)' }} />
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: TEXT, whiteSpace: 'nowrap' }}>{g.poles[1]}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[0, 1].map(i => (
                    <div key={i} style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(239,230,210,0.12)', background: 'rgba(239,230,210,0.03)' }}>
                      <p style={{ fontSize: 12.5, color: FAINT, marginBottom: 5 }}>{i === 0 ? t.lowLabel : t.highLabel} · <b style={{ color: TEXT, fontWeight: 700 }}>{g.poles[i]}</b></p>
                      <p style={{ fontSize: 15, color: MUTED, lineHeight: 1.7 }}>{g.ends[i]}</p>
                    </div>
                  ))}
                </div>

                {/* 하위 요인 — 설명만 (점수는 계산하지 않음) */}
                <h3 style={{ fontSize: 13, fontWeight: 700, color: GOLD_BRIGHT, letterSpacing: '0.06em', margin: '20px 0 10px' }}>{t.facetsLabel}</h3>
                <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2" style={{ margin: 0 }}>
                  {g.facets.map(([name, desc]) => (
                    <div key={name} style={{ paddingLeft: 12, borderLeft: `2px solid ${GOLD_SOFT}` }}>
                      <dt style={{ fontSize: 15, fontWeight: 700, color: TEXT }}>{name}</dt>
                      <dd style={{ fontSize: 14.5, color: MUTED, lineHeight: 1.65, margin: '2px 0 0' }}>{desc}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
        </div>

        {/* 원형과의 관계 + 안내 */}
        <section style={{ paddingTop: 28 }}>
          <h2 style={H2}>{t.archTitle}</h2>
          <p style={{ fontSize: 15.5, color: MUTED, lineHeight: 1.8 }}>{t.arch}</p>
          <p style={{ fontSize: 13.5, color: FAINT, lineHeight: 1.75, marginTop: 18, paddingTop: 14, borderTop: `1px solid ${GOLD_SOFT}` }}>{t.note}</p>
        </section>

        <div style={{ marginTop: 32, textAlign: 'center' }}>
          {/* 결과에서 들어왔으면 "내 결과로 돌아가기", 직접 들어왔으면 검사 시작 */}
          <GuideResultLink lang={lang} place="bottom">
            <Link href={`${PATHS[lang].test}?start=1`} style={{ display: 'block', width: '100%', maxWidth: 420, margin: '0 auto', padding: '16px', borderRadius: 14, background: GOLD_BUTTON, color: '#1a1206', fontSize: 16, fontWeight: 800, textDecoration: 'none' }}>
              {t.cta}
            </Link>
            <p style={{ fontSize: 13, color: FAINT, marginTop: 8 }}>{t.ctaNote}</p>
          </GuideResultLink>
        </div>
      </div>
    </main>
  )
}
