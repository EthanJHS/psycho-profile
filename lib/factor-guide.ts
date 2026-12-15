import type { HexacoFactor } from './scoring-hexaco'
import type { Lang } from './i18n'

// HEXACO 6요인 안내 — 요인 설명 페이지(/hexaco, /en/hexaco)와 결과 화면의 양극 막대가 같은 이름을 쓴다 (2026-12-15)
// 원칙: 어느 쪽 끝도 더 낫게 읽히지 않게 "A인지, B인지"와 행동 방향으로만 쓴다. 능력·성과·남의 반응을 장담하지 않는다.
// 다루는 문항 주제는 lib/personalize-text-ko.ts · lib/en/personalize-text.ts의 factorInterp와 같은 범위.

export interface FactorGuide {
  summary: string                                  // 한 줄 — 무엇을 보는 축인지
  asks: string                                     // 어떤 문항으로 재는지
  poles: [string, string]                          // [낮은 쪽, 높은 쪽] 짧은 이름 (결과 막대 양 끝)
  ends: [string, string]                           // [낮은 쪽, 높은 쪽] 이런 모습 — 한두 문장
  // HEXACO 하위 요인 4개 — 검사는 하위 요인마다 2문항(순서대로 1·2, 3·4, 5·6, 7·8번)을 묻지만, 2문항으로는 점수를 믿기 어려워 따로 계산·표시하지 않는다
  facets: [string, string][]                       // [이름, 무엇을 보는지]
}

const KO: Record<HexacoFactor, FactorGuide> = {
  H: {
    summary: '이익 앞에서 공정함을 앞세우는지, 실리를 챙기는지',
    asks: '꾸밈없이 말하기, 규칙 지키기, 욕심과 자기 과시 멀리하기',
    poles: ['실리 우선', '공정 우선'],
    ends: [
      '원칙보다 실리와 내 몫을 먼저 따지는 편이에요. 이익이 걸리면 규칙이나 솔직함보다 결과를 앞세우기도 해요.',
      '손해를 보더라도 공정한 방식과 솔직함을 먼저 따지는 편이에요. 특별 대우나 과시에는 관심이 적어요.',
    ],
    facets: [
      ['진실함', '좋은 인상을 주려고 꾸미거나 비위를 맞추기보다, 있는 그대로 말하려는 정도'],
      ['공정성', '이익이 걸려도 속이거나 규칙을 피해 가지 않으려는 정도'],
      ['탐욕 회피', '돈·사치품·지위 같은 것을 크게 바라지 않는 정도'],
      ['겸손', '나를 남보다 특별하거나 더 대우받아야 할 사람으로 여기지 않는 정도'],
    ],
  },
  E: {
    summary: '걱정과 정에 쉽게 마음이 움직이는지, 덤덤한 편인지',
    asks: '두려움, 걱정, 기대고 싶은 마음, 이별의 슬픔',
    poles: ['덤덤함', '정·걱정 많음'],
    ends: [
      '위험이나 걱정거리 앞에서 비교적 덜 흔들리고, 힘들 때 혼자 정리하는 편이에요.',
      '걱정과 감정을 크게 느끼고, 힘들 때 가까운 사람에게 기대며 헤어짐을 오래 마음에 두는 편이에요.',
    ],
    facets: [
      ['두려움', '다칠 수 있는 위험 앞에서 겁을 느끼는 정도'],
      ['불안', '일상의 문제나 앞일을 미리 걱정하는 정도'],
      ['의존', '힘들 때 다른 사람의 위로와 도움을 바라는 정도'],
      ['감상성', '가까운 사람과의 정과 이별에 마음이 깊이 움직이는 정도'],
    ],
  },
  X: {
    summary: '여럿 속에서 힘이 나는지, 조용한 자리가 편한지',
    asks: '사람들 앞에 나서기, 어울리기, 분위기 띄우기',
    poles: ['조용함', '활발함'],
    ends: [
      '여럿보다 몇 사람과 있을 때 편하고, 혼자 있는 시간으로 기운을 채우는 편이에요.',
      '사람들과 어울리며 기운을 얻고, 앞에 나서거나 분위기를 띄우는 일이 편한 편이에요.',
    ],
    facets: [
      ['사회적 자신감', '처음 보는 사람들 앞에서도 자신 있게 행동하는 정도'],
      ['사회적 대담성', '여러 사람 앞에서 말하거나 나서는 것이 편한 정도'],
      ['사교성', '사람들과 어울리고 이야기 나누는 자리를 즐기는 정도'],
      ['활기', '사람들 속에서 기운이 나고 분위기를 띄우는 정도'],
    ],
  },
  A: {
    summary: '갈등이 생기면 맞춰 주는지, 내 기준을 지키는지',
    asks: '용서, 너그러움, 양보, 참을성',
    poles: ['내 기준', '맞춰 줌'],
    ends: [
      '잘못이나 불편한 일을 쉽게 넘기지 않고, 의견이 갈리면 내 생각을 굽히지 않는 편이에요. 불편한 일이 반복되면 짜증이 쌓이기도 해요.',
      '갈등이 생기면 너그럽게 넘기고 양보하며, 쉽게 화를 내지 않는 편이에요.',
    ],
    facets: [
      ['용서', '상처를 준 사람을 다시 믿고 받아들이려는 정도'],
      ['온화함', '다른 사람을 판단할 때 너그럽게 보는 정도'],
      ['유연성', '의견이 갈릴 때 상대에게 맞춰 타협하려는 정도'],
      ['인내', '화가 날 만한 상황에서도 차분함을 지키는 정도'],
    ],
  },
  C: {
    summary: '계획대로 챙기는지, 흐름에 맞춰 움직이는지',
    asks: '정리, 끝까지 하기, 꼼꼼한 확인, 신중한 결정',
    poles: ['즉흥적', '계획성'],
    ends: [
      '계획보다 그때그때 흐름을 따르고 빠르게 정하는 편이에요. 하기 싫은 일을 끝까지 붙잡거나 세세하게 다시 확인하는 데는 덜 매달려요.',
      '미리 정리하고 꼼꼼히 확인하며, 시작한 일을 끝까지 챙기는 편이에요.',
    ],
    facets: [
      ['조직성', '주변과 시간을 정리하고 미리 계획하는 정도'],
      ['근면성', '하기 싫을 때도 맡은 일을 끝까지 이어 가는 정도'],
      ['완벽주의', '작은 부분까지 꼼꼼히 확인하고 다듬으려는 정도'],
      ['신중함', '결정을 내리기 전에 충분히 따져 보는 정도'],
    ],
  },
  O: {
    summary: '새로운 것에 끌리는지, 익숙한 방식이 편한지',
    asks: '예술, 호기심, 색다른 방법, 관습 의심하기',
    poles: ['익숙함', '새로움'],
    ends: [
      '새로운 것보다 검증된 방식을 믿고, 예술이나 낯선 생각에는 덜 끌리는 편이에요.',
      '예술과 낯선 생각에 끌리고, 당연한 방식에도 “왜?”를 묻는 편이에요.',
    ],
    facets: [
      ['심미성', '음악·미술·공연 같은 예술에 마음이 움직이는 정도'],
      ['탐구심', '모르는 것을 더 알고 싶어 찾아보는 정도'],
      ['창의성', '새로운 방법이나 남다른 생각을 떠올리려는 정도'],
      ['비관습성', '당연하게 여겨지는 방식이나 통념에 물음을 던지는 정도'],
    ],
  },
}

// 영어 — 한국어와 같은 키 (빠지면 타입 오류)
const EN: Record<HexacoFactor, FactorGuide> = {
  H: {
    summary: 'Whether fairness or practical gain comes first when something is at stake',
    asks: 'speaking sincerely, following rules, keeping greed and showing off in check',
    poles: ['Practical gain', 'Fairness first'],
    ends: [
      'Tends to weigh practical gain and one’s own share before principle, and, when something is at stake, may put results ahead of rules or candor.',
      'Tends to put fair methods and honesty first, even at a cost, and cares little for special treatment or showing off.',
    ],
    facets: [
      ['Sincerity', 'How much one avoids flattery or putting on a front, and says things as they are'],
      ['Fairness', 'How much one avoids cheating or bending rules, even with something to gain'],
      ['Greed Avoidance', 'How little one is drawn to wealth, luxury goods, or status'],
      ['Modesty', 'How little one sees oneself as more special or more deserving than others'],
    ],
  },
  E: {
    summary: 'Whether worry and attachment move the heart easily, or things stay even-keeled',
    asks: 'fear, worry, wanting to lean on others, sadness at parting',
    poles: ['Even-keeled', 'Easily moved'],
    ends: [
      'Tends to be less shaken by danger or worries, and to sort things out alone when times are hard.',
      'Tends to feel worry and emotion strongly, lean on close people when times are hard, and carry partings for a while.',
    ],
    facets: [
      ['Fearfulness', 'How much fear one feels in the face of physical danger'],
      ['Anxiety', 'How much one worries ahead about everyday problems and what’s to come'],
      ['Dependence', 'How much one wants comfort and help from others in hard times'],
      ['Sentimentality', 'How deeply one is moved by bonds and partings with close people'],
    ],
  },
  X: {
    summary: 'Whether energy comes from being among many people, or quiet settings feel easier',
    asks: 'stepping up in front of people, joining in, lifting the mood',
    poles: ['Small circles', 'Big groups'],
    ends: [
      'Tends to feel more at ease with a few people than a crowd, and to recharge with time alone.',
      'Tends to get energy from being around people, and to feel comfortable stepping up or lifting the mood.',
    ],
    facets: [
      ['Social Self-Esteem', 'How confidently one acts even in front of people one has just met'],
      ['Social Boldness', 'How at ease one feels speaking up or stepping forward in front of a group'],
      ['Sociability', 'How much one enjoys getting together and talking with people'],
      ['Liveliness', 'How much one gets energy among people and lifts the mood'],
    ],
  },
  A: {
    summary: 'Whether conflict leads to accommodating others, or to holding one’s own standards',
    asks: 'forgiving, being lenient, giving way, patience',
    poles: ['Own standards', 'Accommodating'],
    ends: [
      'Tends not to let wrongs or annoyances slide easily, to hold one’s ground when opinions differ, and to feel irritation build when friction repeats.',
      'When conflict comes up, tends to let things go, give way, and not anger easily.',
    ],
    facets: [
      ['Forgivingness', 'How readily one trusts and accepts again someone who caused hurt'],
      ['Gentleness', 'How lenient one is when judging others'],
      ['Flexibility', 'How much one gives way and compromises when opinions differ'],
      ['Patience', 'How calm one stays in situations that could cause anger'],
    ],
  },
  C: {
    summary: 'Whether things follow a plan, or move with the flow',
    asks: 'organization, seeing things through, careful checking, deliberate decisions',
    poles: ['Go with the flow', 'Plan ahead'],
    ends: [
      'Tends to follow the flow of the moment over a plan and decide quickly, and to spend less effort pushing through chores or re-checking details.',
      'Tends to organize ahead, check carefully, and see things through once started.',
    ],
    facets: [
      ['Organization', 'How much one keeps surroundings and time in order and plans ahead'],
      ['Diligence', 'How much one keeps going on a task even when it feels like a chore'],
      ['Perfectionism', 'How carefully one checks and polishes even small details'],
      ['Prudence', 'How thoroughly one weighs things before deciding'],
    ],
  },
  O: {
    summary: 'Whether new things are appealing, or familiar ways feel better',
    asks: 'art, curiosity, unusual approaches, questioning convention',
    poles: ['Proven ways', 'New ideas'],
    ends: [
      'Tends to trust proven methods over new ones, and to be less drawn to art or unfamiliar ideas.',
      'Tends to be drawn to art and unfamiliar ideas, and to ask “why?” even about the usual way.',
    ],
    facets: [
      ['Aesthetic Appreciation', 'How much one is moved by art such as music, painting, or performances'],
      ['Inquisitiveness', 'How much one wants to learn about and look into the unknown'],
      ['Creativity', 'How much one reaches for new methods and original ideas'],
      ['Unconventionality', 'How much one questions accepted ways and conventional wisdom'],
    ],
  },
}

export const FACTOR_GUIDE: Record<Lang, Record<HexacoFactor, FactorGuide>> = { ko: KO, en: EN }
