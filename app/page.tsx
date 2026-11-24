import HomeView from '@/components/home/HomeView'
import { getCareerPreviewData } from '@/lib/career/sample-excerpt'

// 메인만 언어 대응 주소를 알림 (하위 페이지에 상속되면 모두 메인의 중복으로 보임)
export const metadata = { alternates: { canonical: '/', languages: { ko: '/', en: '/en' } } }

export default function HomePage() {
  // 진로 리포트 견본은 서버에서 미리 만들어 넘긴다 (리포트 생성 엔진을 브라우저로 보내지 않음)
  return <HomeView lang="ko" career={getCareerPreviewData()} />
}
