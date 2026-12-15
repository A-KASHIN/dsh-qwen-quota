window.__ModuleLoader__.load({
  id: 'dsh-qwen-quota',
  factory(require) {
    const React = require('react')
    const { createElement: h, useCallback, useEffect, useMemo, useState } = React

    const SNAPSHOT_URL = '/qwen-quota/snapshot'
    const REFRESH_URL = '/qwen-quota/refresh'

    const TEXT = {
      ru: {
        title: 'Qwen Token Plan',
        month: 'Месяц',
        day: 'День',
        limit: 'лимит',
        noLimit: 'лимит не задан',
        remaining: 'ост.',
        plan: 'план',
        fact: 'факт',
        overPace: 'Перерасход',
        forecast: 'прогноз',
        willRunOut: 'к концу цикла подписки может не хватить',
        resetIn: 'До сброса месяца',
        noLocal: 'нет локальных данных',
        refresh: 'обновить',
        noCookie: 'Cookie не задан',
        cookieHint: 'Откройте home.qwencloud.com, скопируйте Cookie из DevTools и отправьте POST на /qwen-quota/cookie.',
        authFailed: 'Cookie отклонён сервером — обновите его',
        parseFailed: 'Не удалось разобрать ответ API',
        netFailed: 'Ошибка запроса к Qwen Cloud',
        noAutoRenew: 'автопродление выкл',
        loading: 'загрузка…',
        expiresIn: 'подписка до',
        notifyEnable: 'включить уведомления',
        notifyTitle: 'Qwen: перерасход квоты',
        notifyDisable: 'выключить уведомления',
        notifyBlocked: 'Уведомления заблокированы в настройках браузера',
        perDay: '%/день',
        runway: 'Хватит на',
        daysUnit: 'дн.',
        langSwitch: 'English version',
      },
      en: {
        title: 'Qwen Token Plan',
        month: 'Month',
        day: 'Day',
        limit: 'limit',
        noLimit: 'no limit set',
        remaining: 'left',
        plan: 'plan',
        fact: 'actual',
        overPace: 'Overspending',
        forecast: 'forecast',
        willRunOut: 'the cycle may not last',
        resetIn: 'Month resets in',
        noLocal: 'no local data',
        refresh: 'refresh',
        noCookie: 'Cookie is not set',
        cookieHint: 'Open home.qwencloud.com, copy the Cookie from DevTools and POST it to /qwen-quota/cookie.',
        authFailed: 'The server rejected the cookie — refresh it',
        parseFailed: 'Could not parse the API response',
        netFailed: 'Qwen Cloud request failed',
        noAutoRenew: 'auto-renew off',
        loading: 'loading…',
        expiresIn: 'subscription until',
        notifyEnable: 'enable notifications',
        notifyTitle: 'Qwen: quota overspending',
        notifyDisable: 'disable notifications',
        notifyBlocked: 'Notifications are blocked in the browser settings',
        perDay: '%/day',
        runway: 'Lasts',
        daysUnit: 'days',
        langSwitch: 'Русская версия',
      },
    }

    const UNITS = { ru: ['д', 'ч', 'м'], en: ['d', 'h', 'm'] }

    const TONE = {
      ok: { bar: '#16a34a', text: '#15803d' },
      warn: { bar: '#d97706', text: '#b45309' },
      crit: { bar: '#dc2626', text: '#b91c1c' },
    }

    const fmtInt = (value, lang) =>
      value === null || value === undefined
        ? '—'
        : Math.round(value).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU').replace(/\u00a0/g, ' ')

    const fmtPct = value => (value === null || value === undefined ? '—' : `${value.toFixed(1)}%`)

    // One notification per kind per local day: a refresh loop must not turn an
    // ongoing overspend into a stream of desktop popups.
    const NOTIFIED_KEY = 'qwen-quota:notified'
    const dayKey = () => {
      const now = new Date()
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    }
    const readNotified = () => {
      try {
        return JSON.parse(window.localStorage.getItem(NOTIFIED_KEY) ?? '{}')
      } catch {
        return {}
      }
    }
    const markNotified = key => {
      try {
        const seen = readNotified()
        seen[key] = Date.now()
        window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(seen))
      } catch {
        // private mode or storage disabled: the popup still shows, it just may repeat
      }
    }

    // Card language: an explicit RU/EN choice persisted per browser, otherwise
    // the browser language decides (Russian stays the default for ru browsers).
    const LANG_KEY = 'qwen-quota:lang'
    const readLang = () => {
      try {
        const saved = window.localStorage.getItem(LANG_KEY)
        if (saved === 'ru' || saved === 'en') return saved
      } catch {
        // storage unavailable: fall back to the browser language
      }
      return String(window.navigator?.language ?? 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en'
    }

    function countdown(targetMs, nowMs, lang) {
      if (!targetMs || targetMs <= nowMs) return null
      const totalMinutes = Math.floor((targetMs - nowMs) / 60000)
      const days = Math.floor(totalMinutes / 1440)
      const hours = Math.floor((totalMinutes % 1440) / 60)
      const minutes = totalMinutes % 60
      const u = UNITS[lang] ?? UNITS.en
      return `${days}${u[0]} ${hours}${u[1]} ${minutes}${u[2]}`
    }

    function toneOf(percent, warnPct, critPct) {
      if (percent === null) return TONE.ok
      if (percent >= critPct) return TONE.crit
      if (percent >= warnPct) return TONE.warn
      return TONE.ok
    }

    function Bar({ percent, color, height = 6 }) {
      const width = percent === null ? 0 : Math.max(0, Math.min(100, percent))
      return h(
        'div',
        {
          style: {
            position: 'relative',
            height,
            borderRadius: 999,
            background: 'var(--dsw-alias-bg-muted, rgba(127,127,127,.18))',
            overflow: 'hidden',
          },
        },
        h('div', {
          style: {
            position: 'absolute',
            inset: 0,
            width: `${width}%`,
            background: color,
            borderRadius: 999,
            transition: 'width .4s ease',
          },
        }),
      )
    }

    const S = {
      card: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '8px 10px',
        borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.22))',
        background: 'var(--dsw-alias-bg-elevated, transparent)',
        font: 'inherit',
        fontSize: 12,
      },
      head: { display: 'flex', alignItems: 'baseline', gap: 6, justifyContent: 'space-between' },
      title: { fontWeight: 600, fontSize: 12, color: 'var(--dsw-alias-label-primary, inherit)' },
      tier: { fontSize: 11, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '.02em' },
      row: { display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: 'space-between' },
      label: { fontSize: 11, opacity: 0.75, minWidth: 38 },
      pct: { fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: 12 },
      sub: { fontSize: 11, opacity: 0.72, fontVariantNumeric: 'tabular-nums' },
      note: { fontSize: 11, opacity: 0.8 },
      warn: { fontSize: 11, lineHeight: 1.35 },
      footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
      button: {
        font: 'inherit',
        fontSize: 11,
        padding: '2px 8px',
        borderRadius: 6,
        cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.3))',
        background: 'transparent',
        color: 'inherit',
        opacity: 0.85,
      },
      time: { fontSize: 11, opacity: 0.55, fontVariantNumeric: 'tabular-nums' },
    }

    function LangButton({ lang, t, onSwitch }) {
      return h(
        'button',
        { type: 'button', style: S.button, onClick: onSwitch, title: t.langSwitch, 'aria-label': t.langSwitch },
        lang === 'ru' ? 'EN' : 'RU',
      )
    }

    function Card() {
      const [snapshot, setSnapshot] = useState(null)
      const [busy, setBusy] = useState(false)
      const [now, setNow] = useState(() => Date.now())
      const [error, setError] = useState(null)
      const [permission, setPermission] = useState(() =>
        typeof window.Notification === 'undefined' ? 'denied' : window.Notification.permission,
      )
      const [limitDraft, setLimitDraft] = useState('3')
      const [lang, setLang] = useState(readLang)
      const t = TEXT[lang]

      const switchLang = useCallback(() => {
        setLang(prev => {
          const next = prev === 'ru' ? 'en' : 'ru'
          try {
            window.localStorage.setItem(LANG_KEY, next)
          } catch {
            // storage unavailable: the switch still works for this page view
          }
          return next
        })
      }, [])

      const load = useCallback(async () => {
        try {
          const response = await fetch(SNAPSHOT_URL, { credentials: 'same-origin' })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          setSnapshot(await response.json())
          setError(null)
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        }
      }, [])

      const refresh = useCallback(async () => {
        setBusy(true)
        try {
          const response = await fetch(REFRESH_URL, { method: 'POST', credentials: 'same-origin' })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          setSnapshot(await response.json())
          setError(null)
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [])

      useEffect(() => {
        load()
        const poll = setInterval(load, 60_000)
        const tick = setInterval(() => setNow(Date.now()), 30_000)
        return () => {
          clearInterval(poll)
          clearInterval(tick)
        }
      }, [load])

      // Desktop alert on overspending: both the "ahead of plan" case and the
      // stronger "the cycle will not last" case, at most once per kind per day.
      useEffect(() => {
        if (snapshot === null || snapshot.ok !== true || !snapshot.pace) return
        if (snapshot.config?.notify === false) return
        const { pace, month } = snapshot
        if (!pace.overPace && !pace.willRunOut) return
        if (typeof window.Notification === 'undefined') return
        if (window.Notification.permission !== 'granted') return
        const key = `${pace.willRunOut ? 'runout' : 'over'}:${dayKey()}`
        if (readNotified()[key]) return
        try {
          const body =
            `${t.month}: ${fmtPct(month.usedPct)} · ${t.plan}: ${fmtPct(pace.expectedPct)} · ` +
            `${t.forecast}: ${fmtPct(pace.projectedPct)}` +
            (pace.willRunOut ? ` — ${t.willRunOut}` : '')
          new window.Notification(`${t.notifyTitle}`, { body, tag: key })
          markNotified(key)
        } catch {
          // a denied or unsupported notification channel must not break the card
        }
      }, [snapshot, t])

      // The bell button manages notifications: it asks for the browser
      // permission while undecided, toggles the notify config once granted,
      // and explains the block when the browser denies notifications.
      const toggleNotify = useCallback(async () => {
        const enabled = snapshot?.config?.notify !== false
        if (permission === 'default') {
          let result = 'denied'
          try {
            result = await window.Notification.requestPermission()
          } catch {
            result = 'denied'
          }
          setPermission(result)
          if (result !== 'granted') {
            if (result === 'denied') setError(t.notifyBlocked)
            return
          }
          if (enabled) return
        }
        if (permission === 'denied') {
          setError(t.notifyBlocked)
          return
        }
        const next = !enabled
        setBusy(true)
        try {
          const response = await fetch('/qwen-quota/notify', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ notify: next }),
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || data?.ok !== true) {
            setError(data?.error ?? `HTTP ${response.status}`)
            return
          }
          setError(null)
          // The config write restarts the plugin; give it a moment, then reload.
          await new Promise(resolve => setTimeout(resolve, 1500))
          await load()
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [snapshot?.config?.notify, permission, t, load])

      // The daily limit is the user's own setting, so it is editable in place
      // and saved through the plugin's config row rather than a YAML edit.
      useEffect(() => {
        const limit = snapshot?.config?.dailyLimitPct
        if (typeof limit === 'number') setLimitDraft(String(limit))
      }, [snapshot?.config?.dailyLimitPct])

      const saveLimit = useCallback(async () => {
        const value = Number(limitDraft)
        const current = snapshot?.config?.dailyLimitPct
        if (!Number.isFinite(value) || value < 0 || value > 100) {
          setLimitDraft(String(current ?? 3))
          return
        }
        if (value === current) return
        setBusy(true)
        try {
          const response = await fetch('/qwen-quota/limit', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ dailyLimitPct: value }),
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || data?.ok !== true) {
            setError(data?.error ?? `HTTP ${response.status}`)
            setLimitDraft(String(current ?? 3))
            return
          }
          setError(null)
          // The config write restarts the plugin; give it a moment, then reload.
          await new Promise(resolve => setTimeout(resolve, 1500))
          await load()
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [limitDraft, snapshot?.config?.dailyLimitPct, load])

      const view = useMemo(() => {
        if (snapshot === null) return { state: 'loading' }
        if (snapshot.hasCookie === false) return { state: 'no-cookie' }
        if (snapshot.ok === false && snapshot.month === null) {
          return { state: snapshot.error === 'auth' ? 'auth' : snapshot.error === 'parse' ? 'parse' : 'net' }
        }
        return { state: 'ready', snapshot }
      }, [snapshot])

      if (view.state !== 'ready') {
        const message =
          view.state === 'loading'
            ? t.loading
            : view.state === 'no-cookie'
              ? `${t.noCookie}. ${t.cookieHint}`
              : view.state === 'auth'
                ? t.authFailed
                : view.state === 'parse'
                  ? t.parseFailed
                  : t.netFailed
        return h(
          'div',
          { style: S.card, 'data-qwen-quota': view.state },
          h(
            'div',
            { style: S.head },
            h('span', { style: S.title }, t.title),
            h(LangButton, { lang, t, onSwitch: switchLang }),
          ),
          h('div', { style: S.note }, message),
          error ? h('div', { style: { ...S.note, opacity: 0.6 } }, error) : null,
        )
      }

      const { month, plan, daily, pace, runway } = view.snapshot
      const warnPct = view.snapshot.config?.warnPct ?? 70
      const critPct = view.snapshot.config?.critPct ?? 90
      const monthTone = toneOf(month.usedPct, warnPct, critPct)
      const overDaily = daily?.usedCredits !== null && daily?.limitCredits ? daily.usedCredits > daily.limitCredits : false
      const dayPercent = daily?.usedCredits !== null && daily?.limitCredits ? (daily.usedCredits / daily.limitCredits) * 100 : null
      const resetIn = countdown(month.resetMs, now, lang)
      const stale = view.snapshot.stale === true

      return h(
        'div',
        { style: S.card, 'data-qwen-quota': 'ready' },
        h(
          'div',
          { style: S.head },
          h('span', { style: S.title }, t.title),
          h(
            'span',
            { style: S.tier },
            plan?.tier ?? '',
            plan && plan.autoRenew === false ? ` · ${t.noAutoRenew}` : '',
          ),
        ),

        h('div', { style: S.row }, h('span', { style: S.label }, t.month), h('span', { style: { ...S.pct, color: monthTone.text } }, fmtPct(month.usedPct))),
        h(Bar, { percent: month.usedPct, color: monthTone.bar }),
        h(
          'div',
          { style: S.sub },
          `${fmtInt(month.usedCredits, lang)} / ${fmtInt(month.totalCredits, lang)} Cr · ${t.remaining} ${fmtInt(month.remainingCredits, lang)}`,
        ),

        daily
          ? h(
              'div',
              null,
              h(
                'div',
                { style: { ...S.row, marginTop: 4 } },
                h('span', { style: S.label }, t.day),
                h(
                  'span',
                  { style: { ...S.pct, color: overDaily ? TONE.crit.text : 'inherit' } },
                  daily.usedCredits === null
                    ? t.noLocal
                    : `${fmtInt(daily.usedCredits, lang)} / ${fmtInt(daily.limitCredits, lang)} Cr`,
                ),
              ),
              h(Bar, { percent: dayPercent, color: overDaily ? TONE.crit.bar : TONE.ok.bar, height: 4 }),
              h(
                'div',
                { style: { ...S.sub, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
                h('span', null, t.limit),
                h('input', {
                  type: 'number',
                  min: 0,
                  max: 100,
                  step: 0.5,
                  'aria-label': t.limit,
                  value: limitDraft,
                  disabled: busy,
                  onChange: event => setLimitDraft(event.target.value),
                  onBlur: saveLimit,
                  onKeyDown: event => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                  },
                  style: {
                    width: 48,
                    font: 'inherit',
                    fontSize: 11,
                    padding: '0 3px',
                    borderRadius: 4,
                    border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.35))',
                    background: 'transparent',
                    color: 'inherit',
                    fontVariantNumeric: 'tabular-nums',
                  },
                }),
                h('span', null, t.perDay),
                pace
                  ? h('span', null, `· ${t.plan} ${fmtPct(pace.expectedPct)} · ${t.fact} ${fmtPct(month.usedPct)}`)
                  : null,
              ),
            )
          : null,

        runway
          ? h('div', { style: S.note, 'data-qwen-runway': runway.days }, `${t.runway} ${runway.days} ${t.daysUnit}`)
          : null,

        pace && pace.overPace
          ? h(
              'div',
              { style: { ...S.warn, color: TONE.crit.text } },
              `⚠ ${t.overPace}: ${t.forecast} ~${fmtPct(pace.projectedPct)}${pace.willRunOut ? ` — ${t.willRunOut}` : ''}`,
            )
          : null,

        h(
          'div',
          { style: S.footer },
          h('span', { style: S.note }, resetIn ? `${t.resetIn}: ${resetIn}` : ''),
          h(
            'span',
            { style: { display: 'inline-flex', gap: 4 } },
            h(LangButton, { lang, t, onSwitch: switchLang }),
            h(
              'button',
              {
                type: 'button',
                style: { ...S.button, opacity: view.snapshot.config?.notify === false ? 0.5 : 0.85 },
                onClick: toggleNotify,
                disabled: busy,
                title: view.snapshot.config?.notify === false ? t.notifyEnable : t.notifyDisable,
                'aria-label': view.snapshot.config?.notify === false ? t.notifyEnable : t.notifyDisable,
              },
              view.snapshot.config?.notify === false ? '🔕' : '🔔',
            ),
            h(
              'button',
              { type: 'button', style: S.button, onClick: refresh, disabled: busy, title: t.refresh },
              busy ? '…' : '⟳',
            ),
          ),
        ),

        error ? h('div', { style: { ...S.note, color: TONE.warn.text } }, error) : null,

        stale ? h('div', { style: { ...S.note, opacity: 0.55 } }, `${t.refresh}: ${new Date(view.snapshot.fetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')}`) : null,
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register({ name: 'sidebar.footer.action', id: 'qwen-quota', order: 20 }, Card),
        )
      },
    }
  },
})