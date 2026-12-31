import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregate, quote, netOf, gross, journal, parseMoney, validTrade } from '../src/math.js'
import { parseTrades, csv, nameMap } from '../src/import.js'
import { readFileSync } from 'node:fs'
const catalog = nameMap(JSON.parse(readFileSync('public/catalog.json')))
const name = 'AK-47 | Neon Rider (Field-Tested)'
const buy = { name, date: '2026-03-04', price: 10000, qty: 2, side: 'buy' }
const sale = { name, date: '2026-03-05', price: 17250, net: 15000, qty: 3, side: 'sell' }
test('Amounts and minimum fees', () => {
  assert.equal(parseMoney('1 123,40'), 112340)
  assert.equal(parseMoney('-1'), null)
  assert.equal(parseMoney('1.234'), null)
  assert.equal(netOf(3), 1)
  assert.equal(netOf(11500), 10000)
  for (let n = 1; n < 100000; n++) assert.equal(netOf(gross(n)), n)
  assert.equal(validTrade({ ...buy, date: '2025-02-29' }), false)
})
test('FIFO uses real credit and excludes unpaired sales from profit', () => {
  const b = journal([sale, buy, { ...buy, price: 16000 }])
  assert.equal(b.sales[0].basis, 36000)
  assert.equal(b.realized, 9000)
  assert.equal(b.positions[0].cost, 16000)
  assert.equal(journal([sale]).sales[0].profit, null)
  assert.equal(journal([sale]).realized, 0)
})
test('CSV round trip, Steam Russian item, sign, year and exact payout', () => {
  assert.deepEqual(
    parseTrades(csv([buy, sale])).valid.map((t) => t.price),
    [10000, 17250],
  )
  const input =
    '−\n1 000,00 руб.\n12 мар. 2025\nAK-47 | Неоновый гонщик (После полевых испытаний)\n+\n900,00 руб.\n9 мар. 2025\nAK-47 | Неоновый гонщик (После полевых испытаний)'
  const { valid } = parseTrades(input, catalog)
  assert.equal(valid.length, 2)
  assert.equal(valid[0].name, name)
  assert.equal(valid[0].date, '2025-03-09')
  assert.equal(valid[1].net, 100000)
  assert.equal(valid[1].price, 115000)
  assert.equal(journal(valid).realized, 10000)
})
test('Quotes are based on median samples and their volumes', () => {
  const rows = [
    [86400, 5000, 10],
    [172800, 5100, 2],
    [176400, 4900, 1],
  ]
  const bars = aggregate(rows, 24)
  assert.deepEqual(bars[1], { time: 172800, open: 50, high: 51, low: 49, close: 49, volume: 3 })
  assert.equal(quote({ rows }).pct, -2)
})
