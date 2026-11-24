import ReportBody from '@/components/hexaco/ReportBody'
import { getCareerPreviewData } from '@/lib/career/sample-excerpt'

export default function HexacoReportPage() {
  // 진로 리포트 견본은 서버에서 미리 만들어 넘긴다
  return <ReportBody lang="ko" career={getCareerPreviewData()} />
}
