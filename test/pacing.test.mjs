/**
 * Pacing regression for dsh-qwen-quota.
 *
 * The user's own scenario is the first case: a 3% daily limit, 5 elapsed days,
 * and 20% of the month already spent must report overspending; a subscription
 * term longer than the quota cycle must not inflate the plan.
 */
import assert from 'node:assert/strict'

const DAY = 86_400_000

// The module touches the filesystem only inside apply(), so a bare import is side-effect free.
const { computePace } = await import('../index.js')

const resetMs = Date.UTC(2026, 11, 30, 16, 0, 0)

// 1. The reported case: 3% per day, 5 days in, 20% spent -> over plan.
{
  const nowMs = resetMs - 25 * DAY
  const pace = computePace({ monthUsedPct: 20, resetMs, planStartMs: null, planEndMs: null, nowMs, dailyLimitPct: 3 })
  assert.ok(pace, 'pace must exist')
  assert.equal(pace.cycleDays, 30, 'quota cycle is 30 days')
  assert.equal(pace.elapsedDays, 5, 'five days elapsed')
  assert.equal(pace.expectedPct, 15, 'plan is 15%')
  assert.equal(pace.deltaPct, 5, 'ahead of plan by 5 points')
  assert.equal(pace.overPace, true, 'must flag overspending')
  assert.equal(pace.projectedPct, 120, 'projection reaches 120%')
  assert.equal(pace.willRunOut, true, 'the cycle will not last')
}

// 2. Spending exactly on plan is not an overspend.
{
  const nowMs = resetMs - 20 * DAY
  const pace = computePace({ monthUsedPct: 30, resetMs, planStartMs: null, planEndMs: null, nowMs, dailyLimitPct: 3 })
  assert.equal(pace.expectedPct, 30)
  assert.equal(pace.overPace, false)
  assert.equal(pace.projectedPct, 90)
  assert.equal(pace.willRunOut, false)
}

// 3. A longer subscription term must not stretch the quota cycle.
{
  const nowMs = resetMs - 25 * DAY
  const pace = computePace({
    monthUsedPct: 20,
    resetMs,
    planStartMs: resetMs - 62 * DAY, // paid term started two cycles ago
    planEndMs: resetMs + 1 * DAY,
    nowMs,
    dailyLimitPct: 3,
  })
  assert.equal(pace.cycleDays, 30, 'term length is ignored')
  assert.equal(pace.elapsedDays, 5)
}

// 4. A fresh subscription inside the cycle anchors the cycle to its start.
{
  const nowMs = resetMs - 23 * DAY
  const pace = computePace({
    monthUsedPct: 10,
    resetMs,
    planStartMs: resetMs - 28 * DAY, // started 5 days ago, inside the 30-day cycle
    planEndMs: resetMs + 2 * DAY,
    nowMs,
    dailyLimitPct: 3,
  })
  assert.equal(pace.elapsedDays, 5, 'elapsed counts from the subscription start')
  assert.equal(pace.expectedPct, 15)
  assert.equal(pace.overPace, false, '10% used against a 15% plan')
}

// 5. A zero day budget cannot divide by zero or invent a projection.
{
  const pace = computePace({ monthUsedPct: 12, resetMs, planStartMs: null, planEndMs: null, nowMs: resetMs, dailyLimitPct: 3 })
  assert.equal(pace.elapsedDays, 30, 'elapsed clamps to the cycle length')
  assert.equal(pace.expectedPct, 90)
}

// 6. Missing inputs yield null instead of a fabricated plan.
assert.equal(computePace({ monthUsedPct: null, resetMs, nowMs: Date.now(), dailyLimitPct: 3 }), null)
assert.equal(computePace({ monthUsedPct: 10, resetMs: null, planEndMs: null, nowMs: Date.now(), dailyLimitPct: 3 }), null)

console.log('pacing: 6 cases passed')