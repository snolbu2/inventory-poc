/**
 * Issue #5 — 팝업 종료일 경과 후 상태 판정
 *
 * 근거: Issue #5 (개별 작업 SSOT — docs/harness/00-ssot.md §03)
 *       종료일은 그 날짜까지 포함한다. 다음 날 00:00 KST 부터 종료로 판정한다.
 * 규약: docs/harness/02-verification.md §2 Issue 전용 테스트
 *
 * 시각을 인자로 고정해서 돌린다. 서버 시간대(UTC)에 결과가 흔들리면 안 된다.
 */
import { describe, expect, it } from 'vitest'
import { isPopupEnded, popupStatusLabel } from '@/lib/popup'
import { POPUP_STATUS } from '@/lib/constants'

/** 종료일 D = 2026-08-25 (날짜만, UTC 자정 고정) */
const END = new Date(Date.UTC(2026, 7, 25))

/** KST 벽시계 시각을 실제 순간으로 — KST = UTC+9 */
const kst = (y: number, m: number, d: number, hour: number, min = 0) =>
  new Date(Date.UTC(y, m - 1, d, hour - 9, min))

describe('Issue #5 팝업 종료일 판정', () => {
  it('종료일 D의 23:59 KST에는 팝업이 종료 상태가 아니다', () => {
    expect(isPopupEnded(END, kst(2026, 8, 25, 23, 59))).toBe(false)
  })

  it('종료일 다음 날 00:00 KST부터 팝업이 종료 상태다', () => {
    // KST 2026-08-26 00:00 = UTC 2026-08-25 15:00.
    // UTC 달력으로 판정하면 아직 D 라서 false 가 나온다 — 그 구현을 여기서 잡는다.
    const boundary = kst(2026, 8, 26, 0, 0)
    expect(boundary.toISOString()).toBe('2026-08-25T15:00:00.000Z')
    expect(isPopupEnded(END, boundary)).toBe(true)
  })

  it('종료일 다음 날 이후에도 팝업은 종료 상태다', () => {
    expect(isPopupEnded(END, kst(2026, 8, 27, 9, 0))).toBe(true)
    expect(isPopupEnded(END, kst(2026, 12, 31, 12, 0))).toBe(true)
  })

  it('종료일이 현재 날짜보다 미래이면 기존 상태가 유지된다', () => {
    const now = kst(2026, 8, 20, 12, 0) // 종료일 5일 전
    expect(isPopupEnded(END, now)).toBe(false)

    // 기존 상태값과 문구가 그대로다 — 저장된 상태를 건드리지 않는다
    expect(popupStatusLabel(POPUP_STATUS.PREP, false)).toBe('준비')
    expect(popupStatusLabel(POPUP_STATUS.ACTIVE, false)).toBe('진행 중')
    expect(popupStatusLabel(POPUP_STATUS.SETTLING, false)).toBe('정산 중')
    // 정산까지 끝난 팝업은 기간과 무관하게 종료다
    expect(popupStatusLabel(POPUP_STATUS.CLOSED, true)).toBe('종료')
  })
})
