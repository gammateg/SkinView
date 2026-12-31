import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Search,
  ChevronDown,
  Plus,
  Minus,
  CirclePlus,
  ChartCandlestick,
  ChartNoAxesCombined,
  ChartArea,
  ChartSpline,
  AlarmClockPlus,
  Undo2,
  Redo2,
  Settings,
  Maximize,
  Minimize,
  Camera,
  Crosshair,
  Slash,
  ChartNoAxesGantt,
  Square,
  Brush,
  Type,
  Ruler,
  ZoomIn,
  Magnet,
  LockKeyhole,
  LockKeyholeOpen,
  Eye,
  EyeOff,
  Trash2,
  Star,
  Bell,
  Layers,
  Wallet,
  BookOpen,
  RefreshCw,
  HelpCircle,
  X,
  Check,
  Ellipsis,
  PanelRight,
  ExternalLink,
  ArrowDownUp,
  LogOut,
  History,
  PackageOpen,
  Maximize2,
  RotateCcw,
} from 'lucide-react'
import Chart, { steps, ranges } from './Chart'
import { Ledger, Import, TradeForm, Money } from './Ledger'
import {
  journal,
  rub,
  num,
  pct,
  quote,
  baseName,
  titleOf,
  tone,
  wear,
  steamURL,
  parseMoney,
  shortDate,
  netOf,
} from './math'
import defaults from './watch.json'
import './style.css'

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('sv.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
const store = (key, v) => localStorage.setItem('sv.' + key, JSON.stringify(v))
function useSaved(key, fallback) {
  const [v, set] = useState(() => load(key, fallback))
  useEffect(() => {
    store(key, v)
  }, [key, v])
  return [v, set]
}
function Steam() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width="21" height="21">
      <path d="M12 0C5.7 0 .55 4.85.04 11.02l6.44 2.67a3.4 3.4 0 0 1 1.94-.61l2.9-4.2a4.54 4.54 0 1 1 4.54 4.56l-4.13 2.95a3.49 3.49 0 0 1-6.89.59L.26 15.1A12 12 0 1 0 12 0M8.25 19a2.61 2.61 0 0 0 1-5.01 2.6 2.6 0 0 0-1.94-.01l1.57.65a1.92 1.92 0 0 1-1.47 3.55l-1.53-.64A2.6 2.6 0 0 0 8.25 19M15.85 12a3.12 3.12 0 1 0 0-6.24 3.12 3.12 0 0 0 0 6.24m0-.78a2.34 2.34 0 1 1 0-4.68 2.34 2.34 0 0 1 0 4.68" />
    </svg>
  )
}
function Btn({ i: I, t, active, children, onClick, cl = '', ...props }) {
  return (
    <button
      title={t}
      aria-label={t}
      className={cl + (active ? ' selected' : '')}
      onClick={onClick}
      {...props}
    >
      {I && <I />}
      {children}
    </button>
  )
}
function Clock() {
  const [date, D] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => D(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="clock">
      {date.toLocaleTimeString('ru-RU')} UTC{date.getTimezoneOffset() <= 0 ? '+' : ''}
      {-date.getTimezoneOffset() / 60}
    </span>
  )
}
const skinMap = new Map()
function Icon({ name }) {
  const item = skinMap.get(baseName(name))
  return item ? (
    <img
      className="skin"
      alt=""
      loading="lazy"
      src={item.i.startsWith('/') ? item.i : item.i + '/180fx130f'}
    />
  ) : (
    <PackageOpen />
  )
}
function Watch({ names, setNames, name, select, open, quotes, refresh, info, position, portfolio }) {
  const [sort, S] = useState(0),
    [manage, M] = useState(false)
  const sorted = names
    .map((n) => ({ n, ...quote(quotes[n]) }))
    .sort((a, b) =>
      sort === 1 ? b.price - a.price : sort === 2 ? b.pct - a.pct : sort === 3 ? a.pct - b.pct : 0,
    )
  const { price, diff, pct: change, stamp, volume, min, max } = quote(quotes[name])
  return (
    <aside className="watch">
      <div className="watch-head">
        <button onClick={() => M(!manage)}>
          Список котировок <ChevronDown size={16} />
        </button>
        <div className="push" />
        <Btn t="Добавить скин" i={Plus} onClick={open} />
        <Btn
          t="По умолчанию, по цене, по росту или по падению"
          i={ArrowDownUp}
          active={sort}
          onClick={() => S((sort + 1) % 4)}
        />
        <Btn t="Изменить список" i={Ellipsis} active={manage} onClick={() => M(!manage)} />
      </div>
      <div className="columns">
        <button onClick={() => S(0)}>Скин</button>
        <button onClick={() => S(sort === 1 ? 0 : 1)}>Цена ₽ {sort === 1 ? '↓' : ''}</button>
        <button onClick={() => S(sort === 2 ? 3 : 2)}>
          Изм. % {sort === 2 ? '↓' : sort === 3 ? '↑' : ''}
        </button>
      </div>
      <div className="watch-scroll">
        {sorted.map((s) => (
          <div key={s.n} className={'watchline ' + (s.n === name ? 'current' : '')}>
            <button
              className="watch-row"
              title={s.n + (s.stamp ? ' · ' + shortDate(s.stamp * 1000) : '')}
              onClick={() => select(s.n)}
            >
              <div className="pair-name">
                <Icon name={s.n} />
                <div>
                  <strong>{titleOf(s.n).split(' | ')[0]}</strong>
                  <small>
                    {titleOf(s.n).split(' | ')[1]}
                    {wear(s.n) !== 'Field-Tested'
                      ? ' · ' +
                        wear(s.n)
                          .split(/[- ]/)
                          .map((x) => x[0])
                          .join('')
                      : ''}
                  </small>
                </div>
              </div>
              <div>{s.price ? num(s.price / 100) : '—'}</div>
              <div className={tone(s.pct)}>{pct(s.pct)}</div>
            </button>
            {manage && (
              <Btn
                t="Убрать из списка"
                cl="del"
                i={X}
                onClick={() => setNames(names.filter((a) => a !== s.n))}
              />
            )}
          </div>
        ))}
        {!names.length && (
          <button className="btn" onClick={open}>
            Добавить скин
          </button>
        )}
      </div>
      <div className="detail">
        <div className="detail-name">
          <strong>{titleOf(name)}</strong>
          <div className="push" />
          <Btn t="Обновить котировки" i={RefreshCw} onClick={refresh} />
          <a title="На торговую площадку" href={steamURL(name)} target="_blank" rel="noreferrer">
            <ExternalLink size={17} />
          </a>
        </div>
        <small>{wear(name)} · Counter-Strike 2</small>
        <div className="hero">
          <Icon name={name} />
        </div>
        <div className="price">
          {price ? num(price / 100) : '—'} <span>RUB</span>{' '}
          <b className={tone(diff)}>
            {diff != null && (diff > 0 ? '+' : '') + num(diff / 100) + ' (' + pct(change) + ')'}
          </b>
        </div>
        <button className="sub" onClick={info}>
          <i className={quoteOld(stamp) ? 'old' : ''} />
          Steam Market{' '}
          {stamp &&
            '· ' +
              new Date(stamp * 1000).toLocaleString('ru-RU', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
        </button>
        {price && (
          <div className="rangebar">
            <div>
              <span>{num(min / 100)}</span>Диапазон за 24ч<span>{num(max / 100)}</span>
            </div>
            <div className="bar">
              <i style={{ left: (max === min ? 50 : (100 * (price - min)) / (max - min)) + '%' }} />
            </div>
          </div>
        )}
        {position ? (
          <button onClick={portfolio} className="position">
            <div>
              Покупка × {position.qty} · {rub(position.cost / position.qty)}
            </div>
            <b className={tone(price && netOf(price) * position.qty - position.cost)}>
              {price ? rub(netOf(price) * position.qty - position.cost, true) : '—'}
            </b>
          </button>
        ) : (
          <div className="detail-line">
            Объём продаж за 24ч <strong>{volume ?? '—'} шт.</strong>
          </div>
        )}
      </div>
    </aside>
  )
}
const quoteOld = (stamp) => !stamp || Date.now() / 1000 - stamp > 86400
function Finder({ catalog, select, names, setNames, addMode }) {
  const [query, Q] = useState(''),
    [wearType, W] = useState('Авто'),
    [extra, P] = useState('')
  const result = useMemo(() => {
    const keys = query.toLowerCase().trim().split(/\s+/)
    const source = query.trim()
      ? catalog
      : [...defaults.map((n) => skinMap.get(baseName(n))).filter(Boolean), ...catalog]
    return [
      ...new Map(
        source
          .filter(
            (s) =>
              keys.every((k) => (s.n + ' ' + s.r).toLowerCase().includes(k)) &&
              (wearType === 'Авто' || s.w.includes(wearType)) &&
              (!extra || (extra === 'StatTrak™ ' ? s.t : s.s)),
          )
          .map((s) => [s.n, s]),
      ).values(),
    ].slice(0, 100)
  }, [query, wearType, extra, catalog])
  const full = (s) =>
    s.n.replace(/^([★] )?/, (_, star) => (star || '') + extra) +
    ' (' +
    (wearType === 'Авто' ? (s.w.includes('Field-Tested') ? 'Field-Tested' : s.w[0]) : wearType) +
    ')'
  return (
    <div className="finder">
      <div className="searchbox">
        <Search />
        <input
          autoFocus
          placeholder="Введите название скина"
          value={query}
          onChange={(e) => Q(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && result[0]) select(full(result[0]), addMode)
          }}
        />
      </div>
      <div className="filters">
        <select value={wearType} onChange={(e) => W(e.target.value)}>
          {['Авто', 'Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'].map((w) => (
            <option key={w} value={w}>
              {w === 'Авто' ? 'Износ по умолчанию' : w}
            </option>
          ))}
        </select>
        <select value={extra} onChange={(e) => P(e.target.value)}>
          <option value="">Обычный</option>
          <option value="StatTrak™ ">StatTrak™</option>
          <option value="Souvenir ">Souvenir</option>
        </select>
      </div>
      <div className="results">
        {result.map((s) => {
          const n = full(s),
            starred = names.includes(n)
          return (
            <div key={s.n}>
              <button onClick={() => select(n, addMode)}>
                <Icon name={n} />
                <div>
                  {titleOf(n)}
                  <small>{wear(n)}</small>
                </div>
              </button>
              <Btn
                t="В списке котировок"
                active={starred}
                i={Star}
                onClick={() => setNames(starred ? names.filter((x) => x !== n) : [n, ...names])}
              />
            </div>
          )
        })}
        {!result.length && (
          <div className="empty">Скин не найден. Попробуйте английское название или другой износ.</div>
        )}
      </div>
    </div>
  )
}
const tools = [
  ['cursor', Crosshair, 'Перекрестие'],
  ['line', Slash, 'Линия тренда'],
  ['horizontal', Minus, 'Горизонтальная линия'],
  ['vertical', Minus, 'Вертикальная линия'],
  ['fib', ChartNoAxesGantt, 'Коррекция Фибоначчи'],
  ['pen', Brush, 'Кисть'],
  ['box', Square, 'Прямоугольник'],
  ['text', Type, 'Текст'],
  ['measure', Ruler, 'Измерить изменение цены'],
]
const kinds = { Свечи: ChartCandlestick, Линия: ChartSpline, Область: ChartArea }
const config = {
  volume: 'Объём продаж',
  ema9: 'EMA 9 · Экспоненциальная средняя',
  ema21: 'EMA 21 · Экспоненциальная средняя',
  markers: 'Покупки и продажи',
  grid: 'Сетка графика',
  log: 'Логарифмическая шкала',
}
const titles = {
  search: 'Поиск скина',
  add: 'Добавить в список',
  trade: 'Запись сделки',
  import: 'Импорт сделок',
  settings: 'Настройки графика',
  info: 'О данных и расчётах',
  alerts: 'Оповещения',
  account: 'Аккаунт Steam',
  inventory: 'Инвентарь CS2',
  layers: 'Объекты на графике',
}
const initialOptions = { volume: true, ema9: true, ema21: true, markers: true, grid: true, log: false }
function App() {
  const [catalog, C] = useState([]),
    [name, N] = useSaved('name', defaults[0]),
    [names, W] = useSaved('names', defaults)
  const [data, D] = useState(null),
    [quotes, Q] = useState({}),
    [loading, L] = useState(true)
  const [tab, T] = useState(0),
    [side, S] = useState(innerWidth > 940),
    [full, F] = useState(false)
  const [hours, H] = useSaved('hours', 168),
    [kind, K] = useSaved('kind', 'Свечи'),
    [range, R] = useState('')
  const [options, O] = useSaved('options', initialOptions),
    [tool, Z] = useState('cursor'),
    [magnet, G] = useState(false),
    [locked, B] = useState(false),
    [hidden, V] = useState(false)
  const [allDrawings, Y] = useSaved('drawings', {}),
    [redo, U] = useState([])
  const [menu, M] = useState(''),
    [modal, A] = useState(''),
    [message, J] = useState(''),
    [editing, E] = useState({}),
    [inventory, I] = useState(null)
  const [user, login] = useState(null),
    [trades, setTrades] = useState([]),
    [alerts, setAlerts] = useSaved('alerts', []),
    [threshold, setThreshold] = useState('')
  const actions = useRef(),
    timer = useRef(),
    serial = useRef(0),
    revision = useRef(0),
    busy = useRef(false),
    ready = useRef(false)
  const book = useMemo(() => journal(trades), [trades])
  const drawings = allDrawings[name] || []
  function tell(s) {
    J(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => J(''), 4800)
  }
  function show(k) {
    A(k)
    M('')
  }
  function select(n, add = false) {
    if (!skinMap.get(baseName(n))?.w.includes(wear(n)))
      return tell('Для графика укажите английское название с износом в записи сделки.')
    if (add && !names.includes(n)) W([n, ...names])
    if (name !== n) {
      N(n)
      D(null)
      U([])
      R('')
      Z('cursor')
    }
    if (innerWidth <= 940) S(false)
    show('')
  }
  useEffect(() => {
    fetch('/catalog.json')
      .then((r) => r.json())
      .then((list) => {
        list.forEach((s) => skinMap.set(s.n, s))
        C(list)
      })
      .catch(() => tell('Не удалось загрузить каталог'))
    fetch('/api/me')
      .then((r) => r.json())
      .then((v) => {
        login(v.id)
        revision.current = v.rev
        setTrades(v.id ? v.items : load('guest', []))
        ready.current = true
        if (location.search.includes('login=ok') && v.id) {
          T(1)
          show('import')
        }
        if (location.search.includes('error=steam')) tell('Steam не подтвердил вход. Повторите попытку.')
        window.history.replaceState({}, '', '/')
      })
      .catch(() => tell('Нет связи с локальным сервером'))
    const resize = () => {
      if (innerWidth <= 940) S(false)
    }
    window.addEventListener('resize', resize)
    const esc = (e) => {
      if (e.key === 'Escape') {
        A('')
        M('')
        Z('cursor')
        F(false)
      }
    }
    const click = (e) => {
      if (!e.target.closest('.popup-area')) M('')
    }
    document.addEventListener('keydown', esc)
    document.addEventListener('pointerdown', click)
    return () => {
      window.removeEventListener('resize', resize)
      document.removeEventListener('keydown', esc)
      document.removeEventListener('pointerdown', click)
    }
  }, [])
  async function fetchMarket(n, active = false, force = false) {
    const seq = active ? ++serial.current : 0
    if (active) L(true)
    try {
      const res = await fetch('/api/market?name=' + encodeURIComponent(n) + (force ? '&force=1' : ''))
      if (!res.ok) throw Error()
      const d = await res.json()
      Q((q) => ({ ...q, [n]: d }))
      if (active && seq === serial.current) {
        D((old) => (old?.at === d.at && old.stale === d.stale ? old : d))
        if (force || d.stale)
          tell(
            d.stale
              ? 'Steam недоступен. Показаны сохранённые данные.'
              : 'Данные Steam на ' + new Date(d.at).toLocaleString('ru-RU'),
          )
      }
    } catch {
      if (active && seq === serial.current)
        tell('Не удалось получить историю Steam. Повторите через несколько секунд.')
    } finally {
      if (active && seq === serial.current) L(false)
    }
  }
  const refresh = () => fetchMarket(name, true, true)
  useEffect(() => {
    fetchMarket(name, true)
    const poll = setInterval(() => {
      if (!document.hidden) fetchMarket(name, true)
    }, 600000)
    return () => clearInterval(poll)
  }, [name])
  const tracked = useMemo(
    () =>
      [...new Set([...names, ...book.positions.map((t) => t.name), ...alerts.map((t) => t.name)])].slice(
        0,
        400,
      ),
    [names, book, alerts],
  )
  useEffect(() => {
    let stop = false
    async function run() {
      const r = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tracked),
      })
      const cache = await r.json()
      if (stop) return
      Q((q) => ({ ...cache, ...q }))
      for (const n of tracked) {
        if (n === name || !skinMap.has(baseName(n)) || (cache[n] && Date.now() - cache[n].at < 1800000))
          continue
        await new Promise((resolve) => setTimeout(resolve, 3500))
        if (stop) return
        await fetchMarket(n)
      }
    }
    const start = () => run().catch(() => {})
    start()
    const id = setInterval(start, 1800000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [tracked, name, catalog])
  useEffect(() => {
    const hits = alerts.filter((a) => {
      const p = quote(quotes[a.name]).price
      return !a.hit && p && (a.up ? p >= a.amount : p <= a.amount)
    })
    if (hits.length) {
      tell('Цена достигнута · ' + hits.map((a) => a.name + ' ' + rub(a.amount)).join(', '))
      setAlerts(alerts.map((a) => (hits.includes(a) ? { ...a, hit: true } : a)))
    }
  }, [alerts, quotes])
  async function commit(items) {
    if (!ready.current || busy.current) return tell('Дождитесь загрузки журнала')
    busy.current = true
    try {
      if (user) {
        const r = await fetch('/api/journal', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ owner: user, items, rev: revision.current }),
        })
        if (!r.ok) return tell('Не удалось сохранить. Обновите страницу и проверьте вход.')
        revision.current = (await r.json()).rev
      } else store('guest', items)
      setTrades(items)
      show('')
      T(1)
      tell('Журнал сохранён')
    } catch {
      tell('Не удалось сохранить журнал')
    } finally {
      busy.current = false
    }
  }
  function edit(index, n) {
    E({
      index,
      n: n || name,
      item: trades[index] || (n ? { side: 'sell', name: n, price: quote(quotes[n]).price } : undefined),
    })
    show('trade')
  }
  function remove(i) {
    if (confirm('Удалить сделку из журнала?')) commit(trades.filter((_, k) => k !== i))
  }
  function draw(d) {
    Y({ ...allDrawings, [name]: d })
  }
  function undo() {
    if (!drawings.length) return
    U([...redo, drawings.at(-1)])
    draw(drawings.slice(0, -1))
  }
  function redoDraw() {
    if (!redo.length) return
    draw([...drawings, redo.at(-1)])
    U(redo.slice(0, -1))
  }
  function openInventory() {
    show('inventory')
    I(null)
    if (user)
      fetch('/api/inventory')
        .then((r) => r.json())
        .then(I)
        .catch(() => I({ error: true }))
  }
  function popup(key, button, children) {
    return (
      <div className="popup-area">
        <button
          className={menu === key ? 'selected' : ''}
          title={key}
          onClick={() => M(menu === key ? '' : key)}
        >
          {button}
          <ChevronDown size={14} />
        </button>
        {menu === key && <div className="popup">{children}</div>}
      </div>
    )
  }
  function setting(key) {
    return (
      <button key={key} className="setting" onClick={() => O({ ...options, [key]: !options[key] })}>
        <span className={options[key] ? 'checkbox on' : 'checkbox'}>
          {options[key] && <Check size={14} />}
        </span>
        {config[key]}
      </button>
    )
  }
  const steamButton = (
    <a className="steam" href="/auth/steam">
      <Steam />
      <span>Войти через Steam</span>
    </a>
  )
  const ChartIcon = kinds[kind]
  const current = quote(data)
  return (
    <main className={(full ? 'full ' : '') + (side ? 'side ' : '') + (tab > 0 ? 'wide-ledger' : '')}>
      <header>
        <button title="О SkinView" onClick={() => show('info')} className="brand">
          <img src="/mark.svg" />
          SkinView
        </button>
        <em />
        <Btn t="Поиск скина" i={Search} cl="ticker" onClick={() => show('search')}>
          <span>{titleOf(name)}</span>
        </Btn>
        <Btn
          t={names.includes(name) ? 'В списке котировок' : 'Добавить в список'}
          i={names.includes(name) ? Star : CirclePlus}
          cl={names.includes(name) ? 'fav' : ''}
          onClick={() => W(names.includes(name) ? names.filter((n) => n !== name) : [name, ...names])}
        />
        <em />
        {popup(
          'Интервал',
          steps[hours],
          Object.entries(steps).map(([v, label]) => (
            <button
              key={v}
              className={+v === hours ? 'selected' : ''}
              onClick={() => {
                H(+v)
                R('')
                M('')
              }}
            >
              {label} · {+v < 24 ? v + ' ч' : +v === 168 ? 'Неделя' : +v / 24 + ' дн.'}
            </button>
          )),
        )}
        <em />
        {popup(
          'Тип графика',
          <ChartIcon />,
          Object.entries(kinds).map(([k, I]) => (
            <button
              key={k}
              className={k === kind ? 'selected' : ''}
              onClick={() => {
                K(k)
                M('')
              }}
            >
              <I />
              {k}
            </button>
          )),
        )}
        <em />
        {popup(
          'Индикаторы',
          <>
            <ChartNoAxesCombined />
            <span className="labels">Индикаторы</span>
          </>,
          Object.keys(config).slice(0, 4).map(setting),
        )}
        <em />
        <Btn
          t="Создать оповещение"
          i={AlarmClockPlus}
          cl="alarm"
          onClick={() => {
            setThreshold('')
            show('alerts')
          }}
        >
          <span className="labels">Оповещение</span>
        </Btn>
        <em className="undo" />
        <Btn t="Отменить рисунок" i={Undo2} cl="undo" disabled={!drawings.length} onClick={undo} />
        <Btn t="Вернуть рисунок" i={Redo2} cl="undo" disabled={!redo.length} onClick={redoDraw} />
        <div className="push" />
        <Btn t="Настройки графика" i={Settings} onClick={() => show('settings')} />
        <Btn t="Развернуть график" i={full ? Minimize : Maximize} cl="expand" onClick={() => F(!full)} />
        <Btn t="Скачать график PNG" i={Camera} cl="cam" onClick={() => actions.current?.save()} />
        <Btn t="Список котировок" i={PanelRight} cl="mobile-side" onClick={() => S(!side)} />
        <em />
        {user ? (
          <Btn i={Steam} t="Аккаунт Steam" cl="steam" onClick={() => show('account')}>
            …{user.slice(-5)}
          </Btn>
        ) : (
          steamButton
        )}
      </header>
      <nav className="tools">
        {tools.map(([k, I, t], i) => (
          <React.Fragment key={k}>
            {[1, 8].includes(i) && <em />}
            <Btn
              t={t}
              i={I}
              cl={k}
              active={tool === k}
              onClick={() => {
                Z(tool === k ? 'cursor' : k)
                B(false)
                V(false)
              }}
            />
          </React.Fragment>
        ))}
        <Btn t="Приблизить" i={ZoomIn} onClick={() => actions.current?.zoom(0.7)} />
        <Btn t="Отдалить" i={Minus} onClick={() => actions.current?.zoom(1.35)} />
        <em />
        <Btn t="Магнит" i={Magnet} active={magnet} onClick={() => G(!magnet)} />
        <Btn
          t="Заблокировать рисунки"
          i={locked ? LockKeyhole : LockKeyholeOpen}
          active={locked}
          onClick={() => {
            B(!locked)
            Z('cursor')
          }}
        />
        <Btn t="Скрыть рисунки" i={hidden ? EyeOff : Eye} active={hidden} onClick={() => V(!hidden)} />
        <em />
        <Btn
          t="Удалить все рисунки"
          i={Trash2}
          disabled={locked}
          onClick={() => {
            if (drawings.length && confirm('Удалить все рисунки для этого скина?')) {
              draw([])
              U([])
            }
          }}
        />
        <div className="push" />
        <Btn t="Сбросить масштаб" i={Maximize2} onClick={() => actions.current?.fit()} />
      </nav>
      <div className="workspace">
        <div className="chartwrap">
          <Chart
            position={book.positions.find((t) => t.name === name)}
            {...{
              data,
              name,
              hours,
              kind,
              options,
              tool,
              setTool: Z,
              drawings,
              hidden,
              locked,
              magnet,
              actions,
              range,
              refresh,
              loading,
              trades,
            }}
            search={() => show('search')}
            info={() => show('info')}
            add={(d) => {
              draw([...drawings, d])
              U([])
            }}
          />
          <div className="timebar">
            {Object.keys(ranges).map((r) => (
              <button
                className={range === r ? 'selected' : ''}
                onClick={() => {
                  H(
                    r === '1Д'
                      ? 1
                      : r === '5Д'
                        ? 4
                        : r === '1М'
                          ? 12
                          : ['1Г', '3Г', 'Все'].includes(r)
                            ? 168
                            : 24,
                  )
                  R(r)
                }}
                key={r}
              >
                {r}
              </button>
            ))}
            <em />
            <Btn
              t="Сбросить масштаб"
              i={RotateCcw}
              onClick={() => {
                R('')
                actions.current?.fit()
              }}
            />
            <div className="push" />
            <Clock />
            <em />
            <Btn
              t="Логарифмическая шкала"
              active={options.log}
              onClick={() => O({ ...options, log: !options.log })}
            >
              лог
            </Btn>
            <Btn t="Автомасштаб" cl="auto" onClick={() => actions.current?.fit()}>
              авто
            </Btn>
          </div>
        </div>
        <Ledger
          {...{
            tab,
            setTab: T,
            data,
            quotes,
            book,
            trades,
            setModal: show,
            choose: select,
            edit,
            remove,
            user,
          }}
        />
      </div>
      {side && (
        <Watch
          position={book.positions.find((t) => t.name === name)}
          portfolio={() => {
            T(2)
            if (innerWidth <= 940) S(false)
          }}
          {...{ name, names, setNames: W, select, quotes, refresh }}
          open={() => show('add')}
          info={() => show('info')}
        />
      )}
      <nav className="rail">
        <Btn t="Список котировок" i={BookOpen} active={side} onClick={() => S(!side)} />
        <Btn t="Оповещения" i={Bell} onClick={() => show('alerts')}>
          {alerts.some((a) => a.hit) && <i />}
        </Btn>
        <Btn t="Инвентарь Steam" i={PackageOpen} onClick={openInventory} />
        <Btn t="Журнал сделок" i={History} active={tab === 1} onClick={() => T(1)} />
        <Btn t="Портфель" i={Wallet} active={tab === 2} onClick={() => T(2)} />
        <Btn t="Дерево объектов" i={Layers} onClick={() => show('layers')} />
        <div className="push" />
        <Btn t="Обновить цены" i={RefreshCw} onClick={refresh} />
        <Btn t="Справка" i={HelpCircle} onClick={() => show('info')} />
      </nav>
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show('')
          }}
        >
          <section role="dialog" aria-modal="true" className={'modal ' + modal}>
            <div className="modal-top">
              <h2>{titles[modal]}</h2>
              <Btn t="Закрыть" i={X} onClick={() => show('')} />
            </div>
            {['search', 'add'].includes(modal) && (
              <Finder {...{ catalog, select, names, setNames: W }} addMode={modal === 'add'} />
            )}
            {modal === 'trade' && (
              <TradeForm
                {...editing}
                name={editing.n}
                price={current.price}
                user={user}
                catalog={catalog}
                save={(t) =>
                  commit(
                    editing.index == null
                      ? [...trades, t]
                      : trades.map((x, i) => (i === editing.index ? t : x)),
                  )
                }
              />
            )}
            {modal === 'import' && (
              <Import
                catalog={catalog}
                user={user}
                trades={trades}
                guest={load('guest', [])}
                save={(list) => commit([...trades, ...list])}
              />
            )}
            {modal === 'settings' && (
              <div className="form">
                {Object.keys(config).map(setting)}
                <button className="btn" onClick={() => O(initialOptions)}>
                  Сбросить настройки
                </button>
              </div>
            )}
            {modal === 'account' && (
              <div className="form">
                SteamID {user}
                <button className="btn" onClick={openInventory}>
                  Инвентарь CS2
                </button>
                <button className="btn" onClick={() => show('import')}>
                  Импорт сделок
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    if ((await fetch('/auth/logout', { method: 'POST' })).ok) location.reload()
                  }}
                >
                  <LogOut />
                  Выйти
                </button>
              </div>
            )}
            {modal === 'inventory' && (
              <div className="form">
                {!user ? (
                  <>
                    <small>
                      Войдите, чтобы загрузить публичный инвентарь CS2. Цены покупок доступны после импорта
                      сделок.
                    </small>
                    {steamButton}
                  </>
                ) : !inventory ? (
                  'Загрузка…'
                ) : inventory.error ? (
                  'Не удалось получить инвентарь. Проверьте его видимость в настройках Steam.'
                ) : (
                  <>
                    {!Object.keys(inventory.counts).length && 'В инвентаре нет доступных скинов из каталога.'}
                    {inventory.more && <small>Показаны первые 5 000 предметов.</small>}
                    {Object.entries(inventory.counts).map(([n, q]) => (
                      <button className="inventory-row" key={n} onClick={() => select(n, true)}>
                        <Icon name={n} />
                        {n} × {q}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
            {modal === 'alerts' && (
              <div className="form">
                <label>
                  {name}
                  <Money value={threshold} set={setThreshold} />
                </label>
                <button
                  disabled={!current.price || !parseMoney(threshold)}
                  className="primary"
                  onClick={() => {
                    const amount = parseMoney(threshold)
                    setAlerts([...alerts, { name, amount, up: amount >= current.price }])
                    setThreshold('')
                  }}
                >
                  Следить за ценой
                </button>
                <small>
                  Проверка при обновлении котировок в открытом приложении. Интервал до 30 минут. Уведомления
                  остаются в этом браузере.
                </small>
                {alerts.map((a, i) => (
                  <div key={i} className="row">
                    {a.hit ? '✓ ' : ''}
                    {a.name} {a.up ? '≥' : '≤'} {rub(a.amount)}
                    <Btn t="Удалить" i={Trash2} onClick={() => setAlerts(alerts.filter((_, j) => i !== j))} />
                  </div>
                ))}
              </div>
            )}
            {modal === 'layers' && (
              <div className="form">
                {drawings.length === 0
                  ? 'Выберите инструмент слева и отметьте точки на графике.'
                  : drawings.map((d, i) => (
                      <div className="row" key={i}>
                        {tools.find((t) => t[0] === d.tool)?.[2]} · {num(d.points[0].p)} ₽
                        <Btn
                          i={Trash2}
                          t="Удалить"
                          disabled={locked}
                          onClick={() => draw(drawings.filter((_, j) => i !== j))}
                        />
                      </div>
                    ))}
              </div>
            )}
            {modal === 'info' && (
              <div className="form notes">
                <b>Цены Steam Market · CS2</b>
                <small>
                  График строится по медианам из{' '}
                  <a href={steamURL(name)} target="_blank" rel="noreferrer">
                    истории продаж Steam
                  </a>
                  . Свеча открывается предыдущим закрытием. Максимум и минимум отражают медианы, а не все
                  сделки. Для старых дат Steam даёт только дневные значения. Изменение за 24 часа считается от
                  последней точки.
                </small>
                {data && (
                  <small>
                    Загружено {new Date(data.at).toLocaleString('ru-RU')}.{' '}
                    {data.currency === 5
                      ? 'Данные в рублях.'
                      : 'Вся история пересчитана по одному курсу ' +
                        num(data.rate, 4) +
                        ' ₽ за 1 ' +
                        ({ 1: 'USD', 2: 'GBP', 3: 'EUR', 6: 'PLN', 7: 'BRL', 8: 'JPY', 20: 'CAD' }[
                          data.currency
                        ] || data.currency) +
                        ' на ' +
                        shortDate(data.date) +
                        '. '}
                    <a href="https://www.cbr-xml-daily.ru/" target="_blank" rel="noreferrer">
                      Курсы валют ЦБ РФ
                    </a>
                    . Суммы в кошельке могут отличаться.
                  </small>
                )}
                <b>Сделки и комиссия</b>
                <small>
                  Вход Steam подтверждает SteamID. Импортируйте историю через «Импорт» или добавьте сделки
                  вручную. Введите полную цену покупателя. К сумме продавца прибавляются сборы Steam 5% и CS2
                  10% с округлением в копейках. Можно указать реальное зачисление. Прибыль считается по FIFO.
                  Продажи без известной цены покупки не включаются в прибыль.
                </small>
                <small>
                  Гостевые записи хранятся в этом браузере, журнал SteamID — на локальном сервере. Папка
                  проекта может синхронизироваться с OneDrive.
                </small>
                <small>
                  <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
                    TradingView Lightweight Charts™
                  </a>{' '}
                  © 2026 TradingView, Inc. · <a href="/charts-license.txt">Apache 2.0</a>
                  <br />
                  Каталог <a href="https://github.com/ByMykel/CSGO-API">ByMykel</a> ·{' '}
                  <a href="https://github.com/xrris/CS-API">CS-API</a> ·{' '}
                  <a href="/catalog-license.txt">MIT</a> · Изображения Valve
                </small>
              </div>
            )}
          </section>
        </div>
      )}
      {message && (
        <div className="toast" onClick={() => J('')}>
          {message}
        </div>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
