// 공용 색 토큰 — 화면마다 따로 정의하던 글자색을 한 곳에서 관리 (2026-10-31)
// 원형 그림(검은 바탕 · 금박 · 촛불빛 유화)에서 뽑은 팔레트. 대비는 바탕 INK 기준 WCAG AA(일반 4.5:1)를 지킨다.
//   TEXT  아이보리 100%  ≈ 16:1  제목·핵심 본문
//   MUTED 아이보리 72%   ≈ 8:1   일반 본문·설명
//   FAINT 아이보리 60%   ≈ 6:1   보조 안내의 최저선 (이보다 흐린 글자색은 쓰지 않는다)
// 금색은 브랜드·주 행동·섹션 라벨에만. 선택 상태는 금색 채움 대신 테두리·굵기로 표시한다.
export const INK = '#0b0910'
export const GOLD = '#c8a030'
export const GOLD_BRIGHT = '#e2c064'          // 작은 금색 글자(라벨)는 이 색 — GOLD보다 대비가 높음
export const GOLD_SOFT = 'rgba(200,160,48,0.28)' // 테두리·구분선 (글자에는 쓰지 않음)
export const TEXT = '#efe6d2'
export const MUTED = 'rgba(239,230,210,0.72)'
export const FAINT = 'rgba(239,230,210,0.6)'
export const GOLD_BUTTON = 'linear-gradient(135deg, #a8781f 0%, #e2c064 50%, #a8781f 100%)'
