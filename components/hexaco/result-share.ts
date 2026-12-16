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

// 공유 창 결과 — 닫기(AbortError)는 '취소', 그 밖의 오류는 '실패'. 완료로 세는 건 'shared'뿐 (2026-12-16)
async function nativeShare(data: ShareData): Promise<'shared' | 'cancelled' | 'failed'> {
  try { await navigator.share(data); return 'shared' }
  catch (e) { return (e as DOMException)?.name === 'AbortError' ? 'cancelled' : 'failed' }
}

// 원형 소개 링크 공유 — 공유 창이 있으면 공유 창, 없으면 복사
// 결과: 'shared' | 'copied' | 'cancelled' | 'failed' | 'prompted'(복사가 막혀 주소를 보여 줌)
export async function shareLink(url: string, title: string, text: string, label: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed' | 'prompted'> {
  if (typeof navigator.share === 'function') {
    const r = await nativeShare({ title, text, url })
    if (r !== 'failed') return r
  }
  return (await copyText(url, label)) ? 'copied' : 'prompted'
}

// 스토리용 세로 카드 — 휴대폰에서는 공유 창(사진 저장·인스타 등), PC에서는 파일로 내려받기
// 결과: 'shared'(공유 창에서 보냄) | 'saved'(파일 내려받기) | 'cancelled'(공유 창을 닫음) | 'failed'
export async function saveArchetypeCard(lang: string, id: string, title: string): Promise<'shared' | 'saved' | 'cancelled' | 'failed'> {
  try {
    const res = await fetch(`/archetypes/story/${lang}/${id}.jpg`)
    if (!res.ok) throw new Error(String(res.status))
    const blob = await res.blob()
    const file = new File([blob], `core-trait-${id}.jpg`, { type: 'image/jpeg' })
    if (isTouch() && navigator.canShare?.({ files: [file] })) {
      const r = await nativeShare({ files: [file], title })
      if (r !== 'failed') return r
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
// 결과: 'shared' | 'copied' | 'cancelled' | 'prompted'(복사가 막혀 주소를 보여 줌) | 'nolink'
export async function shareCompare(result: HexacoResult, comparePath: string, title: string, label: string): Promise<'shared' | 'copied' | 'cancelled' | 'prompted' | 'nolink'> {
  const code = encodeCompareCode(result)
  if (!code) return 'nolink'
  const url = `${window.location.origin}${comparePath}?f=${code}`
  if (typeof navigator.share === 'function' && isTouch()) {
    const r = await nativeShare({ title, text: title, url })
    if (r !== 'failed') return r
  }
  return (await copyText(url, label)) ? 'copied' : 'prompted'
}

// 공유·카드·비교 중 "완료"로 셀 결과 — 취소·실패·직접 복사 안내(prompted)는 완료가 아님
export const isDone = (r: string) => r === 'shared' || r === 'copied' || r === 'saved'
