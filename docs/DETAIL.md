# Qwen Token Plan quota (standalone)

A standalone sidebar card for a qwencloud.com **Token Plan (individual)** subscription. No other plugin or cost-meter ledger is required: the plugin keeps its own daily usage store derived from the official month counter.

## What it shows

- **Month** — the official monthly window: used percent, used / total credits and what is left, coloured green below 70%, amber from 70% and red from 90%.
- **Day** — your own daily limit expressed as a percentage of the monthly quota, next to how much of that limit today actually used. The percentage you set is always visible, together with both the credit amount and the day bar.
- **Pace** — plan versus actual over the monthly quota cycle. With a 3% daily limit and 5 elapsed days the plan is 15%; if the month already shows 20% the card reports the overspending and forecasts where the cycle ends.
- **Runway** — how many whole days the remaining credits last at your own daily limit: `remaining credits ÷ (daily limit % × monthly total)`, rounded down. Shown as "Lasts N days" (ru: "Хватит на N дн."); hidden when no daily limit is set.
- **Compact mode** — two rows: `QWEN Cloud <pct>% · <used> / <total> · left <remaining>` with a thin month bar, then `Daily lim. <used> / <limit> · Lasts N days`. No limit input here (the limit is on the settings page); the refresh button stays. A click expands the full card and another click collapses it back.
- **Desktop alert** — when spending runs ahead of plan, or the forecast says the cycle will not last, the browser shows one notification per kind per day.
- **Countdown** — one counter to the monthly reset, in days, hours and minutes.
- A badge appears when auto-renew is off.
- **Settings page** (Settings → Qwen Token Plan, also on the plugin card): display mode, interface language, daily limit, thresholds, refresh interval, notifications, cookie status/save/clear, refresh now. Notifications and language moved here from the card.

## Setup

### Session cookie

The card needs a Qwen Cloud session cookie. It is stored in the DSH credentials
store under `QWENCLOUD_COOKIE` (the `QWENCLOUD_COOKIE_V2` key from the v2 test
copy is read as a migration fallback), or in `$DSH_HOME/storages/qwen-quota/cookie.txt`
when no credentials service is available. It is never written to plugin
configuration.

Open **Settings → Qwen Token Plan** and paste the cookie into the cookie field:
sign in at `https://home.qwencloud.com/analytics/token-plan/individual`, pick a
request to `*-cs-data.qwencloud.com` in DevTools → Network and copy the whole
`Cookie` request header.

A refresh cycle starts immediately. The cookie eventually expires; when the API
answers with a login error the card says so and keeps the last good numbers
marked as stale.

## Configuration

All settings are normally edited on the plugin's settings page; the YAML row
carries the same values and survives upgrades.

```yaml
- id: qwen-quota
  name: 'dsh-qwen-quota'
  config:
    dailyLimitPct: 3      # your daily limit, percent of the monthly quota
    warnPct: 70           # month colour: amber from here
    critPct: 90           # month colour: red from here
    refreshMinutes: 15    # 1..1440
    notify: true          # desktop alert on overspending, once per kind per day
    displayMode: full     # full | compact
    uiLanguage: auto      # auto | ru | en
    region: ap-southeast-1
    language: en-US
```

## How the numbers are produced

- Month figures come straight from the official `tokenplan/personal/api/v2/usage`
  call, which returns absolute used and total credits, so nothing is estimated.
- The subscription call supplies the tier and the cycle start and end dates used
  for plan-versus-actual.
- Daily consumption is the plugin's own store (`$DSH_HOME/storages/qwen-quota/usage.json`):
  every refresh observes the official used-credits counter, and the difference
  between samples is split over the local calendar days the interval spans,
  proportionally to time in each day. A cycle reset (`resetMs` change) or a
  counter going backwards resets the baseline without inventing spend.
- The gateway host is regional (`<region>-cs-data.qwencloud.com`); the console
  security token the web page sends is not required when a valid session cookie
  is present.

## Limits

- Only the individual international Token Plan is covered, not Team or mainland
  contracts.
- No official daily window exists upstream, so the daily figure is a delta of
  official samples (one per refresh interval). With DSH off for days the delta
  is spread across the missed days.
- The official counter covers the whole account, so usage outside DSH (web
  console, other machines) is included — consistent with how the quota is used.
- The card shows errors in place instead of hiding: missing cookie, rejected
  cookie, unparsable response and network failure each have their own message.