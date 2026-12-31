import React, { useState, useMemo } from 'react'
import {
  Plus,
  ArrowUpFromLine,
  ChevronDown,
  ChevronUp,
  Trash2,
  ArrowRight,
  Download,
  FileUp,
  Wallet,
  Calculator,
  History,
  RefreshCw,
  Pencil,
  Info,
} from 'lucide-react'
import {
  day,
  rub,
  pct,
  tone,
  netOf,
  parseMoney,
  inputMoney,
  quote,
  shortDate,
  today,
  validTrade,
  gross,
} from './math'
import { parseTrades, csv, canonical, nameMap } from './import'
export function Money({ value, set, placeholder, autoFocus = false, required = true }) {
  return (
    <div className="money">
      <input
        required={required}
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
      <span>₽</span>
    </div>
  )
}
function Calc({ data, position, info }) {
  const current = quote(data)
  const reference = data?.rows.findLast((r) => r[0] <= current.stamp - day * 30)
  const [a, A] = useState(null),
    [b, B] = useState(null)
  const basis = position ? Math.round(position.cost / position.qty) : reference?.[1]
  const buy = a ?? inputMoney(basis),
    sell = b ?? inputMoney(current.price)
  const x = parseMoney(buy),
    y = parseMoney(sell),
    z = y >= 3 ? netOf(y) : null
  const diff = x && z ? z - x : null
  return (
    <div className="calc">
      <div className="calc-left">
        <label>
          Цена покупки
          <Money value={buy} set={A} placeholder="0,00" />
        </label>
        <ArrowRight className="muted arrow" size={18} />
        <label>
          Цена продажи
          <Money value={sell} set={B} placeholder="0,00" />
        </label>
        <div className="explain">
          {a === null && position
            ? 'Средняя покупка · ' + position.qty + ' шт. в портфеле'
            : a === null && reference
              ? 'Для примера взята цена за ' + shortDate(reference[0] * 1000)
              : 'Расчёт на один предмет'}
          <button
            onClick={() => {
              A(null)
              B(null)
            }}
            title="Сбросить цены"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>
      <div className="calc-summary">
        <div>
          Без комиссии{' '}
          <strong className={tone(x && z ? y - x : null)}>{rub(x && z ? y - x : null, true)}</strong>
        </div>
        <div>
          <button onClick={info}>
            Комиссия Steam <Info size={13} />
          </button>
          <strong>{z ? '−' + rub(y - z) : '—'}</strong>
        </div>
        <div>
          На кошелёк <strong>{rub(z)}</strong>
        </div>
      </div>
      <div className="calc-result">
        <div>Чистая прибыль</div>
        <div className={'profit ' + tone(diff)}>{rub(diff, true)}</div>
        <span className={'roi ' + tone(diff)}>{pct(diff === null ? null : (diff / x) * 100)}</span>
      </div>
    </div>
  )
}
const tabs = [
  ['Калькулятор', Calculator],
  ['Мои сделки', History],
  ['Портфель', Wallet],
]
function exportData(trades) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv(trades)], { type: 'text/csv;charset=utf-8' }))
  a.download = 'SkinView-' + today() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function Ledger({ tab, setTab, data, quotes, book, trades, setModal, choose, edit, remove, user }) {
  return (
    <section className={'ledger ' + (tab < 0 ? 'closed' : '')}>
      <div className="tabs">
        {tabs.map(([name, Icon], i) => (
          <button key={i} onClick={() => setTab(i)} className={tab === i ? 'active' : ''}>
            <Icon />
            {name}
          </button>
        ))}
        <div className="push" />
        {trades.length > 0 && (
          <button title="Экспорт CSV" onClick={() => exportData(trades)}>
            <Download />
          </button>
        )}
        <button title="Импорт сделок" onClick={() => setModal('import')}>
          <ArrowUpFromLine />
          <span>Импорт</span>
        </button>
        <button className="addtrade" onClick={() => edit()} title="Добавить сделку">
          <Plus />
          <span>Добавить сделку</span>
        </button>
        <button onClick={() => setTab(tab === -1 ? 0 : -1)} title="Свернуть панель">
          {tab === -1 ? <ChevronUp /> : <ChevronDown />}
        </button>
      </div>
      {tab === 0 && (
        <Calc
          key={data?.name}
          data={data}
          position={book.positions.find((t) => t.name === data?.name)}
          info={() => setModal('info')}
        />
      )}
      {tab > 0 && !trades.length && (
        <div className="empty">
          <strong>Здесь появятся ваши {tab === 1 ? 'покупки и продажи' : 'открытые позиции'}</strong>
          <span>
            Добавьте сделку или импортируйте историю Steam.{' '}
            {user ? '' : 'Гостевой журнал хранится в браузере.'}
          </span>
        </div>
      )}
      {tab === 1 && !!trades.length && (
        <div className="scroll">
          <div className="totals">
            Продано {rub(book.revenue)} · Зачислено {rub(book.received)} · Комиссия {rub(book.fees)} · По
            закрытым позициям <b className={tone(book.realized)}>{rub(book.realized, true)}</b>
          </div>
          <table>
            <thead>
              <tr>
                {[
                  'Дата',
                  'Скин',
                  'Сделка',
                  'Шт.',
                  'Покупка / шт.',
                  'Продажа / шт.',
                  'Сборы',
                  'Зачислено',
                  'До сборов',
                  'Прибыль',
                  '',
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {book.lines
                .slice()
                .reverse()
                .map((t) => {
                  const s = book.sales.find((a) => t.index === a.index),
                    pre = s && !s.pending ? t.price * t.qty - s.basis : null
                  return (
                    <tr key={t.index}>
                      <td>{shortDate(t.date + 'T12:00')}</td>
                      <td>
                        <button title={t.name} className="truncate" onClick={() => choose(t.name)}>
                          {t.name}
                        </button>
                      </td>
                      <td className={s ? 'down' : 'up'}>{s ? 'Продажа' : 'Покупка'}</td>
                      <td>{t.qty}</td>
                      <td>{rub(!s ? t.price : s.pending ? null : s.basis / t.qty)}</td>
                      <td>{s ? (t.inferred ? '≈ ' : '') + rub(t.price) : '—'}</td>
                      <td>{s ? rub((t.price - t.net) * t.qty) : '—'}</td>
                      <td>{s ? rub(t.net * t.qty) : '—'}</td>
                      <td className={tone(pre)}>{rub(pre, true)}</td>
                      <td className={tone(s?.profit)}>
                        {s?.pending ? 'Нет покупки' : rub(s?.profit, true)}{' '}
                        {s && !s.pending && <div>{pct((100 * s.profit) / s.basis)}</div>}
                      </td>
                      <td>
                        <button title="Изменить" onClick={() => edit(t.index)}>
                          <Pencil size={14} />
                        </button>
                        <button title="Удалить сделку" onClick={() => remove(t.index)}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      )}
      {tab === 2 && !!trades.length && (
        <div className="scroll">
          <div className="totals">
            В открытых позициях {rub(book.paid - book.cost)} · Закрытая прибыль{' '}
            <b className={tone(book.realized)}>{rub(book.realized, true)}</b> · Расчёт FIFO
          </div>
          {book.positions.length ? (
            <table>
              <thead>
                <tr>
                  {[
                    'Скин',
                    'Кол-во',
                    'Средняя покупка',
                    'Стоимость',
                    'По рынку',
                    'После комиссии',
                    'Прибыль',
                    '',
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {book.positions.map((t) => {
                  const p = quote(quotes[t.name]).price,
                    net = p ? netOf(p) * t.qty : null,
                    diff = net ? net - t.cost : null
                  return (
                    <tr key={t.name}>
                      <td>
                        <button onClick={() => choose(t.name)}>{t.name}</button>
                      </td>
                      <td>{t.qty}</td>
                      <td>{rub(t.cost / t.qty)}</td>
                      <td>{rub(t.cost)}</td>
                      <td>{p ? rub(p * t.qty) : '—'}</td>
                      <td>{rub(net)}</td>
                      <td className={tone(diff)}>
                        {rub(diff, true)} {diff != null && pct((diff / t.cost) * 100)}
                      </td>
                      <td>
                        <button className="link" onClick={() => edit(undefined, t.name)}>
                          Записать продажу
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty">Открытых позиций нет</div>
          )}
        </div>
      )}
    </section>
  )
}
export function TradeForm({ item, name, price, save, user, catalog }) {
  const [side, S] = useState(item?.side || 'buy'),
    [amount, A] = useState(inputMoney(item?.price ?? price)),
    [net, N] = useState(inputMoney(item?.net)),
    [error, E] = useState('')
  const [skin, K] = useState(item?.name || name)
  const x = parseMoney(amount),
    payout = net ? parseMoney(net) : netOf(x)
  function submit(e) {
    e.preventDefault()
    const fields = new FormData(e.target)
    const t = {
      side,
      name: canonical(skin.trim(), nameMap(catalog)),
      date: fields.get('date'),
      price: x,
      qty: Number(fields.get('qty')),
      ...(side === 'sell' ? { net: payout, inferred: !!item?.inferred && x === item.price } : {}),
    }
    if (!validTrade(t)) return E('Проверьте цену, количество, дату и сумму зачисления.')
    save(t)
  }
  return (
    <form className="form" onSubmit={submit}>
      <div className="seg">
        {['buy', 'sell'].map((s, i) => (
          <button type="button" className={side === s ? 'chosen' : ''} key={s} onClick={() => S(s)}>
            {i ? 'Продажа' : 'Покупка'}
          </button>
        ))}
      </div>
      <label>
        Скин и состояние
        <input value={skin} onChange={(e) => K(e.target.value)} list="names" required maxLength={250} />
      </label>
      <datalist id="names">
        {catalog
          .filter((s) => skin.length >= 2 && s.n.toLowerCase().includes(skin.toLowerCase().split(' (')[0]))
          .slice(0, 20)
          .flatMap((s) => s.w.map((w) => <option key={s.n + w} value={s.n + ' (' + w + ')'} />))}
      </datalist>
      <div className="pair">
        <label>
          Дата
          <input type="date" name="date" defaultValue={item?.date || today()} max={today()} required />
        </label>
        <label>
          Количество
          <input type="number" name="qty" min="1" max="10000" required defaultValue={item?.qty || 1} />
        </label>
      </div>
      <label>
        {side === 'buy' ? 'Цена покупки за штуку' : 'Покупатель платит за штуку'}
        <Money
          value={amount}
          set={(v) => {
            A(v)
            N('')
          }}
          autoFocus
          placeholder="0,00"
        />
      </label>
      {side === 'sell' && (
        <>
          <label>
            На кошелёк за штуку {net ? '' : '· расчёт'}
            <Money
              required={false}
              value={net}
              set={(v) => {
                N(v)
                if (v && parseMoney(v) && !x) A(inputMoney(gross(parseMoney(v))))
              }}
              placeholder={inputMoney(payout || 0)}
            />
          </label>
          <small>
            Укажите точное зачисление, если оно отличается от расчёта. Комиссия за штуку{' '}
            {rub(x && payout ? x - payout : null)}.
          </small>
        </>
      )}
      <small>
        {user
          ? 'Сохранится в локальном журнале SteamID ' + user
          : 'Гостевой журнал хранится только в этом браузере.'}
      </small>
      {error && <span className="down">{error}</span>}
      <button className="primary">Сохранить сделку</button>
    </form>
  )
}
export function Import({ save, trades, guest, user, catalog }) {
  const [text, T] = useState(''),
    [repeat, R] = useState(false)
  const map = useMemo(() => nameMap(catalog), [catalog])
  const { valid, invalid } = useMemo(() => parseTrades(text, map), [text, map])
  const key = (t) => [t.date, t.side, t.name, t.price, t.qty, t.net].join(';')
  const seen = new Set(trades.map(key)),
    filtered = valid.filter((t) => !seen.has(key(t)))
  const list = repeat ? valid : filtered
  return (
    <div className="form import">
      <small>
        Откройте{' '}
        <a href="https://steamcommunity.com/market/#myhistory" target="_blank" rel="noreferrer">
          историю торговой площадки Steam ↗
        </a>
        . Вставьте строки покупок и продаж с ценами в рублях или выберите сохранённую страницу HTML. «+» у
        предмета означает покупку, «−» — продажу. Зачисление Steam уже учитывает комиссию.
      </small>
      <div className="row">
        <label className="btn file">
          <FileUp size={17} />
          HTML, CSV или TXT
          <input
            hidden
            type="file"
            accept=".htm,.html,.csv,.txt"
            onChange={async (e) => {
              if (e.target.files[0]) T(await e.target.files[0].text())
            }}
          />
        </label>
        {user && guest.length > 0 && (
          <button className="btn" onClick={() => T(csv(guest))}>
            Из гостевого журнала
          </button>
        )}
      </div>
      <textarea
        onPaste={(e) => {
          const html = e.clipboardData.getData('text/html')
          if (html.includes('market_listing_row') && parseTrades(html, map).valid.length) {
            e.preventDefault()
            T(html)
          }
        }}
        placeholder={
          'Дата;Операция;Скин;Цена;Количество;Зачислено\n2026-03-01;Покупка;AK-47 | Neon Rider (Field-Tested);3200;1;'
        }
        value={text}
        onChange={(e) => T(e.target.value)}
      />
      <small>
        В CSV цены указаны за штуку. Для продажи укажите цену до комиссии и, если известно, зачисление. Записи
        одного дня идут от ранних к поздним. Для графика нужно название с износом. Знакомые русские названия
        переводятся автоматически.
      </small>
      {text && (
        <>
          <strong>
            Распознано {valid.length} · С ошибками {invalid} · Уже в журнале {valid.length - filtered.length}
          </strong>
          {valid.length !== filtered.length && (
            <label className="check">
              <input type="checkbox" checked={repeat} onChange={(e) => R(e.target.checked)} />
              Добавить совпадения повторно
            </label>
          )}
          <div className="preview">
            {list.map((t, i) => (
              <div key={i}>
                {t.date} · {t.side === 'buy' ? 'Покупка' : 'Продажа'} · {t.name} × {t.qty} · {rub(t.price)}{' '}
                {t.net ? '→ ' + rub(t.net) : ''}
              </div>
            ))}
          </div>
          <small>
            Проверьте даты и суммы. При отсутствии года берётся последняя прошедшая дата. Цена продажи из
            истории восстановлена приблизительно.
          </small>
        </>
      )}
      <button disabled={!list.length} onClick={() => save(list)} className="primary">
        Импортировать {list.length || ''}
      </button>
    </div>
  )
}
