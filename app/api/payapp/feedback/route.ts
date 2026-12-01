import { NextRequest } from 'next/server'
import { serviceClient, UUID } from '@/lib/career/server'
import { verifyFeedback, statusFromPayState, canMoveOrder } from '@/lib/payapp'

// 페이앱 결제 알림 (feedbackurl) — 결제 완료·취소 등 상태가 바뀔 때마다 호출되고, 같은 알림이 여러 번 올 수 있음
// 응답 본문이 정확히 "SUCCESS"여야 페이앱이 재전송을 멈춘다
const text = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

export async function POST(req: NextRequest) {
  const form = new URLSearchParams(await req.text())
  if (!verifyFeedback(form)) {
    console.warn('payapp feedback rejected: credentials mismatch')
    return text('FAIL', 403)
  }

  const orderId = form.get('var1') ?? ''
  const state = Number(form.get('pay_state'))
  const price = Number(form.get('price'))
  const mulNo = form.get('mul_no') ?? ''
  if (!UUID.test(orderId) || !mulNo) return text('FAIL', 400)

  const sb = serviceClient()
  if (!sb) return text('FAIL', 503)
  const next = statusFromPayState(state)

  // 읽은 뒤 쓰기 전에 다른 알림(예: 완료와 환불이 거의 동시에)이 주문을 바꿨을 수 있음 (2026-12-01)
  // → "읽은 상태 그대로일 때만" 바꾸고, 그사이 바뀌었으면 다시 읽어서 판단
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: order, error } = await sb.from('orders').select('id, amount, status, provider_ref').eq('id', orderId).maybeSingle()
    if (error) return text('FAIL', 500)
    if (!order) return text('FAIL', 404)
    // 주문 금액과 결제 금액이 다르면 확정하지 않음 (결제창 금액 조작 방지)
    if (state === 4 && price !== order.amount) {
      console.error('payapp feedback amount mismatch', { orderId, price, amount: order.amount })
      return text('FAIL', 400)
    }
    // 다른 결제 건이 이미 이 주문에 연결돼 있으면 무시
    if (order.provider_ref && order.provider_ref !== mulNo) return text('SUCCESS')

    const now = new Date().toISOString()
    const patch: Record<string, unknown> = { provider_ref: mulNo, provider_state: state, updated_at: now }
    if (next && canMoveOrder(order.status, next)) {
      patch.status = next
      if (next === 'paid') patch.paid_at = now
      else if (next !== 'waiting') patch.cancelled_at = now
    }

    let q = sb.from('orders').update(patch).eq('id', orderId).eq('status', order.status)
    q = order.provider_ref ? q.eq('provider_ref', order.provider_ref) : q.is('provider_ref', null)
    const { data: updated, error: upErr } = await q.select('id')
    if (upErr) {
      console.error('order update failed', upErr)
      return text('FAIL', 500)
    }
    if (updated && updated.length > 0) return text('SUCCESS')
  }
  // 계속 엇갈리면 FAIL로 답해 페이앱이 나중에 다시 보내게 함
  console.warn('payapp feedback: order kept changing, will retry later', { orderId, state })
  return text('FAIL', 409)
}
