import type { Metadata } from 'next'
import FactorGuidePage from '@/components/hexaco/FactorGuidePage'

export const metadata: Metadata = {
  title: 'HEXACO 6요인 안내',
  description: '정직·겸손, 정서성, 외향성, 원만성, 성실성, 개방성 — HEXACO 성격 모델의 여섯 요인이 각각 무엇을 보는지, 양쪽 끝은 어떤 모습인지, 요인마다 어떤 하위 요인으로 나뉘는지 정리했어요.',
  alternates: { canonical: '/hexaco', languages: { ko: '/hexaco', en: '/en/hexaco' } },
}

export default function HexacoFactorsPage() {
  return <FactorGuidePage lang="ko" />
}
