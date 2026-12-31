export const urlFor = (name) => 'https://steamcommunity.com/market/listings/730/' + encodeURIComponent(name)
export async function rates() {
  const res = await fetch('https://www.cbr-xml-daily.ru/daily_json.js', {
    signal: AbortSignal.timeout(12000),
  })
  const { Date: date, Valute: v } = await res.json()
  return {
    date,
    1: v.USD.Value,
    2: v.GBP.Value,
    3: v.EUR.Value,
    5: 1,
    6: v.PLN.Value,
    7: v.BRL.Value,
    8: v.JPY.Value / 100,
    20: v.CAD.Value,
  }
}
export async function history(name, fx) {
  const res = await fetch(urlFor(name) + '?l=english', { signal: AbortSignal.timeout(22000) })
  if (!res.ok) throw Error('Steam ' + res.status)
  const html = (await res.text()).replaceAll('\\"', '"')
  for (const [, cur, points, key] of html.matchAll(
    /"ecurrency":(\d+),"prices":\[(.*?)\].{1,600}?"pricehistory",730,"([^"]+)"/g,
  )) {
    if (key !== name) continue
    const rate = fx[cur]
    if (!rate || !points) throw Error('Нет продаж или курса валюты ' + cur)
    const rows = JSON.parse('[' + points + ']')
      .filter((p) => p.price_median > 0 && p.purchases > 0)
      .map((p) => [p.time, Math.round(p.price_median * rate * 100), p.purchases])
    if (!rows.length) break
    return { name, at: Date.now(), currency: +cur, rate, date: fx.date, rows }
  }
  throw Error('Нет открытых данных о продажах')
}
