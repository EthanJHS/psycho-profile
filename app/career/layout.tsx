import type { Metadata } from 'next'

// /career 판매 페이지의 검색·공유 정보 (page.tsx는 클라이언트 컴포넌트라 여기서 지정)
// 하위 경로(/career/test·report·order·samples)는 robots.ts에서 검색 수집을 막는다
// 탭 제목은 루트 템플릿('%s | CORE TRAIT')이 붙으므로 짧게, 공유 카드 제목은 풀어서
const TITLE = 'CORE CAREER 진로 리포트'
// 향상에는 흥미 문항이 없으므로 공통 문구에서 흥미를 약속하지 않음 (2026-12-10)
const SHARE_TITLE = 'CORE CAREER · 성격 결과에 추가 질문을 더한 진로 리포트'
const DESCRIPTION = '무료 원형 검사 결과에 추가 질문을 더해 대학생·취준생·직장인 시기에 맞는 리포트를 만들어 드려요. 탐색은 흥미·가치로 직무 후보를, 향상은 일하는 방식과 실행 과제를 다뤄요. 탐색·향상 각 9,900원, 묶음 14,900원.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/career' },
  openGraph: { title: SHARE_TITLE, description: DESCRIPTION, url: '/career' },
  twitter: { title: SHARE_TITLE, description: DESCRIPTION },
}

export default function CareerLayout({ children }: { children: React.ReactNode }) {
  return children
}
