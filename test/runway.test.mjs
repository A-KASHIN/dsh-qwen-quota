/**
 * Runway regression for dsh-qwen-quota.
 *
 * The runway answers one question: how many whole days will the remaining
 * credits last at the user's own daily limit (a percentage of the monthly
 * quota)? The number is floored — "25 days" means 25 full days, never a
 * fraction rounded up.
 */
import assert from 'node:assert/strict'

// The module touches the filesystem only inside apply(), so a bare import is side-effect free.
const { computeRunway } = await import('../index.js')

// 1. The reported case: 45 000 total credits, 3% daily limit and 34 906 left
//    gives 1 350 credits per day and 25 whole days.
{
  const runway = computeRunway({ remainingCredits: 34906, totalCredits: 45000, dailyLimitPct: 3 })
  assert.ok(runway, 'runway must exist')
  assert.equal(runway.dailyLimitCredits, 1350, '3% of 45 000 is 1 350')
  assert.equal(runway.days, 25, '34 906 / 1 350 floored is 25')
}

// 2. Less than one full day is zero whole days, not one.
{
  const runway = computeRunway({ remainingCredits: 1000, totalCredits: 45000, dailyLimitPct: 3 })
  assert.equal(runway.days, 0, '1 000 credits at 1 350 per day is zero whole days')
}

// 3. An exact multiple stays exact.
{
  const runway = computeRunway({ remainingCredits: 2700, totalCredits: 45000, dailyLimitPct: 3 })
  assert.equal(runway.days, 2, '2 700 credits at 1 350 per day is two whole days')
}

// 4. A 1% daily limit on the same remainder lasts three times longer.
{
  const runway = computeRunway({ remainingCredits: 34906, totalCredits: 45000, dailyLimitPct: 1 })
  assert.equal(runway.days, 77, '34 906 / 450 floored is 77')
}

// 5. Zero remaining is zero days.
{
  const runway = computeRunway({ remainingCredits: 0, totalCredits: 45000, dailyLimitPct: 3 })
  assert.equal(runway.days, 0, 'an empty quota lasts no days')
}

// 6. No daily limit means no answer; the card hides the line instead of inventing one.
assert.equal(computeRunway({ remainingCredits: 34906, totalCredits: 45000, dailyLimitPct: 0 }), null)

// 7. Missing or unusable inputs yield null rather than a fabricated number.
assert.equal(computeRunway({ remainingCredits: null, totalCredits: 45000, dailyLimitPct: 3 }), null)
assert.equal(computeRunway({ remainingCredits: 34906, totalCredits: 0, dailyLimitPct: 3 }), null)
assert.equal(computeRunway({ remainingCredits: 34906, totalCredits: 45000, dailyLimitPct: Number.NaN }), null)

console.log('runway: 7 cases passed')