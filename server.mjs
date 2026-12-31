import express from 'express'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync, readdirSync } from 'node:fs'
import { history, rates } from './market.mjs'
import { validTrade } from './src/math.js'

const app = express(),
  port = Number(process.env.PORT || 4173),
  host = 'localhost:' + port,
  base = 'http://' + host
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
mkdirSync('.local', { recursive: true })
const db = new DatabaseSync('.local/terminal.db')
db.exec(
  'CREATE TABLE IF NOT EXISTS journals (owner TEXT PRIMARY KEY, rev INTEGER, body TEXT); CREATE TABLE IF NOT EXISTS market (name TEXT PRIMARY KEY, body TEXT)',
)
const saved = db.prepare('SELECT body FROM market WHERE name=?')
const initial = new Map(
  readdirSync('data')
    .filter((s) => /^\d+\.json$/.test(s))
    .map((file) => {
      const d = json('data/' + file)
      return [d.name, d]
    }),
)
const catalog = json('public/catalog.json')
const names = new Set()
for (const item of catalog)
  for (const w of item.w) {
    for (const prefix of ['', ...(item.t ? ['StatTrak™ '] : []), ...(item.s ? ['Souvenir '] : [])]) {
      names.add(item.n.replace(/^([★] )?/, (_, star) => (star || '') + prefix) + ' (' + w + ')')
    }
  }
const sessions = new Map(),
  pending = new Map(),
  token = () => randomBytes(32).toString('hex')
const cookies = { httpOnly: true, sameSite: 'lax', path: '/' }
const ttl = 7 * 86400000
setInterval(() => {
  for (const map of [sessions, pending]) for (const [id, s] of map) if (s.until < Date.now()) map.delete(id)
}, 60000).unref()
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (req.headers.host === '127.0.0.1:' + port && req.method === 'GET')
    return res.redirect(base + req.originalUrl)
  if (req.headers.host !== host || (req.method !== 'GET' && req.headers.origin !== base))
    return res.sendStatus(403)
  res.set({
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  })
  if (/^\/(auth|api)/.test(req.path)) res.set('Cache-Control', 'no-store')
  req.cookie = Object.fromEntries((req.headers.cookie || '').split(/;\s*/).map((s) => s.split('=')))
  const sess = sessions.get(req.cookie.svSession)
  if (sess?.until > Date.now()) req.user = sess.id
  next()
})
const endpoint = 'https://steamcommunity.com/openid/login'
const ns = 'http://specs.openid.net/auth/2.0',
  selector = ns + '/identifier_select'
const callback = (state) => base + '/auth/return?state=' + state
app.get('/auth/steam', (req, res) => {
  const state = token(),
    client = token()
  pending.set(client, { state, until: Date.now() + 600000 })
  res.cookie('svLogin', client, { ...cookies, maxAge: 600000 })
  res.redirect(
    endpoint +
      '?' +
      new URLSearchParams({
        'openid.ns': ns,
        'openid.mode': 'checkid_setup',
        'openid.return_to': callback(state),
        'openid.realm': base + '/',
        'openid.identity': selector,
        'openid.claimed_id': selector,
      }),
  )
})
app.get('/auth/return', async (req, res) => {
  const flow = pending.get(req.cookie.svLogin)
  pending.delete(req.cookie.svLogin)
  res.clearCookie('svLogin', cookies)
  const fail = () => res.redirect('/?error=steam')
  const args = new URL(req.originalUrl, base).searchParams
  if (!flow || flow.until < Date.now() || args.get('state') !== flow.state) return fail()
  const get = (k) => args.get('openid.' + k)
  const id = get('claimed_id')?.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/)?.[1]
  const signed = get('signed')?.split(',') || []
  const timestamp = Date.parse(get('response_nonce')?.slice(0, 20))
  if (
    !id ||
    get('identity') !== get('claimed_id') ||
    get('ns') !== ns ||
    get('mode') !== 'id_res' ||
    get('op_endpoint') !== endpoint ||
    get('return_to') !== callback(flow.state) ||
    !Number.isFinite(timestamp) ||
    Math.abs(Date.now() - timestamp) > 600000 ||
    ['op_endpoint', 'claimed_id', 'identity', 'return_to', 'response_nonce', 'assoc_handle'].some(
      (k) => !signed.includes(k),
    )
  )
    return fail()
  const body = new URLSearchParams()
  for (const [k, v] of args)
    if (k.startsWith('openid.')) {
      if (body.has(k)) return fail()
      body.set(k, v)
    }
  body.set('openid.mode', 'check_authentication')
  try {
    const reply = await fetch(endpoint, {
      method: 'POST',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!reply.ok || !/^is_valid:true\r?$/m.test(await reply.text())) return fail()
    const sid = token()
    sessions.delete(req.cookie.svSession)
    sessions.set(sid, { id, until: Date.now() + ttl })
    res.cookie('svSession', sid, { ...cookies, maxAge: ttl }).redirect('/?login=ok')
  } catch {
    return fail()
  }
})
app.post('/auth/logout', (req, res) => {
  sessions.delete(req.cookie.svSession)
  res.clearCookie('svSession', cookies).sendStatus(204)
})
app.get('/api/me', (req, res) => {
  const row = req.user && db.prepare('SELECT rev,body FROM journals WHERE owner=?').get(req.user)
  res.json({ id: req.user || null, rev: row?.rev || 0, items: row ? JSON.parse(row.body) : [] })
})
app.put('/api/journal', express.json({ limit: '5mb' }), (req, res) => {
  if (!req.user) return res.sendStatus(401)
  const { items, rev, owner } = req.body || {}
  if (owner !== req.user || !Array.isArray(items) || items.length > 15000 || !items.every(validTrade))
    return res.sendStatus(400)
  const current = db.prepare('SELECT rev FROM journals WHERE owner=?').get(req.user)
  if ((current?.rev || 0) !== rev) return res.sendStatus(409)
  db.prepare('INSERT OR REPLACE INTO journals VALUES (?,?,?)').run(req.user, rev + 1, JSON.stringify(items))
  res.json({ rev: rev + 1 })
})
app.get('/api/inventory', async (req, res) => {
  if (!req.user) return res.sendStatus(401)
  try {
    const reply = await fetch(
      'https://steamcommunity.com/inventory/' + req.user + '/730/2?l=english&count=5000',
      { signal: AbortSignal.timeout(15000) },
    )
    const data = await reply.json()
    if (!data.success) throw Error()
    const desc = new Map(data.descriptions?.map((d) => [d.classid + '_' + d.instanceid, d.market_hash_name]))
    const counts = {}
    for (const a of data.assets || []) {
      const n = desc.get(a.classid + '_' + a.instanceid)
      if (names.has(n)) counts[n] = (counts[n] || 0) + Number(a.amount)
    }
    res.json({ counts, more: !!data.more_items })
  } catch {
    res.sendStatus(503)
  }
})
let fx = json('data/rates.json'),
  nextRate = 0,
  nextFetch = 0
const inflight = new Map()
function load(name) {
  const row = saved.get(name)
  return row ? JSON.parse(row.body) : initial.get(name)
}
async function refresh(name) {
  if (Date.now() < nextFetch) throw Error('Повторите через несколько секунд')
  nextFetch = Date.now() + 2400
  if (Date.now() > nextRate) {
    nextRate = Date.now() + 3600000
    try {
      fx = await rates()
    } catch {}
  }
  try {
    const data = await history(name, fx)
    db.prepare('INSERT OR REPLACE INTO market VALUES (?,?)').run(name, JSON.stringify(data))
    return data
  } catch (e) {
    if (e.message.includes('429')) nextFetch = Date.now() + 60000
    throw e
  }
}
app.get('/api/market', async (req, res) => {
  const { name, force } = req.query
  if (!names.has(name)) return res.sendStatus(404)
  const old = load(name)
  if (old && Date.now() - old.at < (force ? 60000 : 1800000)) return res.json(old)
  try {
    if (!inflight.has(name))
      inflight.set(
        name,
        refresh(name).finally(() => inflight.delete(name)),
      )
    res.json(await inflight.get(name))
  } catch (e) {
    if (old) res.json({ ...old, stale: true })
    else res.status(503).json({ error: e.message })
  }
})
app.post('/api/quotes', express.json({ limit: '128kb' }), (req, res) => {
  if (!Array.isArray(req.body) || req.body.length > 400) return res.sendStatus(400)
  const result = {}
  for (const name of req.body)
    if (names.has(name)) {
      const d = load(name)
      if (d) result[name] = { at: d.at, rows: d.rows.slice(-96) }
    }
  res.json(result)
})
if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, fs: { deny: ['**/.local/**', '**/.git/**', '**/.env*'] } },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else app.use(express.static('dist'))
app.listen(port, '127.0.0.1', () => console.log('SkinView  ' + base))
