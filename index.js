/**
 * Qwen Token Plan quota card — Host half (standalone).
 *
 * Reads the official Qwen Cloud token-plan quota over the console gateway
 * (`<region>-cs-data.qwencloud.com`) and keeps its own per-day usage store:
 * every refresh observes the official month used-credits figure, and the
 * difference between samples is split over the days it spans. No external
 * ledger, no token price table.
 *
 * The session cookie lives in the credentials store when available and in
 * `$DSH_HOME/storages/qwen-quota/cookie.txt` otherwise. It is never written
 * to plugin configuration, so it never reaches the browser.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const inject = ['webServer']

const CREDENTIAL_KEY = 'QWENCLOUD_COOKIE'
const LEGACY_CREDENTIAL_KEY = 'QWENCLOUD_COOKIE_V2'
const ROUTE_BASE = '/qwen-quota'
const DAY_MS = 86_400_000

const DEFAULTS = {
  region: 'ap-southeast-1',
  language: 'en-US',
  dailyLimitPct: 3,
  warnPct: 70,
  critPct: 90,
  refreshMinutes: 15,
  notify: true,
  displayMode: 'full',
  uiLanguage: 'auto',
}

const dshHome = () => process.env.DSH_HOME || join(homedir(), '.dsh')
const storageDir = () => join(dshHome(), 'storages', 'qwen-quota')
const cookiePath = () => join(storageDir(), 'cookie.txt')
const usagePath = () => join(storageDir(), 'usage.json')
const legacyStorageDir = () => join(dshHome(), 'storages', 'qwen-quota-v2')
const legacyCookiePath = () => join(legacyStorageDir(), 'cookie.txt')
const legacyUsagePath = () => join(legacyStorageDir(), 'usage.json')

const num = value => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

/** Recursively locate the first object matching `predicate`, unwrapping JSON-in-string envelopes. */
function findObject(value, predicate, depth = 0) {
  if (depth > 10) return null
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text.startsWith('{') && !text.startsWith('[')) return null
    try {
      return findObject(JSON.parse(text), predicate, depth + 1)
    } catch {
      return null
    }
  }
  if (value === null || typeof value !== 'object') return null
  if (!Array.isArray(value) && predicate(value)) return value
  for (const child of Object.values(value)) {
    const hit = findObject(child, predicate, depth + 1)
    if (hit) return hit
  }
  return null
}

const isUsage = value => 'per1MonthUsedCredits' in value || 'per1MonthPercentage' in value
const isSubscription = value => 'specCode' in value || ('endTime' in value && 'startTime' in value)
const isQuotaConfig = value => 'standard' in value || 'essential' in value

function localDayKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function readFileTrimmed(file) {
  try {
    return readFileSync(file, 'utf8').trim()
  } catch {
    return ''
  }
}

async function readCookie(ctx) {
  const credentials = ctx.get('credentials')
  if (credentials !== undefined) {
    // Own key first; the v1 plugin's key is read as a migration fallback so an
    // existing installation keeps working without re-pasting the cookie.
    for (const key of [CREDENTIAL_KEY, LEGACY_CREDENTIAL_KEY]) {
      try {
        const hit = await credentials.resolve(key)
        if (typeof hit?.value === 'string' && hit.value.trim() !== '') return hit.value.trim()
      } catch {
        // try the next key / file
      }
    }
  }
  return readFileTrimmed(cookiePath()) || readFileTrimmed(legacyCookiePath())
}

async function writeCookie(ctx, value) {
  const credentials = ctx.get('credentials')
  if (credentials !== undefined) {
    try {
      await credentials.set(CREDENTIAL_KEY, value)
      return 'credentials'
    } catch {
      // fall through to the file store
    }
  }
  const file = cookiePath()
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, value, { encoding: 'utf8', mode: 0o600 })
  return 'file'
}

async function clearCookie(ctx) {
  const credentials = ctx.get('credentials')
  if (credentials !== undefined) {
    for (const key of [CREDENTIAL_KEY, LEGACY_CREDENTIAL_KEY]) {
      try {
        await credentials.unset(key)
      } catch {
        // already absent
      }
    }
  }
  try {
    writeFileSync(cookiePath(), '', { encoding: 'utf8' })
  } catch {
    // the file store may not exist
  }
}

function readUsageState() {
  // The canonical store is storages/qwen-quota/usage.json. The v2 development
  // copy kept it under storages/qwen-quota-v2/usage.json; read that as a
  // migration fallback so its accumulated daily figure survives the rename.
  for (const file of [usagePath(), legacyUsagePath()]) {
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      if (parsed && typeof parsed === 'object' && parsed.days && typeof parsed.days === 'object') return parsed
    } catch {
      // try the next location
    }
  }
  return null
}

function writeUsageState(state) {
  try {
    mkdirSync(dirname(usagePath()), { recursive: true })
    const temp = `${usagePath()}.tmp-${process.pid}`
    writeFileSync(temp, JSON.stringify(state), 'utf8')
    renameSync(temp, usagePath())
  } catch {
    // keep the in-memory state usable even when the store cannot be written
  }
}

/** Split `delta` over the local calendar days overlapped by [startMs, endMs]. */
function splitAcrossDays(startMs, endMs, delta) {
  const shares = {}
  if (!(endMs > startMs)) {
    const key = localDayKey(new Date(endMs))
    shares[key] = delta
    return shares
  }
  const total = endMs - startMs
  let cursor = startMs
  while (cursor < endMs) {
    const date = new Date(cursor)
    const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime()
    const segmentEnd = Math.min(endMs, nextMidnight)
    const key = localDayKey(date)
    shares[key] = (shares[key] ?? 0) + (delta * (segmentEnd - cursor)) / total
    cursor = segmentEnd
  }
  return shares
}

/** Today's recorded credits, or null when we have not sampled today at all. */
export function dailyUsedFromState(usageState, nowMs) {
  const today = localDayKey(new Date(nowMs))
  const recorded = num(usageState?.days?.[today])
  if (recorded !== null) return recorded
  const lastSampleMs = num(usageState?.lastSampleMs)
  if (lastSampleMs !== null && localDayKey(new Date(lastSampleMs)) === today) return 0
  return null
}

/**
 * Fold one observed official used-credits sample into the per-day usage store.
 *
 * The official month counter only grows within a quota cycle, so the
 * difference between two samples is the credits spent in between. That
 * difference is split across the local days the interval overlaps, in
 * proportion to the time spent in each day. The first sample, a changed cycle
 * (`resetMs`), and an official counter going backwards (a reset) only reset
 * the baseline: no credits are invented.
 *
 * @param {object|null} previous - stored state, or null on the first sample.
 * @param {{usedCredits:number, resetMs:number|null, nowMs:number}} sample
 * @returns {{state:object|null, added:number}}
 */
export function applyUsageSample(previous, { usedCredits, resetMs, nowMs }) {
  const used = num(usedCredits)
  const now = num(nowMs)
  const cycle = num(resetMs)
  if (used === null || now === null) return { state: previous ?? null, added: 0 }

  const previousUsed = num(previous?.lastUsedCredits)
  const cycleChanged = Boolean(previous) && previous.cycleResetMs !== cycle
  const decreased = previousUsed !== null && used + 1e-9 < previousUsed
  if (!previous || previousUsed === null || cycleChanged || decreased) {
    return {
      state: { version: 1, cycleResetMs: cycle, lastUsedCredits: used, lastSampleMs: now, days: {} },
      added: 0,
    }
  }

  const delta = used - previousUsed
  const lastSampleMs = num(previous.lastSampleMs) ?? now
  if (!(delta > 0)) {
    return { state: { ...previous, lastUsedCredits: used, lastSampleMs: now }, added: 0 }
  }
  const shares = splitAcrossDays(lastSampleMs, now, delta)
  const days = { ...(previous.days ?? {}) }
  for (const [key, share] of Object.entries(shares)) {
    days[key] = Math.round(((num(days[key]) ?? 0) + share) * 1e6) / 1e6
  }
  return {
    state: { version: 1, cycleResetMs: cycle, lastUsedCredits: used, lastSampleMs: now, days },
    added: delta,
  }
}

function buildCornerstone(region) {
  const dashboard = `https://home.qwencloud.com/analytics/token-plan/individual?region=${region}`
  return {
    feTraceId: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    feURL: dashboard,
    protocol: 'V2',
    console: 'ONE_CONSOLE',
    productCode: 'p_efm',
    domain: 'home.qwencloud.com',
    consoleSite: 'QWENCLOUD',
    xsp_lang: 'en-US',
  }
}

/** POST one console gateway call and return the envelope payload. */
async function callGateway({ api, cookie, region, language, extraData = {} }) {
  const host = `${region}-cs-data.qwencloud.com`
  const url = `https://${host}/data/api.json?product=sfm_bailian&action=IntlBroadScopeAspnGateway&api=${encodeURIComponent(api)}`
  const params = JSON.stringify({
    Api: api,
    V: '1.0',
    Data: { ...extraData, cornerstoneParam: buildCornerstone(region) },
  })
  const body = new URLSearchParams({
    product: 'sfm_bailian',
    action: 'IntlBroadScopeAspnGateway',
    sec_token: '',
    region,
    language,
    params,
  }).toString()
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'https://home.qwencloud.com',
      referer: `https://home.qwencloud.com/analytics/token-plan/individual?region=${region}`,
      accept: 'application/json, text/plain, */*',
    },
    body,
    signal: AbortSignal.timeout(30_000),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`gateway HTTP ${response.status}`)
  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    throw new Error('gateway returned invalid JSON')
  }
  const gatewayError = findObject(payload, value => typeof value?.errorCode === 'string' && value.errorCode !== '')
  if (gatewayError && /login/i.test(gatewayError.errorCode)) {
    const error = new Error('cookie rejected (login required)')
    error.code = 'AUTH'
    throw error
  }
  return payload
}

function parseUsage(payload) {
  const node = findObject(payload, isUsage)
  if (!node) {
    const error = new Error('usage payload has no monthly window')
    error.code = 'PARSE'
    throw error
  }
  const total = num(node.per1MonthTotalCredits)
  const used = num(node.per1MonthUsedCredits)
  const ratio = num(node.per1MonthPercentage)
  const usedPct = used !== null && total ? (used / total) * 100 : ratio !== null ? ratio * 100 : null
  return {
    usedCredits: used,
    totalCredits: total,
    usedPct: usedPct === null ? null : Math.round(usedPct * 100) / 100,
    remainingCredits: used !== null && total !== null ? total - used : null,
    resetMs: num(node.per1MonthResetTime),
  }
}

function parseSubscription(payload) {
  const node = findObject(payload, isSubscription)
  if (!node) return null
  return {
    tier: typeof node.specCode === 'string' ? node.specCode : null,
    status: typeof node.status === 'string' ? node.status : null,
    autoRenew: node.autoRenewFlag === true,
    startMs: num(node.startTime),
    endMs: num(node.endTime),
    remainingDays: num(node.remainingDays),
  }
}

function parseQuotaConfig(payload) {
  const node = findObject(payload, isQuotaConfig)
  return node ?? null
}

/**
 * How many WHOLE days the remaining credits last at the user's own daily
 * limit. Floored on purpose: the card must never promise a day the quota
 * cannot cover.
 *
 * @param {object} input - remaining credits, monthly total, daily limit in percent.
 * @returns {{days: number, dailyLimitCredits: number}|null}
 */
export function computeRunway({ remainingCredits, totalCredits, dailyLimitPct }) {
  if (!Number.isFinite(remainingCredits) || remainingCredits < 0) return null
  if (!Number.isFinite(totalCredits) || totalCredits <= 0) return null
  if (!Number.isFinite(dailyLimitPct) || dailyLimitPct <= 0) return null
  const dailyLimitCredits = (totalCredits * dailyLimitPct) / 100
  if (!(dailyLimitCredits > 0)) return null
  return { days: Math.floor(remainingCredits / dailyLimitCredits), dailyLimitCredits }
}

/**
 * Plan-versus-actual over the MONTHLY QUOTA cycle, not the subscription term:
 * a paid term can span several quota cycles, and only the quota cycle makes
 * "daily limit × elapsed days" a meaningful plan.
 *
 * @param {object} input - monthly percent, quota reset, subscription bounds, now, daily limit.
 * @returns {object|null} cycle and pacing figures, or null when the cycle is unusable.
 */
export function computePace({ monthUsedPct, resetMs, planStartMs, planEndMs, nowMs, dailyLimitPct }) {
  const cycleEndMs = resetMs ?? planEndMs ?? null
  if (monthUsedPct === null || monthUsedPct === undefined || cycleEndMs === null) return null
  const nominalStart = cycleEndMs - 30 * DAY_MS
  // A brand-new subscription starts inside the current quota cycle.
  const cycleStartMs = planStartMs && planStartMs > nominalStart ? planStartMs : nominalStart
  if (!(cycleEndMs > cycleStartMs)) return null

  const cycleDays = (cycleEndMs - cycleStartMs) / DAY_MS
  const elapsedDays = clamp((nowMs - cycleStartMs) / DAY_MS, 0, cycleDays)
  const expectedPct = dailyLimitPct * elapsedDays
  const projectedPct = elapsedDays > 0 ? (monthUsedPct / elapsedDays) * cycleDays : null
  return {
    cycleDays: Math.round(cycleDays * 100) / 100,
    elapsedDays: Math.round(elapsedDays * 100) / 100,
    expectedPct: Math.round(expectedPct * 100) / 100,
    deltaPct: Math.round((monthUsedPct - expectedPct) * 100) / 100,
    projectedPct: projectedPct === null ? null : Math.round(projectedPct * 10) / 10,
    overPace: monthUsedPct > expectedPct + 0.05,
    willRunOut: projectedPct !== null && projectedPct > 100,
  }
}

function buildSnapshot(state, config, usageState, nowMs) {
  const { month, plan, quotaConfig, cookieConfigured, fetchedAt, error } = state
  const snapshot = {
    ok: error === null,
    error,
    fetchedAt,
    stale: error !== null && month !== null,
    hasCookie: cookieConfigured,
    config: {
      dailyLimitPct: config.dailyLimitPct,
      warnPct: config.warnPct,
      critPct: config.critPct,
      refreshMinutes: config.refreshMinutes,
      notify: config.notify !== false,
      displayMode: config.displayMode === 'compact' ? 'compact' : 'full',
      uiLanguage: ['auto', 'ru', 'en'].includes(config.uiLanguage) ? config.uiLanguage : 'auto',
    },
    month,
    plan,
    quotaConfig,
    daily: null,
    runway: null,
    pace: null,
  }
  if (month === null) return snapshot

  const limitPct = config.dailyLimitPct
  const limitCredits = month.totalCredits !== null ? (limitPct / 100) * month.totalCredits : null

  // Own daily fact: the credits recorded in our usage store for today. The
  // store exists only once the plugin has sampled the official month counter;
  // before that there is no local figure and the card says so.
  const usedCredits = dailyUsedFromState(usageState, nowMs)
  snapshot.daily = {
    limitPct,
    limitCredits,
    usedCredits,
    source: usedCredits === null ? 'none' : 'self',
  }

  // Remaining credits at the user's own daily limit, in whole days.
  snapshot.runway = computeRunway({
    remainingCredits: month.remainingCredits,
    totalCredits: month.totalCredits,
    dailyLimitPct: limitPct,
  })

  // Pacing uses the monthly quota cycle; the subscription term only marks the
  // real start of a cycle that begins after the term started.
  snapshot.pace = computePace({
    monthUsedPct: month.usedPct,
    resetMs: month.resetMs,
    planStartMs: plan?.startMs ?? null,
    planEndMs: plan?.endMs ?? null,
    nowMs,
    dailyLimitPct: limitPct,
  })
  return snapshot
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export function apply(ctx, rawConfig) {
  const config = { ...DEFAULTS, ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}) }
  const log = (...args) => ctx.logger?.('qwen-quota')?.info?.(...args)

  const state = { month: null, plan: null, quotaConfig: null, cookieConfigured: false, fetchedAt: 0, error: null }
  let usage = readUsageState()
  let inFlight = null
  let disposed = false

  async function refresh() {
    const cookie = await readCookie(ctx)
    state.cookieConfigured = cookie !== ''
    if (cookie === '') {
      state.error = 'no-cookie'
      return state
    }
    try {
      const common = { cookie, region: config.region, language: config.language }
      const usagePayload = await callGateway({
        ...common,
        api: 'zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage',
      })
      state.month = parseUsage(usagePayload)

      // Fold this official sample into the standalone per-day usage store.
      const sampled = applyUsageSample(usage, {
        usedCredits: state.month.usedCredits,
        resetMs: state.month.resetMs,
        nowMs: Date.now(),
      })
      if (sampled.state !== usage) {
        usage = sampled.state
        if (usage !== null) writeUsageState(usage)
      }

      // Subscription and quota-config are optional: a failure must not void the
      // monthly window that already answered.
      try {
        const subscriptionPayload = await callGateway({
          ...common,
          api: 'zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/subscription',
        })
        state.plan = parseSubscription(subscriptionPayload)
      } catch {
        state.plan = state.plan ?? null
      }
      try {
        const quotaPayload = await callGateway({
          ...common,
          api: 'zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/quota-config',
        })
        state.quotaConfig = parseQuotaConfig(quotaPayload)
      } catch {
        state.quotaConfig = state.quotaConfig ?? null
      }

      state.error = null
      state.fetchedAt = Date.now()
    } catch (error) {
      state.error = error?.code === 'AUTH' ? 'auth' : error?.code === 'PARSE' ? 'parse' : 'network'
      state.cookieConfigured = cookie !== ''
    }
    return state
  }

  function snapshot() {
    return buildSnapshot(
      { ...state, cookieConfigured: state.cookieConfigured },
      {
        ...config,
        dailyLimitPct: clamp(Number(config.dailyLimitPct) || 0, 0, 100),
        warnPct: clamp(Number(config.warnPct) || DEFAULTS.warnPct, 1, 100),
        critPct: clamp(Number(config.critPct) || DEFAULTS.critPct, 1, 100),
        refreshMinutes: clamp(Number(config.refreshMinutes) || DEFAULTS.refreshMinutes, 1, 1440),
        notify: config.notify !== false,
        displayMode: config.displayMode === 'compact' ? 'compact' : 'full',
        uiLanguage: ['auto', 'ru', 'en'].includes(config.uiLanguage) ? config.uiLanguage : 'auto',
      },
      usage,
      Date.now(),
    )
  }

  const ensureFresh = maxAgeMs => {
    if (inFlight) return inFlight
    if (state.fetchedAt !== 0 && Date.now() - state.fetchedAt < maxAgeMs && state.error === null) {
      return Promise.resolve(state)
    }
    inFlight = refresh().finally(() => {
      inFlight = null
    })
    return inFlight
  }

  const webServer = ctx.get('webServer')
  if (webServer === undefined) {
    ctx.logger?.('qwen-quota')?.warn?.('webServer service unavailable; quota card stays offline')
    return
  }

  const disposers = []
  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/snapshot`,
      resource: async () => {
        const maxAge = clamp(Number(config.refreshMinutes) || DEFAULTS.refreshMinutes, 1, 1440) * 60_000
        if (inFlight) await inFlight
        else if (state.fetchedAt === 0) await ensureFresh(0)
        return json(snapshot())
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/refresh`,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'POST' })
          res.end()
          return
        }
        await ensureFresh(-1)
        const body = JSON.stringify(snapshot())
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(body)
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/cookie`,
      handler: async (req, res) => {
        if (req.method === 'DELETE') {
          await clearCookie(ctx)
          state.cookieConfigured = false
          state.error = 'no-cookie'
          state.fetchedAt = 0
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify({ ok: true, snapshot: snapshot() }))
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'POST, DELETE' })
          res.end()
          return
        }
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > 32 * 1024) {
            res.writeHead(413)
            res.end()
            return
          }
          chunks.push(chunk)
        }
        const value = Buffer.concat(chunks).toString('utf8').trim()
        if (value === '' || !/^[^=]+=.+/.test(value)) {
          res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ ok: false, error: 'cookie value looks invalid' }))
          return
        }
        const stored = await writeCookie(ctx, value)
        state.fetchedAt = 0
        state.error = null
        await ensureFresh(-1)
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify({ ok: state.error === null, stored, snapshot: snapshot() }))
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/limit`,
      handler: async (req, res) => {
        const reply = (status, payload) => {
          res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify(payload))
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'POST' })
          res.end()
          return
        }
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > 8 * 1024) {
            reply(413, { ok: false, error: 'payload too large' })
            return
          }
          chunks.push(chunk)
        }
        let value
        try {
          value = Number(JSON.parse(Buffer.concat(chunks).toString('utf8')).dailyLimitPct)
        } catch {
          reply(400, { ok: false, error: 'invalid JSON body' })
          return
        }
        if (!Number.isFinite(value) || value < 0 || value > 100) {
          reply(400, { ok: false, error: 'dailyLimitPct must be between 0 and 100' })
          return
        }
        // The documented way for a plugin to change its own row config: the
        // editor validates, serializes the write and rejects an overridden layer.
        const entry = ctx.fiber?.entry
        const editor = ctx.get('configEditor')
        if (entry === undefined || editor === undefined) {
          reply(409, { ok: false, error: 'configuration cannot be saved in this profile' })
          return
        }
        try {
          await editor.edit(entry, current => ({ ...current, dailyLimitPct: value }))
        } catch (cause) {
          reply(409, { ok: false, error: String(cause?.message ?? cause) })
          return
        }
        reply(200, { ok: true, dailyLimitPct: value })
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/notify`,
      handler: async (req, res) => {
        const reply = (status, payload) => {
          res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify(payload))
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'POST' })
          res.end()
          return
        }
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > 8 * 1024) {
            reply(413, { ok: false, error: 'payload too large' })
            return
          }
          chunks.push(chunk)
        }
        let value
        try {
          value = JSON.parse(Buffer.concat(chunks).toString('utf8')).notify
        } catch {
          reply(400, { ok: false, error: 'invalid JSON body' })
          return
        }
        if (typeof value !== 'boolean') {
          reply(400, { ok: false, error: 'notify must be a boolean' })
          return
        }
        // Same documented path as /limit: the editor validates and serializes
        // the write into the plugin's own config row.
        const entry = ctx.fiber?.entry
        const editor = ctx.get('configEditor')
        if (entry === undefined || editor === undefined) {
          reply(409, { ok: false, error: 'configuration cannot be saved in this profile' })
          return
        }
        try {
          await editor.edit(entry, current => ({ ...current, notify: value }))
        } catch (cause) {
          reply(409, { ok: false, error: String(cause?.message ?? cause) })
          return
        }
        reply(200, { ok: true, notify: value })
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: `${ROUTE_BASE}/settings`,
      handler: async (req, res) => {
        const reply = (status, payload) => {
          res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify(payload))
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { allow: 'POST' })
          res.end()
          return
        }
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > 8 * 1024) {
            reply(413, { ok: false, error: 'payload too large' })
            return
          }
          chunks.push(chunk)
        }
        let input
        try {
          input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          reply(400, { ok: false, error: 'invalid JSON body' })
          return
        }
        if (input === null || typeof input !== 'object' || Array.isArray(input)) {
          reply(400, { ok: false, error: 'body must be an object' })
          return
        }
        const patch = {}
        const numberIn = (key, low, high) => {
          if (input[key] === undefined) return true
          const value = Number(input[key])
          if (!Number.isFinite(value) || value < low || value > high) return false
          patch[key] = value
          return true
        }
        if (!numberIn('dailyLimitPct', 0, 100)) {
          reply(400, { ok: false, error: 'dailyLimitPct must be between 0 and 100' })
          return
        }
        if (!numberIn('warnPct', 1, 100) || !numberIn('critPct', 1, 100)) {
          reply(400, { ok: false, error: 'warnPct and critPct must be between 1 and 100' })
          return
        }
        if (!numberIn('refreshMinutes', 1, 1440)) {
          reply(400, { ok: false, error: 'refreshMinutes must be between 1 and 1440' })
          return
        }
        const nextWarn = patch.warnPct ?? Number(config.warnPct)
        const nextCrit = patch.critPct ?? Number(config.critPct)
        if (!(nextWarn < nextCrit)) {
          reply(400, { ok: false, error: 'warnPct must be lower than critPct' })
          return
        }
        if (input.notify !== undefined) {
          if (typeof input.notify !== 'boolean') {
            reply(400, { ok: false, error: 'notify must be a boolean' })
            return
          }
          patch.notify = input.notify
        }
        if (input.displayMode !== undefined) {
          if (input.displayMode !== 'full' && input.displayMode !== 'compact') {
            reply(400, { ok: false, error: 'displayMode must be full or compact' })
            return
          }
          patch.displayMode = input.displayMode
        }
        if (input.uiLanguage !== undefined) {
          if (!['auto', 'ru', 'en'].includes(input.uiLanguage)) {
            reply(400, { ok: false, error: 'uiLanguage must be auto, ru or en' })
            return
          }
          patch.uiLanguage = input.uiLanguage
        }
        if (Object.keys(patch).length === 0) {
          reply(400, { ok: false, error: 'no settings to save' })
          return
        }
        const entry = ctx.fiber?.entry
        const editor = ctx.get('configEditor')
        if (entry === undefined || editor === undefined) {
          reply(409, { ok: false, error: 'configuration cannot be saved in this profile' })
          return
        }
        try {
          await editor.edit(entry, current => ({ ...current, ...patch }))
        } catch (cause) {
          reply(409, { ok: false, error: String(cause?.message ?? cause) })
          return
        }
        reply(200, { ok: true, saved: patch })
      },
    }),
  )

  const timer = setInterval(
    () => {
      if (disposed) return
      ensureFresh(-1).catch(() => {})
    },
    clamp(Number(config.refreshMinutes) || DEFAULTS.refreshMinutes, 1, 1440) * 60_000,
  )
  if (typeof timer.unref === 'function') timer.unref()
  disposers.push(() => clearInterval(timer))

  const kick = setTimeout(() => {
    if (!disposed) ensureFresh(-1).catch(() => {})
  }, 3_000)
  if (typeof kick.unref === 'function') kick.unref()
  disposers.push(() => clearTimeout(kick))

  ctx.effect(() => () => {
    disposed = true
    for (const dispose of disposers.reverse()) {
      try {
        dispose()
      } catch {
        // a disposed route is already gone
      }
    }
  }, 'qwen-quota: routes and timers')

  log('quota card host ready', ROUTE_BASE)
}