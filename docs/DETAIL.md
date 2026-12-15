# Qwen Token Plan quota

A sidebar card for a qwencloud.com **Token Plan (individual)** subscription.

## What it shows

- **Month** — the official monthly window: used percent, used / total credits and what is left, coloured green below 70%, amber from 70% and red from 90%.
- **Day** — your own daily limit expressed as a percentage of the monthly quota, next to how much of that limit today actually used. The percentage you set is always visible, together with both the credit amount and the day bar.
- **Pace** — plan versus actual over the subscription cycle. With a 3% daily limit and 5 elapsed days the plan is 15%; if the month already shows 20% the card reports the overspending and forecasts where the cycle ends.
- **Runway** — how many whole days the remaining credits last at your own daily limit: `remaining credits ÷ (daily limit % × monthly total)`, rounded down. Shown as "Lasts N days" (ru: "Хватит на N дн."); hidden when no daily limit is set.
- **Desktop alert** — when spending runs ahead of plan, or the forecast says the cycle will not last, the browser shows one notification per kind per day. The bell button in the card toggles notifications on and off; while the browser permission is undecided it asks for it, and when the browser blocks notifications the card explains that.
- **Countdown** — one counter to the monthly reset, in days, hours and minutes.
- A badge appears when auto-renew is off.
- The card language switches between Russian and English with the RU/EN button; the choice is stored in the browser and defaults to the browser language.

## Setup

### Daily spend: dsh-cost-meter

The daily figure is read from the ledger that `dsh-cost-meter` writes to `$DSH_HOME/storages/cost-meter/ledger.json` (today's `byProviderModel["qwen-token-plan-individual:*"]` cost). Install and enable cost-meter, configure the `qwen-token-plan-individual` provider in **Settings → Models** with your Token Plan API key, and make a few model calls through DSH so today's ledger entries appear. The channel must be classified as a plan channel — automatic for the standard provider names, otherwise select the Qwen plan billing class in cost-meter settings. Optionally set the cost-meter Qwen card display to `settings` so it does not duplicate this card; the ledger keeps being written. Full walkthrough: README.en.md.

### Session cookie

The card needs a Qwen Cloud session cookie. It is stored in the DSH credentials
store under `QWENCLOUD_COOKIE`, or in `$DSH_HOME/storages/qwen-quota/cookie.txt`
when no credentials service is available. It is never written to plugin
configuration.

1. Open `https://home.qwencloud.com/analytics/token-plan/individual` and sign in.
2. In DevTools → Network, pick a request to `*-cs-data.qwencloud.com` and copy the
   whole `Cookie` request header.
3. Send it to the local plugin route. The route lives on the same loopback port as the DSH Web GUI: take the port from the address you use to open DSH and replace `<port>` below.

```powershell
$cookie = 'cna=…; login_qwencloud_ticket=…; yunpk=…'
Invoke-WebRequest -Method Post -Uri 'http://127.0.0.1:<port>/qwen-quota/cookie' -Body $cookie -ContentType 'text/plain'
```

A refresh cycle starts immediately. The cookie eventually expires; when the API
answers with a login error the card says so and keeps the last good numbers
marked as stale.

## Configuration

Only `dailyLimitPct` is normally edited; the rest have defaults.

```yaml
- id: qwen-quota
  name: 'dsh-qwen-quota'
  config:
    dailyLimitPct: 3      # your daily limit, percent of the monthly quota
    warnPct: 70           # month colour: amber from here
    critPct: 90           # month colour: red from here
    refreshMinutes: 15    # 1..1440
    notify: true          # desktop alert on overspending, once per kind per day
    region: ap-southeast-1
    language: en-US
```

## How the numbers are produced

- Month figures come straight from the official `tokenplan/personal/api/v2/usage`
  call, which returns absolute used and total credits, so nothing is estimated.
- The subscription call supplies the tier and the cycle start and end dates used
  for plan-versus-actual.
- Daily consumption is local: the plugin reads the per-day, per-channel cost that
  `dsh-cost-meter` records for the `qwen-token-plan-individual:*` channels and
  turns it into credits with the credits-per-dollar ratio implied by the current
  month. That is why the plugin needs cost-meter to keep recording — hiding its
  own quota card does not stop the ledger.
- The gateway host is regional (`<region>-cs-data.qwencloud.com`); the console
  security token the web page sends is not required when a valid session cookie
  is present.

## Limits

- Only the individual international Token Plan is covered, not Team or mainland
  contracts.
- No official daily window exists upstream, so the daily figure is a local
  estimate and is labelled as such when the ledger has no entry for today.
- The card shows errors in place instead of hiding: missing cookie, rejected
  cookie, unparsable response and network failure each have their own message.