# dsh-qwen-quota

[Русская версия](README.md)

A **standalone** plugin for DeepSeek Harness (DSH): a **Qwen Cloud Token Plan (individual)** quota card in the sidebar. It needs no other plugin and no `dsh-cost-meter`: it fetches the official monthly quota itself and keeps its own daily usage store.

## What the card shows

There are **two display modes** (chosen on the plugin settings page):

**Full card**
- **Month** — the official monthly cycle: percent, used / remaining credits. Colours: green below 70%, amber from 70%, red from 90% (thresholds configurable).
- **Day** — your daily limit as a percentage of the monthly quota, next to today's actual spend. The limit is editable in the full card and on the settings page.
- **Pace** — plan versus actual over the quota cycle: "daily limit × elapsed days". When you run ahead, the card warns and forecasts the end of the cycle.
- **Runway** — how many whole days the remaining credits last at your daily limit: remaining ÷ (daily limit % × monthly total), rounded down. Shown as "Lasts N days"; hidden when the daily limit is zero.
- **Countdown** — how long until the monthly quota reset (days / hours / minutes).
- A badge when subscription auto-renew is off.

**Compact card** — two rows, no limit field (the limit lives on the settings page):
- `QWEN Cloud 21.8% · 9 810 / 45 000 · left 35 190` — actual / total / remaining for the month and its percent, with a thin month bar;
- `Daily lim. 2 120 / 1 350 · Lasts 25 days` — actual/limit for the day and the runway in whole days at the current limit;
- the refresh button stays.

A click on the card expands it to the full card; another click collapses it back to compact (a local toggle; the `displayMode` setting is not changed).

**Notifications and language** now live only on the settings page (not on the card). The overspend notification is a browser notification, at most once per kind per day.

## Requirements

| Component | Version / condition |
|---|---|
| DSH Desktop | verified on **0.2.2-rc.5** and newer; other versions are not guaranteed |
| Other plugins | **none required**; `dsh-cost-meter` is not needed |
| Subscription | Qwen Token Plan **individual** on the international `home.qwencloud.com` site (not Team or mainland contracts) |
| Provider in DSH | a configured `qwen-token-plan-individual` route |

## Install

1. Copy/clone the plugin directory, e.g. `dsh-qwen-quota`.
2. In DSH open **Plugins → Add plugin** and point it at this directory (a local install links the directory directly).
3. If the card does not appear, restart DSH.

No build step and no external npm dependencies.

## Setup

### Step 1. Qwen Token Plan provider in DSH

In **Settings → Models** add the `qwen-token-plan-individual` provider and enter the Token Plan API key from the qwencloud.com console.

### Step 2. Qwen Cloud session cookie

Monthly data comes from the official console gateway, which needs a cookie session of your account.

1. Open `https://home.qwencloud.com/analytics/token-plan/individual` and sign in.
2. In DevTools → Network pick any request to `*-cs-data.qwencloud.com` and copy the whole `Cookie` request header.
3. In DSH open **Settings → Qwen Token Plan**, paste the cookie and press "Save cookie". A refresh starts immediately.

The cookie eventually expires; when the API answers with a login error the card says so and keeps the last good numbers marked as stale — just update the cookie on the same settings page, which also has a "Clear" button.

**Where the cookie lives:** in the DSH credentials store under `QWENCLOUD_COOKIE` (the `QWENCLOUD_COOKIE_V2` key from the v2 test copy is read as a migration fallback), or in `$DSH_HOME/storages/qwen-quota/cookie.txt` (mode 0600) when the store is unavailable. It is never written to plugin configuration or sent to the browser. Daily store: `$DSH_HOME/storages/qwen-quota/usage.json`; on the first run after the rename the old `storages/qwen-quota-v2/usage.json` is read as a fallback.

### Step 3. Settings page

**Settings → Qwen Token Plan** (the same panel is on the plugin card under Plugins):

- **Display** — full or compact card;
- **Interface language** — auto (browser language), Russian, English;
- **Limit and thresholds** — daily limit % (0–100), warning and critical thresholds;
- **Refresh** — polling interval, 1–1440 minutes;
- **Notifications** — on/off and browser permission request;
- **Cookie** — status, save, clear, "Refresh now".

Values can also be set in the YAML config (normally changed through the settings page):

```yaml
- id: qwen-quota
  name: 'dsh-qwen-quota'
  config:
    dailyLimitPct: 3      # daily limit, % of the monthly quota (0-100)
    warnPct: 70           # month turns amber from here
    critPct: 90           # month turns red from here
    refreshMinutes: 15    # polling interval, 1-1440 minutes
    notify: true          # overspend notification, once per kind per day
    displayMode: full     # full | compact
    uiLanguage: auto      # auto | ru | en
    region: ap-southeast-1
    language: en-US       # API request language
```

## How the numbers are produced

- **Month** — straight from the official `tokenplan/personal/api/v2/usage`: absolute used/total credits, nothing is estimated.
- **Subscription** (tier, dates, auto-renew) — from `subscription`; tier limits — from the public `quota-config`.
- **Day** — the plugin's own store. On every refresh it remembers the official `per1MonthUsedCredits`; the difference between two samples — the credits spent in that interval — is split over the calendar days it spans, proportionally to time in each day. If DSH was off for a few days, the delta is spread over them. Stored in `$DSH_HOME/storages/qwen-quota/usage.json`. The first sample only sets the baseline (zero spend); a cycle reset (`resetMs`) or a counter going backwards resets the baseline without negative spend.
- **Pace** — computed over the **monthly quota cycle** (reset − 30 days), not the subscription term.
- **Runway** — `floor(remainingCredits / (totalCredits × dailyLimitPct / 100))`.

## Limits

- Only the international individual Token Plan (`home.qwencloud.com`, region `ap-southeast-1`); Team and mainland contracts are unsupported.
- Upstream has no official daily window: the daily figure is the difference of official samples. It refines on each refresh (15 minutes by default); with DSH off the delta is spread over the missed days.
- Because the counter is official (whole account), the daily figure also includes usage of the same account outside DSH (web console, other machines) — which matches how the quota is consumed.
- Until at least one sample exists today, the day row honestly says "no local data".

## Tests

```sh
node test/usage.test.mjs
node test/pacing.test.mjs
node test/runway.test.mjs
```

9 usage-store cases (baseline, same-day delta, midnight crossing, missed days, cycle reset, counter reset, no data); 6 pacing cases; 7 runway cases. The samples in `fixtures/` are synthetic gateway responses (not real account data).

## Layout

```
README.md          documentation (Russian)
README.en.md       this file (English)
index.js           host half: gateway calls, own daily usage store, snapshot, loopback routes
client.js          client half: the card (full and compact) + the settings page
cordis.patch.yml   the plugin row for the DSH loader
locale/ru.json     Russian locale (meta)
locale/en.json     English locale (meta)
docs/DETAIL.md     the plugin detail page in Plugin Manager
fixtures/          synthetic API response samples
test/              usage, pacing and runway regressions
```
