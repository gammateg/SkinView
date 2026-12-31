import { gross, netOf, parseMoney, validTrade, today, inputMoney } from './math.js'
const months =
  'янв фев мар апр май июн июл авг сен окт ноя дек jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
export function dateFromSteam(text) {
  const s = text.toLowerCase().replace(/мая/, 'май')
  const d = s.match(
    /(\d{1,2})\s+(янв|фев|мар|апр|май|июн|июл|авг|сен|окт|ноя|дек|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-zа-я.]*[,]?(?:\s+(\d{4}))?/i,
  )
  const us = s.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z.]*\s+(\d{1,2}),?(?:\s+(\d{4}))?/i,
  )
  const month = months.indexOf(d?.[2] || us?.[1])
  if (month < 0) return null
  const rest = '-' + String((month % 12) + 1).padStart(2, '0') + '-' + (d?.[1] || us[2]).padStart(2, '0')
  let year = d?.[3] || us?.[3]
  if (!year) {
    year = +today().slice(0, 4)
    if (year + rest > today()) year--
  }
  return year + rest
}
const standardDate = (s) => s?.trim().replace(/^(\d\d)\.(\d\d)\.(\d{4})$/, '$3-$2-$1')
function fromSteam(side, date, name, sum) {
  const value = parseMoney(sum)
  return {
    date,
    side,
    name,
    qty: 1,
    price: side === 'buy' ? value : gross(value),
    ...(side === 'sell' ? { net: value, inferred: true } : {}),
  }
}
const priceRx = /(\d[\d \u00a0]*(?:[.,]\d{1,2})?)\s*(?:руб\.?|₽|RUB)/i
function steamText(text) {
  const entries = []
  const blocks = text.replace(/\r/g, '').split(/(?:^|\n)[ \t]*([+−-])(?=\s|$)/)
  for (let i = 1; i < blocks.length; i += 2) {
    const block = blocks[i + 1],
      lines = block.split(/[\t\n]/).map((s) => s.trim())
    const name = lines.find((s) => s.includes(' | ') && !s.includes('руб.'))
    const price = block.match(priceRx)?.[1]
    if (!name || !price) continue
    entries.push(fromSteam(blocks[i] === '+' ? 'buy' : 'sell', dateFromSteam(block), name, price))
  }
  return entries.reverse()
}
function steamHTML(text) {
  // Parse only inert markup, without running scripts or loading linked resources.
  const template = document.createElement('template')
  template.innerHTML = text
  const entries = []
  for (const row of template.content.querySelectorAll('.market_listing_row')) {
    const get = (selector) => row.querySelector(selector)?.textContent.trim()
    const sign = get('.market_listing_gainorloss')
    const amount = get('.market_listing_price')?.match(priceRx)?.[1]
    const date = dateFromSteam(get('.market_listing_listed_date') || '')
    if (!['+', '-', '−'].includes(sign) || !amount) continue
    const url = row.querySelector('a.market_listing_item_name')?.getAttribute('href') || ''
    const match = url.match(/\/market\/listings\/730\/([^?#]+)/)
    let name = get('.market_listing_item_name')
    if (match && !/^G\d+C\d+$/.test(match[1]))
      try {
        name = decodeURIComponent(match[1])
      } catch {}
    entries.push(fromSteam(sign === '+' ? 'buy' : 'sell', date, name, amount))
  }
  return entries.reverse()
}
const states = {
  'прямо с завода': 'Factory New',
  'немного поношенное': 'Minimal Wear',
  'после полевых испытаний': 'Field-Tested',
  поношенное: 'Well-Worn',
  'закаленное в боях': 'Battle-Scarred',
}
const normalize = (s) => s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim()
export function canonical(name, catalog) {
  if (!name) return name
  const match = name.match(/^(.+) \(([^()]+)\)$/)
  if (!match) return name
  const prefix = match[1].match(/(StatTrak™ |Souvenir |Сувенирный |Сувенирное |Сувенирная )/i)?.[1] || ''
  const bare = normalize(match[1].replace(prefix, ''))
  const key = normalize(match[2])
  const skin = catalog.get(bare)
  const state = states[key] || skin?.w.find((w) => normalize(w) === key)
  if (!skin || !state) return name
  return (
    skin.n.replace(
      /^([★] )?/,
      (_, star) => (star || '') + (!prefix ? '' : /stat/i.test(prefix) ? 'StatTrak™ ' : 'Souvenir '),
    ) +
    ' (' +
    state +
    ')'
  )
}
export const nameMap = (catalog) =>
  new Map(
    catalog.flatMap((s) => [
      [normalize(s.n), s],
      [normalize(s.r), s],
    ]),
  )
export function parseTrades(text, catalog) {
  const entries = []
  if (/<[^>]+market_listing_row/i.test(text)) entries.push(...steamHTML(text))
  else if (/(?:^|\n)\s*[+−-]\s/.test(text)) entries.push(...steamText(text))
  else
    for (const row of text.trim().split(/\r?\n/)) {
      if (!row.trim() || /^(date|дата)[;,\t]/i.test(row.trim())) continue
      const [day, op, name, p, q, received, flag] = row
        .split(row.includes(';') ? ';' : row.includes('\t') ? '\t' : ',')
        .map((v) => v.trim().replace(/^"|"$/g, ''))
      const side = /^(покупка|куплено|buy)$/i.test(op)
        ? 'buy'
        : /^(продажа|продано|sell)$/i.test(op)
          ? 'sell'
          : ''
      const price = parseMoney(p),
        qty = Number(q || 1)
      entries.push({
        name,
        date: standardDate(day),
        side,
        price,
        qty,
        ...(side === 'sell'
          ? { net: received ? parseMoney(received) : netOf(price), inferred: flag === '1' }
          : {}),
      })
    }
  if (catalog) for (const t of entries) t.name = canonical(t.name, catalog)
  const valid = entries.filter(validTrade)
  return { valid, invalid: entries.length - valid.length }
}
export function csv(items) {
  return [
    'date;side;name;price;qty;net;estimated_gross',
    ...items.map((t) =>
      [
        t.date,
        t.side,
        t.name.replace(/[;\r\n]/g, ' ').replace(/^[=+@-]/, "'$&"),
        inputMoney(t.price),
        t.qty,
        inputMoney(t.net),
        t.inferred ? 1 : 0,
      ].join(';'),
    ),
  ].join('\r\n')
}
