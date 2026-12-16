window.__ModuleLoader__.load({
  id: 'dsh-qwen-quota',
  factory(require) {
    const React = require('react')
    const { createElement: h, useCallback, useEffect, useMemo, useState } = React

    const ROUTE_BASE = '/qwen-quota'
    const SNAPSHOT_URL = `${ROUTE_BASE}/snapshot`
    const REFRESH_URL = `${ROUTE_BASE}/refresh`
    const SETTINGS_URL = `${ROUTE_BASE}/settings`
    const LIMIT_URL = `${ROUTE_BASE}/limit`
    const COOKIE_URL = `${ROUTE_BASE}/cookie`

    const TEXT = {
      ru: {
        title: 'Qwen Token Plan',
        month: 'Месяц',
        day: 'Дневн. лим.',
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
        cookieHint: 'Откройте Настройки → Qwen Token Plan и вставьте Cookie.',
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
        brand: 'QWEN Cloud',
        settingsTitle: 'Qwen Token Plan — настройки',
        sectionDisplay: 'Отображение',
        cardVariant: 'Вариант карточки',
        modeFull: 'Полная карточка',
        modeCompact: 'Компактная карточка',
        sectionLanguage: 'Язык интерфейса',
        langAuto: 'Авто (язык браузера)',
        langRu: 'Русский',
        langEn: 'English',
        sectionLimit: 'Лимит и пороги',
        labelDailyLimit: 'Дневной лимит, %',
        labelWarn: 'Жёлтый порог, %',
        labelCrit: 'Красный порог, %',
        sectionRefresh: 'Обновление',
        labelRefreshMinutes: 'Интервал, мин',
        sectionNotify: 'Уведомления',
        notifyOn: 'Уведомления включены',
        notifyOff: 'Уведомления выключены',
        notifyGrant: 'Разрешить уведомления в браузере',
        notifyGranted: 'Разрешение браузера выдано',
        notifyBlockedSettings: 'Уведомления заблокированы в настройках браузера',
        sectionCookie: 'Cookie Qwen Cloud',
        cookieSet: 'Cookie сохранён',
        cookieMissing: 'Cookie не задан',
        cookiePlaceholder: 'Вставьте значение заголовка Cookie',
        cookieSave: 'Сохранить cookie',
        cookieClear: 'Очистить',
        save: 'Сохранить',
        saving: 'Сохранение…',
        saved: 'Сохранено',
        refreshNow: 'Обновить сейчас',
        expand: 'Развернуть полную карточку',
        collapse: 'Свернуть в компактную',
      },
      en: {
        title: 'Qwen Token Plan',
        month: 'Month',
        day: 'Daily lim.',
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
        cookieHint: 'Open Settings → Qwen Token Plan and paste the Cookie there.',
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
        brand: 'QWEN Cloud',
        settingsTitle: 'Qwen Token Plan settings',
        sectionDisplay: 'Display',
        cardVariant: 'Card variant',
        modeFull: 'Full card',
        modeCompact: 'Compact card',
        sectionLanguage: 'Interface language',
        langAuto: 'Auto (browser language)',
        langRu: 'Русский',
        langEn: 'English',
        sectionLimit: 'Limit and thresholds',
        labelDailyLimit: 'Daily limit, %',
        labelWarn: 'Warning threshold, %',
        labelCrit: 'Critical threshold, %',
        sectionRefresh: 'Refresh',
        labelRefreshMinutes: 'Interval, minutes',
        sectionNotify: 'Notifications',
        notifyOn: 'Notifications enabled',
        notifyOff: 'Notifications disabled',
        notifyGrant: 'Allow notifications in the browser',
        notifyGranted: 'Browser permission granted',
        notifyBlockedSettings: 'Notifications are blocked in the browser settings',
        sectionCookie: 'Qwen Cloud cookie',
        cookieSet: 'Cookie is set',
        cookieMissing: 'Cookie is not set',
        cookiePlaceholder: 'Paste the Cookie request header value',
        cookieSave: 'Save cookie',
        cookieClear: 'Clear',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        refreshNow: 'Refresh now',
        expand: 'Expand the full card',
        collapse: 'Collapse to compact',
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

    // Interface language comes from the plugin settings (`uiLanguage`): an
    // explicit ru/en wins, `auto` follows the browser language.
    const resolveLang = uiLanguage => {
      if (uiLanguage === 'ru' || uiLanguage === 'en') return uiLanguage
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
        width: '100%',
        boxSizing: 'border-box',
        alignSelf: 'stretch',
        padding: '8px 10px',
        borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.22))',
        background: 'var(--dsw-alias-bg-elevated, transparent)',
        font: 'inherit',
        fontSize: 12,
      },
      head: { display: 'flex', alignItems: 'baseline', gap: 6, justifyContent: 'space-between' },
      compactCard: {
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        width: '100%',
        boxSizing: 'border-box',
        alignSelf: 'stretch',
        padding: '5px 8px',
        borderRadius: 8,
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.22))',
        background: 'var(--dsw-alias-bg-elevated, transparent)',
        font: 'inherit',
        fontSize: 11,
      },
      compactRow: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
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

    function Card() {
      const [snapshot, setSnapshot] = useState(null)
      const [busy, setBusy] = useState(false)
      const [now, setNow] = useState(() => Date.now())
      const [error, setError] = useState(null)
      const [limitDraft, setLimitDraft] = useState('3')
      // Local expand/collapse override: the configured `displayMode` is the
      // starting point, a click flips between compact and full without
      // rewriting the plugin config (and without restarting the host).
      const [modeOverride, setModeOverride] = useState(null)
      const lang = resolveLang(snapshot?.config?.uiLanguage)
      const t = TEXT[lang]

      useEffect(() => {
        setModeOverride(null)
      }, [snapshot?.config?.displayMode])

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
        const onChanged = () => load()
        window.addEventListener('qwen-quota:changed', onChanged)
        return () => {
          clearInterval(poll)
          clearInterval(tick)
          window.removeEventListener('qwen-quota:changed', onChanged)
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
          const response = await fetch(LIMIT_URL, {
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
          h('div', { style: S.head }, h('span', { style: S.title }, t.title)),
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
      const mode = modeOverride ?? (view.snapshot.config?.displayMode === 'compact' ? 'compact' : 'full')
      const toggleMode = () => setModeOverride(mode === 'compact' ? 'full' : 'compact')

      // Compact view: no limit editing here (that lives on the settings page),
      // instead it shows how many whole days the remaining credits last at the
      // current daily limit. A click expands to the full card.
      if (mode === 'compact') {
        return h(
          'div',
          {
            style: { ...S.compactCard, cursor: 'pointer' },
            'data-qwen-quota': 'compact',
            onClick: toggleMode,
            title: t.expand,
          },
          h(
            'div',
            { style: S.compactRow },
            h('span', { style: { ...S.title, whiteSpace: 'nowrap', flex: 1 } }, t.brand),
            h('span', { style: { ...S.pct, color: monthTone.text } }, fmtPct(month.usedPct)),
            h(
              'button',
              {
                type: 'button',
                style: { ...S.button, padding: '0 5px' },
                onClick: event => {
                  event.stopPropagation()
                  refresh()
                },
                disabled: busy,
                title: t.refresh,
              },
              busy ? '…' : '⟳',
            ),
          ),
          h(
            'div',
            { style: { ...S.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
            `${fmtInt(month.usedCredits, lang)} / ${fmtInt(month.totalCredits, lang)} · ${t.remaining} ${fmtInt(month.remainingCredits, lang)}`,
          ),
          h(Bar, { percent: month.usedPct, color: monthTone.bar, height: 3 }),
          daily
            ? h(
                'div',
                { style: S.compactRow },
                h('span', { style: { ...S.label, minWidth: 0 } }, t.day),
                h(
                  'span',
                  {
                    style: {
                      ...S.sub,
                      flex: 1,
                      color: overDaily ? TONE.crit.text : 'inherit',
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  },
                  daily.usedCredits === null
                    ? t.noLocal
                    : `${fmtInt(daily.usedCredits, lang)} / ${fmtInt(daily.limitCredits, lang)}`,
                ),
                runway
                  ? h('span', { style: { ...S.sub, whiteSpace: 'nowrap' } }, `${t.runway} ${runway.days} ${t.daysUnit}`)
                  : null,
              )
            : null,
          error ? h('div', { style: { ...S.note, color: TONE.warn.text } }, error) : null,
          stale
            ? h('div', { style: { ...S.note, opacity: 0.55 } }, `${t.refresh}: ${new Date(view.snapshot.fetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')}`)
            : null,
        )
      }

      return h(
        'div',
        {
          style: { ...S.card, cursor: 'pointer' },
          'data-qwen-quota': 'full',
          onClick: toggleMode,
          title: t.collapse,
        },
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
                  onClick: event => event.stopPropagation(),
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
            'button',
            {
              type: 'button',
              style: S.button,
              onClick: event => {
                event.stopPropagation()
                refresh()
              },
              disabled: busy,
              title: t.refresh,
            },
            busy ? '…' : '⟳',
          ),
        ),

        error ? h('div', { style: { ...S.note, color: TONE.warn.text } }, error) : null,

        stale ? h('div', { style: { ...S.note, opacity: 0.55 } }, `${t.refresh}: ${new Date(view.snapshot.fetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')}`) : null,
      )
    }

    const PS = {
      page: { display: 'flex', flexDirection: 'column', gap: 12, padding: '2px 0 12px', fontSize: 13, maxWidth: 680 },
      heading: { margin: 0, fontSize: 16, fontWeight: 600 },
      section: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        paddingBottom: 10,
        borderBottom: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.18))',
      },
      h3: { margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 26 },
      label: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, inherit)' },
      control: {
        font: 'inherit',
        fontSize: 12,
        padding: '3px 6px',
        borderRadius: 6,
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.35))',
        background: 'transparent',
        color: 'inherit',
      },
      textarea: {
        font: 'inherit',
        fontSize: 11,
        padding: 6,
        borderRadius: 6,
        border: '1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.35))',
        background: 'transparent',
        color: 'inherit',
        width: '100%',
        minHeight: 64,
        boxSizing: 'border-box',
        resize: 'vertical',
      },
      actions: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      hint: { fontSize: 11, opacity: 0.7 },
      error: { fontSize: 12, color: TONE.crit.text },
      ok: { fontSize: 12, color: TONE.ok.text },
    }

    function SettingsPanel() {
      const [snapshot, setSnapshot] = useState(null)
      const [form, setForm] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [saved, setSaved] = useState(false)
      const [cookieDraft, setCookieDraft] = useState('')
      const [permission, setPermission] = useState(() =>
        typeof window.Notification === 'undefined' ? 'denied' : window.Notification.permission,
      )
      const lang = resolveLang(snapshot?.config?.uiLanguage)
      const t = TEXT[lang]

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

      useEffect(() => {
        load()
      }, [load])

      useEffect(() => {
        if (snapshot?.config && form === null) {
          setForm({
            displayMode: snapshot.config.displayMode ?? 'full',
            uiLanguage: snapshot.config.uiLanguage ?? 'auto',
            dailyLimitPct: snapshot.config.dailyLimitPct ?? 0,
            warnPct: snapshot.config.warnPct ?? 70,
            critPct: snapshot.config.critPct ?? 90,
            refreshMinutes: snapshot.config.refreshMinutes ?? 15,
            notify: snapshot.config.notify !== false,
          })
        }
      }, [snapshot, form])

      const setField = (key, value) => setForm(prev => ({ ...prev, [key]: value }))

      const save = useCallback(async () => {
        if (form === null) return
        setBusy(true)
        setError(null)
        setSaved(false)
        try {
          const response = await fetch(SETTINGS_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({
              displayMode: form.displayMode,
              uiLanguage: form.uiLanguage,
              dailyLimitPct: Number(form.dailyLimitPct),
              warnPct: Number(form.warnPct),
              critPct: Number(form.critPct),
              refreshMinutes: Number(form.refreshMinutes),
              notify: form.notify === true,
            }),
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || data?.ok !== true) {
            setError(data?.error ?? `HTTP ${response.status}`)
            return
          }
          setSaved(true)
          window.dispatchEvent(new CustomEvent('qwen-quota:changed'))
          // The config write restarts the plugin; give it a moment, then reload.
          await new Promise(resolve => setTimeout(resolve, 1800))
          await load()
          window.dispatchEvent(new CustomEvent('qwen-quota:changed'))
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [form, load])

      const saveCookie = useCallback(async () => {
        const value = cookieDraft.trim()
        if (value === '') return
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(COOKIE_URL, {
            method: 'POST',
            headers: { 'content-type': 'text/plain' },
            credentials: 'same-origin',
            body: value,
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || !data?.snapshot) {
            setError(data?.error ?? `HTTP ${response.status}`)
            return
          }
          setSnapshot(data.snapshot)
          setCookieDraft('')
          if (data.ok !== true) setError(t.authFailed)
          window.dispatchEvent(new CustomEvent('qwen-quota:changed'))
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [cookieDraft, t, load])

      const clearCookie = useCallback(async () => {
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(COOKIE_URL, { method: 'DELETE', credentials: 'same-origin' })
          const data = await response.json().catch(() => null)
          if (!response.ok || !data?.snapshot) {
            setError(data?.error ?? `HTTP ${response.status}`)
            return
          }
          setSnapshot(data.snapshot)
          window.dispatchEvent(new CustomEvent('qwen-quota:changed'))
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [load])

      const refreshNow = useCallback(async () => {
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(REFRESH_URL, { method: 'POST', credentials: 'same-origin' })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          setSnapshot(await response.json())
          window.dispatchEvent(new CustomEvent('qwen-quota:changed'))
        } catch (cause) {
          setError(String(cause?.message ?? cause))
        } finally {
          setBusy(false)
        }
      }, [])

      const askPermission = useCallback(async () => {
        try {
          const result = await window.Notification.requestPermission()
          setPermission(result)
        } catch {
          setPermission('denied')
        }
      }, [])

      if (snapshot === null || form === null) {
        return h(
          'div',
          { style: PS.page },
          h('div', { style: PS.hint }, t.loading),
          error ? h('div', { style: PS.error }, error) : null,
        )
      }

      const row = (label, control) =>
        h('div', { style: PS.row }, h('span', { style: PS.label }, label), control)

      return h(
        'div',
        { style: PS.page, 'data-qwen-quota': 'settings' },
        h('h2', { style: PS.heading }, t.settingsTitle),

        h(
          'section',
          { style: PS.section },
          h('h3', { style: PS.h3 }, t.sectionDisplay),
          row(
            t.cardVariant,
            h(
              'select',
              {
                style: { ...PS.control, width: 220 },
                value: form.displayMode,
                onChange: event => setField('displayMode', event.target.value),
              },
              h('option', { value: 'full' }, t.modeFull),
              h('option', { value: 'compact' }, t.modeCompact),
            ),
          ),
          row(
            t.sectionLanguage,
            h(
              'select',
              {
                style: { ...PS.control, width: 220 },
                value: form.uiLanguage,
                onChange: event => setField('uiLanguage', event.target.value),
              },
              h('option', { value: 'auto' }, t.langAuto),
              h('option', { value: 'ru' }, t.langRu),
              h('option', { value: 'en' }, t.langEn),
            ),
          ),
        ),

        h(
          'section',
          { style: PS.section },
          h('h3', { style: PS.h3 }, t.sectionLimit),
          row(
            t.labelDailyLimit,
            h('input', {
              type: 'number',
              min: 0,
              max: 100,
              step: 0.5,
              style: { ...PS.control, width: 90 },
              value: form.dailyLimitPct,
              onChange: event => setField('dailyLimitPct', event.target.value),
            }),
          ),
          row(
            t.labelWarn,
            h('input', {
              type: 'number',
              min: 1,
              max: 100,
              step: 1,
              style: { ...PS.control, width: 90 },
              value: form.warnPct,
              onChange: event => setField('warnPct', event.target.value),
            }),
          ),
          row(
            t.labelCrit,
            h('input', {
              type: 'number',
              min: 1,
              max: 100,
              step: 1,
              style: { ...PS.control, width: 90 },
              value: form.critPct,
              onChange: event => setField('critPct', event.target.value),
            }),
          ),
        ),

        h(
          'section',
          { style: PS.section },
          h('h3', { style: PS.h3 }, t.sectionRefresh),
          row(
            t.labelRefreshMinutes,
            h('input', {
              type: 'number',
              min: 1,
              max: 1440,
              step: 1,
              style: { ...PS.control, width: 90 },
              value: form.refreshMinutes,
              onChange: event => setField('refreshMinutes', event.target.value),
            }),
          ),
        ),

        h(
          'section',
          { style: PS.section },
          h('h3', { style: PS.h3 }, t.sectionNotify),
          row(
            form.notify ? t.notifyOn : t.notifyOff,
            h('input', {
              type: 'checkbox',
              checked: form.notify === true,
              onChange: event => setField('notify', event.target.checked),
            }),
          ),
          permission === 'default'
            ? h('button', { type: 'button', style: S.button, onClick: askPermission }, t.notifyGrant)
            : h('span', { style: PS.hint }, permission === 'granted' ? t.notifyGranted : t.notifyBlockedSettings),
        ),

        h(
          'section',
          { style: PS.section },
          h('h3', { style: PS.h3 }, t.sectionCookie),
          h('span', { style: PS.hint }, snapshot.hasCookie ? t.cookieSet : t.cookieMissing),
          h('textarea', {
            style: PS.textarea,
            placeholder: t.cookiePlaceholder,
            value: cookieDraft,
            onChange: event => setCookieDraft(event.target.value),
          }),
          h(
            'div',
            { style: PS.actions },
            h('button', { type: 'button', style: S.button, onClick: saveCookie, disabled: busy }, t.cookieSave),
            h('button', { type: 'button', style: S.button, onClick: clearCookie, disabled: busy }, t.cookieClear),
            h('button', { type: 'button', style: S.button, onClick: refreshNow, disabled: busy }, t.refreshNow),
          ),
        ),

        h(
          'div',
          { style: PS.actions },
          h('button', { type: 'button', style: S.button, onClick: save, disabled: busy }, busy ? t.saving : t.save),
          saved ? h('span', { style: PS.ok }, t.saved) : null,
        ),
        error ? h('div', { style: PS.error }, error) : null,
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register({ name: 'sidebar.footer.action', id: 'qwen-quota', order: 20 }, Card),
        )
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            { name: 'settings.section', id: 'qwen-quota', order: 31, label: 'Qwen Token Plan' },
            SettingsPanel,
          ),
        )
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-qwen-quota' }, SettingsPanel),
        )
      },
    }
  },
})