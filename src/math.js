// All ledger amounts are integer kopecks, per item.
export function gross(net) {
  return net + Math.max(1, Math.floor(net / 20)) + Math.max(1, Math.floor(net / 10))
}
export function netOf(value) {
  if (value < 3) return 0
  let low = 1,
    high = value
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (gross(mid) > value) high = mid - 1
    else low = mid
  }
  return low
}
export function parseMoney(str) {
  const n = String(str).trim().replace(/\s/g, '').replace(',', '.')
  return /^\d{1,8}(\.\d{0,2})?$/.test(n) ? Math.round(Number(n) * 100) : null
}
export function validTrade(t) {
  const amount = (x) => Number.isSafeInteger(x) && x > 0 && x <= 9999999999
  return (
    !!t &&
    typeof t.name === 'string' &&
    t.name.trim().length > 0 &&
    t.name.length <= 250 &&
    /^\d{4}-\d\d-\d\d$/.test(t.date) &&
    Number.isFinite(Date.parse(t.date)) &&
    new Date(t.date).toISOString().slice(0, 10) === t.date &&
    Number.isInteger(t.qty) &&
    t.qty > 0 &&
    t.qty <= 10000 &&
    amount(t.price) &&
    (t.side === 'buy' || (t.side === 'sell' && t.price >= 3 && amount(t.net) && t.net <= t.price))
  )
}
export function journal(trades) {
  const open = new Map(),
    sales = []
  let paid = 0,
    received = 0,
    cost = 0,
    revenue = 0,
    realized = 0,
    fees = 0
  const lines = trades.map((t, index) => ({ ...t, index })).sort((a, b) => a.date.localeCompare(b.date))
  for (const t of lines) {
    const key = t.name.toLowerCase().trim()
    if (!open.has(key)) open.set(key, [])
    const lots = open.get(key)
    if (t.side === 'buy') {
      lots.push({ ...t })
      paid += t.price * t.qty
    } else {
      let pending = t.qty,
        basis = 0
      while (pending && lots.length) {
        const lot = lots[0],
          used = Math.min(lot.qty, pending)
        basis += used * lot.price
        lot.qty -= used
        pending -= used
        if (!lot.qty) lots.shift()
      }
      received += t.net * t.qty
      revenue += t.price * t.qty
      fees += (t.price - t.net) * t.qty
      cost += basis
      realized += (t.qty - pending) * t.net - basis
      sales.push({ ...t, basis, pending, profit: pending ? null : t.net * t.qty - basis })
    }
  }
  const positions = [...open.values()]
    .filter((a) => a.length)
    .map((a) => ({
      name: a[0].name,
      qty: a.reduce((v, t) => v + t.qty, 0),
      cost: a.reduce((v, t) => v + t.qty * t.price, 0),
    }))
  return { lines, positions, sales, paid, received, revenue, realized, cost, fees }
}
export const day = 86400
export function aggregate(rows, hours) {
  const step = hours * 3600,
    offset = hours === 168 ? day * 4 : 0
  const bars = []
  for (const [ts, p, v] of rows) {
    const time = Math.floor((ts - offset) / step) * step + offset,
      price = p / 100
    let bar = bars.at(-1)
    if (!bar || bar.time !== time) {
      const open = bar?.close ?? price
      bar = { time, open, low: open, high: open, close: price, volume: 0 }
      bars.push(bar)
    }
    bar.close = price
    bar.low = Math.min(bar.low, price)
    bar.high = Math.max(bar.high, price)
    bar.volume += v
  }
  return bars
}
export function ema(bars, len) {
  const k = 2 / (len + 1)
  let m = bars[0]?.close
  return bars.map(({ time, close }) => ({ time, value: (m = close * k + (1 - k) * m) }))
}
export function quote(data) {
  if (!data?.rows.length) return {}
  const [stamp, price] = data.rows.at(-1)
  const prev = data.rows.findLast((r) => r[0] <= stamp - day)?.[1]
  const diff = prev ? price - prev : null
  const recent = data.rows.filter((r) => r[0] > stamp - day)
  return {
    stamp,
    price,
    diff,
    pct: prev ? (100 * diff) / prev : null,
    volume: recent.reduce((v, r) => v + r[2], 0),
    min: Math.min(...recent.map((r) => r[1])),
    max: Math.max(...recent.map((r) => r[1])),
  }
}
export const num = (n, dec = 2) =>
  n == null
    ? '—'
    : n
        .toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec })
        .replace(/\u00a0/g, ' ')
export const rub = (n, sign = false) => (n == null ? '—' : (sign && n > 0 ? '+' : '') + num(n / 100) + ' ₽')
export const pct = (n) => (n == null ? '—' : (n > 0 ? '+' : '') + num(n) + '%')
export const tone = (n) => (!n ? 'muted' : n > 0 ? 'up' : 'down')
export const inputMoney = (n) => (n == null ? '' : (n / 100).toFixed(2).replace('.', ','))
export const baseName = (n) => n.replace(/ \([^()]*\)$/, '').replace(/(StatTrak™ |Souvenir )/, '')
export const wear = (n) => n.match(/\(([^()]*)\)$/)?.[1] || ''
export const titleOf = (n) => n.replace(/ \([^()]*\)$/, '')
export const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const shortDate = (ts) => new Date(ts).toLocaleDateString('ru-RU')
export const steamURL = (n) => 'https://steamcommunity.com/market/listings/730/' + encodeURIComponent(n)
