// 결과 공유 동작 — 결과 첫 화면(원형 프로필)과 상세 결과 화면이 같이 쓴다 (2026-12-15)
// 공유 링크·카드에는 원형과 6요인 점수만 담는다. 48개 응답 원문은 "내 결과 링크"에만 들어간다.
import type { HexacoResult } from '@/lib/scoring-hexaco'
import { encodeCompareCode } from '@/lib/compare'

// 복사 — 인스타·카톡 앱 안의 브라우저처럼 복사가 막힌 환경에서는 직접 복사할 수 있게 주소를 보여줌
export async function copyText(text: string, label: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    window.prompt(label, text)
    return false
  }
}

const isTouch = () => window.matchMedia('(pointer: coarse)').matches

// 스토리용 세로 카드 — 휴대폰에서는 공유 창(사진 저장·인스타 등), PC에서는 파일로 내려받기
// 결과: 'shared'(공유 창을 띄움) | 'saved'(파일로 저장) | 'failed'
export async function saveArchetypeCard(lang: string, id: string, title: string): Promise<'shared' | 'saved' | 'failed'> {
  try {
    const res = await fetch(`/archetypes/story/${lang}/${id}.jpg`)
    if (!res.ok) throw new Error(String(res.status))
    const blob = await res.blob()
    const file = new File([blob], `core-trait-${id}.jpg`, { type: 'image/jpeg' })
    if (isTouch() && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title }) } catch { /* 사용자가 공유 창을 닫음 */ }
      return 'shared'
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = file.name
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
    return 'saved'
  } catch {
    return 'failed'
  }
}

// 친구와 비교하기 — 원형과 6요인 점수만 담은 링크 (응답 전체는 넣지 않음)
// 결과: 'shared' | 'copied' | 'prompted'(복사가 막혀 주소를 보여 줌) | 'nolink'
export async function shareCompare(result: HexacoResult, comparePath: string, title: string, label: string): Promise<'shared' | 'copied' | 'prompted' | 'nolink'> {
  const code = encodeCompareCode(result)
  if (!code) return 'nolink'
  const url = `${window.location.origin}${comparePath}?f=${code}`
  if (navigator.share && isTouch()) {
    try { await navigator.share({ title, text: title, url }) } catch { /* 사용자가 공유 창을 닫음 */ }
    return 'shared'
  }
  return (await copyText(url, label)) ? 'copied' : 'prompted'
}
