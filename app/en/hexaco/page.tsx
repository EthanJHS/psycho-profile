import type { Metadata } from 'next'
import FactorGuidePage from '@/components/hexaco/FactorGuidePage'

export const metadata: Metadata = {
  title: 'The six HEXACO factors',
  description: 'Honesty-Humility, Emotionality, Extraversion, Agreeableness, Conscientiousness, Openness — what each HEXACO factor looks at, and what each end looks like, and the four facets within each factor.',
  alternates: { canonical: '/en/hexaco', languages: { ko: '/hexaco', en: '/en/hexaco' } },
}

export default function EnHexacoFactorsPage() {
  return <FactorGuidePage lang="en" />
}
