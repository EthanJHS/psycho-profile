import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://core-trait.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // 관리자·API, 개인 응답·점수가 담긴 결과·비교 페이지, 유료 검사·리포트·주문(/career/ 하위)
      // 판매 페이지 /career 자체는 공개 (2026-10-15 판매 시작). '/career/'는 하위 경로만 막는다
      disallow: ['/admin', '/career/', '/api/', '/hexaco-result', '/en/result', '/compare', '/en/compare'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
