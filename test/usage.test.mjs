/**
 * Standalone usage store regression for dsh-qwen-quota.
 *
 * The plugin samples the official month used-credits figure and derives the
 * daily figure from the differences between samples — no cost-meter ledger.
 * These cases pin the folding rules: baseline, same-day delta, midnight and
 * multi-day splits, cycle reset, counter reset, and the "no data yet" state.
 */
import assert from 'node:assert/strict'

const { applyUsageSample, dailyUsedFromState } = await import('../index.js')

const dayKey = ms => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const local = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()

const resetMs = local(2026, 12, 30, 19, 0)

// 1. First sample only records the baseline; nothing is invented.
{
  const t0 = local(2026, 12, 16, 10, 0)
  const { state, added } = applyUsageSample(null, { usedCredits: 9000, resetMs, nowMs: t0 })
  assert.equal(added, 0)
  assert.equal(state.lastUsedCredits, 9000)
  assert.equal(state.cycleResetMs, resetMs)
  assert.deepEqual(state.days, {})
}

// 2. Same-day delta lands on today.
{
  const t0 = local(2026, 12, 16, 10, 0)
  const t1 = local(2026, 12, 16, 11, 0)
  const prev = { version: 1, cycleResetMs: resetMs, lastUsedCredits: 9000, lastSampleMs: t0, days: {} }
  const { state, added } = applyUsageSample(prev, { usedCredits: 9050, resetMs, nowMs: t1 })
  assert.equal(added, 50)
  assert.equal(state.days[dayKey(t1)], 50)
  assert.equal(state.lastUsedCredits, 9050)
  assert.equal(state.lastSampleMs, t1)
}

// 3. A sample interval crossing midnight splits the delta by time in each day:
//    23:30 -> 00:30 is 30 minutes yesterday and 30 minutes today.
{
  const t0 = local(2026, 12, 16, 23, 30)
  const t1 = local(2026, 12, 17, 0, 30)
  const prev = { version: 1, cycleResetMs: resetMs, lastUsedCredits: 9000, lastSampleMs: t0, days: {} }
  const { state, added } = applyUsageSample(prev, { usedCredits: 9100, resetMs, nowMs: t1 })
  assert.equal(added, 100)
  assert.equal(state.days[dayKey(t0)], 50)
  assert.equal(state.days[dayKey(t1)], 50)
}

// 4. A gap over two full days (day 16 00:00 -> day 18 00:00) spreads evenly
//    over the days the interval actually covers: the 16th and the 17th.
{
  const t0 = local(2026, 12, 16, 0, 0)
  const t1 = local(2026, 12, 18, 0, 0)
  const prev = { version: 1, cycleResetMs: resetMs, lastUsedCredits: 9000, lastSampleMs: t0, days: {} }
  const { state } = applyUsageSample(prev, { usedCredits: 9200, resetMs, nowMs: t1 })
  assert.equal(state.days[dayKey(t0)], 100)
  assert.equal(state.days[dayKey(t0 + 86_400_000)], 100)
  assert.equal(state.days[dayKey(t1)], undefined)
}

// 5. A changed quota cycle starts a fresh baseline: no delta, days cleared.
{
  const t0 = local(2026, 12, 16, 10, 0)
  const prev = {
    version: 1,
    cycleResetMs: resetMs,
    lastUsedCredits: 44000,
    lastSampleMs: t0,
    days: { [dayKey(t0)]: 1200 },
  }
  const nextReset = local(2027, 1, 30, 19, 0)
  const { state, added } = applyUsageSample(prev, { usedCredits: 100, resetMs: nextReset, nowMs: t0 + 60_000 })
  assert.equal(added, 0)
  assert.equal(state.lastUsedCredits, 100)
  assert.equal(state.cycleResetMs, nextReset)
  assert.deepEqual(state.days, {})
}

// 6. The official counter going backwards is a reset, not negative usage.
{
  const t0 = local(2026, 12, 16, 10, 0)
  const prev = {
    version: 1,
    cycleResetMs: resetMs,
    lastUsedCredits: 44000,
    lastSampleMs: t0,
    days: { [dayKey(t0)]: 1200 },
  }
  const { state, added } = applyUsageSample(prev, { usedCredits: 50, resetMs, nowMs: t0 + 60_000 })
  assert.equal(added, 0)
  assert.equal(state.lastUsedCredits, 50)
  assert.deepEqual(state.days, {})
}

// 7. An unchanged counter keeps the accumulated days and advances the sample time.
{
  const t0 = local(2026, 12, 16, 10, 0)
  const t1 = local(2026, 12, 16, 11, 0)
  const prev = { version: 1, cycleResetMs: resetMs, lastUsedCredits: 9000, lastSampleMs: t0, days: { [dayKey(t0)]: 42 } }
  const { state, added } = applyUsageSample(prev, { usedCredits: 9000, resetMs, nowMs: t1 })
  assert.equal(added, 0)
  assert.equal(state.days[dayKey(t0)], 42)
  assert.equal(state.lastSampleMs, t1)
}

// 8. Unusable input leaves the stored state untouched.
{
  const prev = { version: 1, cycleResetMs: resetMs, lastUsedCredits: 9000, lastSampleMs: 1, days: {} }
  assert.equal(applyUsageSample(prev, { usedCredits: null, resetMs, nowMs: 2 }).state, prev)
  assert.equal(applyUsageSample(prev, { usedCredits: 9001, resetMs, nowMs: null }).state, prev)
}

// 9. Today's figure: recorded value, 0 after a same-day sample, null otherwise.
{
  const t0 = local(2026, 12, 16, 10, 0)
  assert.equal(dailyUsedFromState(null, t0), null)
  assert.equal(dailyUsedFromState({ lastSampleMs: t0, days: {} }, t0), 0)
  assert.equal(dailyUsedFromState({ lastSampleMs: t0 - 86_400_000, days: {} }, t0), null)
  assert.equal(dailyUsedFromState({ lastSampleMs: t0, days: { [dayKey(t0)]: 321 } }, t0), 321)
}

console.log('usage: 9 cases passed')