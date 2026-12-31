import { writeFile } from 'node:fs/promises'
import { rates, history } from './market.mjs'
const list = [
  'AK-47 | Neon Rider',
  'AWP | Asiimov',
  'M4A1-S | Printstream',
  'USP-S | Kill Confirmed',
  'Desert Eagle | Blaze',
  'AK-47 | Redline',
  'Glock-18 | Fade',
  'M4A4 | The Emperor',
  'AWP | Wildfire',
  'AK-47 | The Empress',
  'M4A1-S | Hyper Beast',
  'AWP | Neo-Noir',
]
const base = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/'
const get = async (lang) => (await fetch(base + 'public/api/' + lang + '/skins.json')).json()
const [en, ru] = await Promise.all([
  get('en'),
  get('ru')
    .catch(async () => (await fetch('https://bymykel.github.io/CSGO-API/api/ru/skins.json')).json())
    .catch(() => []),
])
const byId = new Map(ru.map((s) => [s.id, s]))
const catalog = en
  .filter((s) => s.wears?.length && s.image)
  .map((s) => ({
    n: s.name,
    r: byId.get(s.id)?.name || s.name,
    w: s.wears.map((w) => w.name),
    i: s.image,
    c: s.rarity.color,
    t: s.stattrak,
    s: s.souvenir,
  }))
const fx = await rates()
console.log(fx)
await writeFile('data/rates.json', JSON.stringify(fx))
await writeFile('public/catalog-license.txt', await (await fetch(base + 'LICENSE')).text())
const watch = []
for (let i = 0; i < list.length; i++) {
  const s = catalog.find((s) => s.n === list[i])
  if (!s) {
    console.log('missing', list[i])
    continue
  }
  const name = s.n + ' (' + (s.w.includes('Field-Tested') ? 'Field-Tested' : s.w[0]) + ')'
  watch.push(name)
  try {
    const r = await fetch(s.i + '/360fx260f')
    if (r.ok) {
      s.i = '/items/' + i + '.png'
      await writeFile('public' + s.i, Buffer.from(await r.arrayBuffer()))
    }
    console.log(name, r.status)
  } catch (e) {
    console.log(e.message)
  }
}
await writeFile('public/catalog.json', JSON.stringify(catalog))
await writeFile('src/watch.json', JSON.stringify(watch))
for (const [i, name] of watch.entries()) {
  try {
    const data = await history(name, fx)
    console.log(name, data.rows.length, data.rows.at(-1))
    await writeFile('data/' + i + '.json', JSON.stringify(data))
  } catch (e) {
    console.log(name, e.message)
    if (e.message.includes('429')) break
  }
  await new Promise((resolve) => setTimeout(resolve, 2400))
}
