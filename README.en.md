# dsh-qwen-quota

[Русская версия](README.md)

A plugin for DeepSeek Harness (DSH): a **Qwen Cloud Token Plan (individual)** quota card in the sidebar.

It shows the official monthly quota figures from qwencloud.com and compares them with your own daily limit and local spend.

## What the card shows

- **Month** — the official monthly cycle: used percent, used / remaining credits. Colours: green below 70%, amber from 70%, red from 90% (thresholds are configurable).
- **Day** — your daily limit as a percentage of the monthly quota, next to today's actual spend (credits and a day bar). The limit is editable right in the card.
- **Pace** — plan versus actual over the quota cycle: "daily limit × elapsed days". When you run ahead, the card warns and forecasts the end of the cycle; a "will run out" badge appears if the projection exceeds 100%.
- **Runway** — how many whole days the remaining credits last at your daily limit: remaining ÷ (daily limit % × monthly total), rounded down. Shown as "Lasts N days"; hidden when the daily limit is zero.
- **Countdown** — one counter to the monthly quota reset (days / hours / minutes).
- **Notifications** — a browser notification on overspending, at most once per kind per day. The 🔔/🔕 button in the card toggles notifications; it asks for the browser permission while undecided and explains the block when the browser denies notifications.
- A badge when subscription auto-renew is off.
- **Language** — an RU/EN button switches the card between Russian and English; the choice is stored in the browser, the default follows the browser language.
- Errors are shown in place (no cookie / cookie rejected / network failure / unparsable response); the last good numbers are kept and marked stale.

## Requirements

| Component | Version / condition |
|---|---|
| DSH Desktop | verified on **0.2.2-rc.5**; other versions are not guaranteed |
| [dsh-cost-meter](https://www.npmjs.com/package/dsh-cost-meter) | verified with **1.9.46**; required — the source of local daily spend |
| Subscription | Qwen Token Plan **individual** on the international site `home.qwencloud.com` (not Team, not mainland contracts) |
| DSH provider | a configured `qwen-token-plan-individual` channel used for model calls |

## Installation

1. Clone the repository into any directory, for example:
   ```sh
   git clone <repository-URL> dsh-qwen-quota
   ```
2. In DSH open **Plugins → Add plugin** and point it at the `dsh-qwen-quota` directory (local installation links the directory directly).
3. If the card does not appear, restart DSH.

The plugin needs no build step and has no external npm dependencies.

## Setup

### Step 1. The Qwen Token Plan provider in DSH

In **Settings → Models** add the `qwen-token-plan-individual` provider and enter the Token Plan API key from the qwencloud.com console. The channel's models (for example `qwen4-max`, `qwen3.8-max`, `qwen3.8-flash`) must run through this provider — their spend is what lands in the cost-meter ledger.

### Step 2. dsh-cost-meter

The plugin does not compute daily spend itself: it reads the ledger that cost-meter writes:

```
$DSH_HOME/storages/cost-meter/ledger.json
  days["YYYY-MM-DD"].byProviderModel["qwen-token-plan-individual:<model>"].cost
```

1. Make sure cost-meter is installed and enabled (its cost card appears in the sidebar / settings).
2. Make a few calls to Qwen models through DSH and check that today's ledger entries for the `qwen-token-plan-individual:*` channels appear.
3. The channel must be classified as a **plan** channel (subscription), not pay-as-you-go. For the standard provider names (`qwen`, `qwen-tokenplan`, `qwen-token-plan-individual`) cost-meter does this automatically; for a custom provider select the Qwen plan billing class in cost-meter settings (Model statistics → Billing class).
4. **Optional:** so that cost-meter's own Qwen quota card does not duplicate this one, set its display to "settings only" (`display: settings`) in **Settings → Cost → Quota → Qwen Token Plan**. The ledger keeps being written — this is verified.

> If the ledger is empty or the channel is not recognised, the card still shows the monthly figures, but the daily fact stays empty (the interface labels this honestly).

### Step 3. The Qwen Cloud session cookie

The monthly figures come from the official console gateway, which requires your account's session cookie.

1. Open `https://home.qwencloud.com/analytics/token-plan/individual` and sign in.
2. In DevTools → Network pick any request to `*-cs-data.qwencloud.com` and copy the **whole** `Cookie` request header.
3. Send it to the local plugin route. The route lives on the same loopback port as the DSH Web GUI — take the port from the address you use to open DSH and replace `<port>`:

   ```powershell
   $cookie = 'cna=…; login_qwencloud_ticket=…; yunpk=…'
   Invoke-WebRequest -Method Post -Uri 'http://127.0.0.1:<port>/qwen-quota/cookie' -Body $cookie -ContentType 'text/plain'
   ```

   Or curl:
   ```sh
   curl -X POST --data-binary '<full Cookie header>' -H 'Content-Type: text/plain' http://127.0.0.1:<port>/qwen-quota/cookie
   ```

A refresh starts immediately after the cookie is stored. The cookie eventually expires — when the API answers with a login error the card says so and keeps the last good numbers marked stale; simply repeat step 3.

**Where the cookie is stored:** in the DSH credentials store (key `QWENCLOUD_COOKIE`), or in `$DSH_HOME/storages/qwen-quota/cookie.txt` (mode 0600) when no credentials service is available. It never reaches the plugin configuration or the browser.

### Step 4. Configuration (optional)

The defaults suit most users; normally only `dailyLimitPct` is changed — and that can be done right in the card, without editing YAML.

```yaml
- id: qwen-quota
  name: 'dsh-qwen-quota'
  config:
    dailyLimitPct: 3      # daily limit, percent of the monthly quota (0–100)
    warnPct: 70           # month colour: amber from here
    critPct: 90           # month colour: red from here
    refreshMinutes: 15    # refresh interval, 1–1440 minutes
    notify: true          # overspending notification, once per kind per day
    region: ap-southeast-1
    language: en-US
```

The card language (RU/EN) is a per-browser UI choice, independent of the `language` config field (which is sent to the gateway).

## How the numbers are produced

- **Month** — straight from the official `tokenplan/personal/api/v2/usage` call: absolute used/total credits, nothing is estimated.
- **Subscription** (tier, dates, auto-renew) — from `subscription`; tier limits — from the public `quota-config`.
- **Day** — a local estimate: today's channel spend from the cost-meter ledger (USD), converted to credits with the `creditsPerUsd` ratio implied by the official used/total pair over the subscription period.
- **Pace** — computed over the **monthly quota cycle** (reset − 30 days), not the subscription term: a paid term can span several cycles.

## Limits

- Only the individual international Token Plan (`home.qwencloud.com`, region `ap-southeast-1`); Team and mainland contracts are not supported.
- No official daily window exists upstream, so the daily figure is a local estimate and is labelled when the ledger has no entry for today.
- Spend of the same key outside DSH (other machines, CLIs) is not in the daily fact — the ledger only records what went through DSH.

## Tests

```sh
node test/pacing.test.mjs
node test/runway.test.mjs
```

6 pacing cases, including "3%/day × 5 days versus 20% spent" and a long subscription term versus the 30-day quota cycle; 7 runway cases (floor rounding, zero limit, empty remainder, missing data). The samples in `fixtures/` are synthetic gateway responses (not real account data).

## Layout

```
README.md          documentation (Russian)
README.en.md       this file (English)
index.js           host half: gateway calls, snapshot, loopback routes
client.js          client half: the sidebar card
cordis.patch.yml   the plugin row for the DSH loader
locale/ru.json     Russian locale (meta + interface)
locale/en.json     English locale
docs/DETAIL.md     the plugin detail page in Plugin Manager
fixtures/          synthetic API response samples
test/              pacing and runway regressions
```