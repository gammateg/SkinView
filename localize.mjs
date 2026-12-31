import { readFile, writeFile } from 'node:fs/promises'
const url = 'https://raw.githubusercontent.com/xrris/CS-API/main/public/api/'
const [en, ru] = await Promise.all(
  ['en', 'ru'].map(async (lang) => (await fetch(url + lang + '/skins.json')).json()),
)
const names = new Map(ru.map((s) => [s.id, s.name]))
const translate = new Map(en.map((s) => [s.name, names.get(s.id)]))
const catalog = JSON.parse(await readFile('public/catalog.json', 'utf8'))
for (const item of catalog) item.r = translate.get(item.n) || item.r
console.log('Translated', catalog.filter((s) => s.n !== s.r).length)
await writeFile('public/catalog.json', JSON.stringify(catalog))
