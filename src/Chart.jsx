import React, { useEffect, useRef, useState, useMemo } from 'react'
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
  CrosshairMode,
  createSeriesMarkers,
} from 'lightweight-charts'
import { ChevronUp, ChevronDown, RefreshCw } from 'lucide-react'
import { aggregate, ema, num, titleOf, pct, wear } from './math'
const green = '#26a69a',
  red = '#f23645',
  orange = '#ffab40',
  blue = '#448aff'
export const steps = { 1: '1ч', 4: '4ч', 12: '12ч', 24: '1Д', 72: '3Д', 168: '1Н' }
export const ranges = {
  '1Д': 1,
  '5Д': 5,
  '1М': 30,
  '3М': 90,
  '6М': 182,
  '1Г': 365,
  '3Г': 1095,
  Все: Infinity,
}
function draw(ctx, mode, points, toXY) {
  if (points.length < 1) return
  const [[x, y], [a, b] = [x, y]] = points.map(toXY)
  if ([x, y, a, b].some((v) => v == null || !isFinite(v))) return
  const line = (i, j, k, l) => {
    ctx.beginPath()
    ctx.moveTo(i, j)
    ctx.lineTo(k, l)
    ctx.stroke()
  }
  ctx.strokeStyle = '#528aff'
  ctx.fillStyle = '#4777ff26'
  ctx.lineWidth = 1.6
  ctx.font = '13px Arial'
  if (mode === 'horizontal') line(0, y, 5000, y)
  else if (mode === 'vertical') line(x, 0, x, 4000)
  else if (mode === 'box' || mode === 'measure') {
    ctx.fillRect(x, y, a - x, b - y)
    ctx.strokeRect(x, y, a - x, b - y)
    if (mode === 'measure' && points[1]) {
      const delta = points[1].p - points[0].p
      ctx.fillStyle = '#a5c5ff'
      ctx.fillText(
        num(delta) + ' ₽  (' + pct((delta / points[0].p) * 100) + ')',
        Math.min(x, a),
        Math.min(y, b) - 7,
      )
    }
  } else if (mode === 'fib') {
    for (const n of [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
      ctx.strokeStyle = n > 0.5 ? green : orange
      const level = y + (b - y) * n
      line(x, level, a, level)
      ctx.fillStyle = ctx.strokeStyle
      ctx.fillText(n, Math.min(x, a) + 2, level - 4)
    }
  } else if (mode === 'text') {
    ctx.fillStyle = '#c9dcff'
    ctx.font = '16px Arial'
    ctx.fillText(points[0].label || '', x, y)
  } else if (mode === 'pen') {
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (const p of points.slice(1)) ctx.lineTo(...toXY(p))
    ctx.stroke()
  } else line(x, y, a, b)
}
export default function Chart({
  data,
  position,
  name,
  hours,
  kind,
  options,
  tool,
  setTool,
  drawings,
  add,
  hidden,
  locked,
  magnet,
  actions,
  range,
  refresh,
  loading,
  trades,
  search,
  info,
}) {
  const host = useRef(),
    overlay = useRef(),
    live = useRef(),
    draft = useRef([]),
    [hover, setHover] = useState(null),
    [compact, toggle] = useState(window.innerWidth <= 610)
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 610px)')
    const resize = () => toggle(narrow.matches)
    narrow.addEventListener('change', resize)
    return () => narrow.removeEventListener('change', resize)
  }, [])
  const bars = useMemo(() => aggregate(data?.rows || [], hours), [data, hours])
  const lines = useMemo(() => [ema(bars, 9), ema(bars, 21)], [bars])
  const index = hover == null ? bars.length - 1 : bars.findIndex((b) => b.time === hover)
  const bar = bars[index] || bars.at(-1),
    delta = bar?.close - bar?.open
  live.current = { tool, add, setTool, drawings, hidden, locked }
  useEffect(() => {
    draft.current = []
    actions.current?.paint()
  }, [tool, hidden, locked, drawings])
  useEffect(() => {
    if (!bars.length) return
    setHover(null)
    const grid = { color: options.grid ? '#212635' : 'transparent' }
    const chart = createChart(host.current, {
      autoSize: true,
      layout: { background: { color: '#131722' }, textColor: '#b2b5be', fontFamily: 'Arial', fontSize: 12 },
      localization: { locale: 'ru-RU', priceFormatter: (n) => num(n), dateFormat: 'dd MMM yyyy' },
      grid: { horzLines: grid, vertLines: grid },
      rightPriceScale: {
        borderColor: '#2a2e39',
        minimumWidth: 76,
        scaleMargins: { top: 0.19, bottom: options.volume ? 0.22 : 0.08 },
        mode: options.log ? 1 : 0,
      },
      timeScale: {
        borderColor: '#2a2e39',
        timeVisible: hours < 24,
        secondsVisible: false,
        rightOffset: 7,
        barSpacing: 8,
        minBarSpacing: 0.01,
      },
      crosshair: {
        mode: magnet ? CrosshairMode.Magnet : CrosshairMode.Normal,
        vertLine: { color: '#82899a', labelBackgroundColor: '#363c4e' },
        horzLine: { color: '#82899a', labelBackgroundColor: '#363c4e' },
      },
    })
    const candle = kind === 'Свечи'
    const main = chart.addSeries(
      candle ? CandlestickSeries : kind === 'Линия' ? LineSeries : AreaSeries,
      candle
        ? {
            upColor: green,
            downColor: red,
            borderVisible: false,
            wickUpColor: green,
            wickDownColor: red,
            priceLineStyle: 3,
          }
        : { lineColor: blue, color: blue, lineWidth: 2, topColor: '#2962ff55', bottomColor: '#2962ff00' },
    )
    main.setData(candle ? bars : bars.map((b) => ({ time: b.time, value: b.close })))
    if (options.volume) {
      const vol = chart.addSeries(HistogramSeries, {
        priceScaleId: 'vol',
        priceFormat: { type: 'volume' },
        lastValueVisible: false,
        priceLineVisible: false,
      })
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } })
      vol.setData(
        bars.map((b) => ({
          time: b.time,
          value: b.volume,
          color: b.close >= b.open ? '#26a69a80' : '#f2364580',
        })),
      )
    }
    for (const [i, key] of ['ema9', 'ema21'].entries())
      if (options[key]) {
        chart
          .addSeries(LineSeries, {
            color: i ? blue : orange,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          })
          .setData(lines[i])
      }
    if (options.markers) {
      if (position)
        main.createPriceLine({
          price: position.cost / position.qty / 100,
          color: '#8874ee',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'Покупка',
        })
      const markers = trades
        .filter((t) => t.name === name)
        .map((t) => {
          const buy = t.side === 'buy'
          return {
            time: Date.parse(t.date) / 1000,
            position: buy ? 'belowBar' : 'aboveBar',
            color: buy ? '#38bfff' : '#ff716c',
            shape: buy ? 'arrowUp' : 'arrowDown',
            text: (buy ? 'К ' : 'П ') + num(t.price / 100),
          }
        })
        .filter((t) => t.time >= bars[0].time && t.time <= bars.at(-1).time + hours * 3600)
        .sort((a, b) => a.time - b.time)
      createSeriesMarkers(main, markers)
    }
    const scale = chart.timeScale()
    const fit = () => {
      let count = range
        ? bars.filter((b) => b.time >= bars.at(-1).time - ranges[range] * 86400).length
        : Math.max(40, Math.min(135, Math.floor(host.current.clientWidth / 8.4)))
      count = Math.min(bars.length, Math.max(5, count))
      chart.priceScale('right').applyOptions({ autoScale: true })
      scale.setVisibleLogicalRange({
        from: bars.length - count - 0.5,
        to: bars.length + Math.max(2, count * 0.064),
      })
    }
    fit()
    const xy = (point) => {
      const idx = bars.findLastIndex((b) => b.time <= point.t)
      return [idx < 0 ? null : scale.logicalToCoordinate(idx), main.priceToCoordinate(point.p)]
    }
    const point = (e) => {
      if (!e.point || !e.time) return
      const p = main.coordinateToPrice(e.point.y)
      if (p != null) return { p, t: e.time }
    }
    let cursor
    function paint() {
      const canvas = overlay.current
      if (!canvas) return
      const w = scale.width(),
        h = host.current.clientHeight - scale.height()
      if (w <= 0 || h <= 0) return
      const dpr = window.devicePixelRatio
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      canvas.width = w * dpr
      canvas.height = h * dpr
      const c = canvas.getContext('2d')
      c.scale(dpr, dpr)
      const { hidden, drawings, tool } = live.current
      if (!hidden) for (const d of drawings) draw(c, d.tool, d.points, xy)
      if (draft.current.length) draw(c, tool, [...draft.current, ...(cursor ? [cursor] : [])], xy)
    }
    const layer = overlay.current
    const locate = (e) => {
      const bounds = layer.getBoundingClientRect()
      const x = e.clientX - bounds.left,
        y = e.clientY - bounds.top
      const time = scale.coordinateToTime(x)
      if (!time) return
      const sample = point({ time, point: { y } })
      if (magnet && sample) {
        const bar = bars.find((b) => b.time === time)
        if (bar)
          sample.p = [bar.open, bar.close, bar.low, bar.high].sort(
            (a, b) => Math.abs(a - sample.p) - Math.abs(b - sample.p),
          )[0]
      }
      return sample
    }
    layer.onpointerdown = (e) => {
      const { tool, locked, add, setTool } = live.current
      const p = locate(e)
      if (!p || tool === 'cursor' || locked || e.button !== 0) return
      if (tool === 'pen') layer.setPointerCapture(e.pointerId)
      if (tool === 'text') {
        p.label = window.prompt('Текст на графике')
        if (!p.label) return
      }
      draft.current.push(p)
      if (['horizontal', 'vertical', 'text'].includes(tool) || draft.current.length > 1) {
        add({ tool, points: draft.current })
        draft.current = []
        setTool('cursor')
      }
      paint()
    }
    layer.onpointermove = (e) => {
      cursor = locate(e)
      if (cursor && draft.current.length && live.current.tool === 'pen') draft.current.push(cursor)
      if (draft.current.length) paint()
    }
    layer.onpointerup = () => {
      if (live.current.tool === 'pen' && draft.current.length) {
        if (draft.current.length > 1) live.current.add({ tool: 'pen', points: draft.current })
        draft.current = []
        live.current.setTool('cursor')
        paint()
      }
    }
    chart.subscribeCrosshairMove((e) => {
      cursor = point(e)
      setHover(e.time ?? null)
      if (draft.current.length || live.current.drawings.length) paint()
    })
    const frame = () => requestAnimationFrame(paint)
    scale.subscribeVisibleLogicalRangeChange(frame)
    scale.subscribeSizeChange(frame)
    const zoom = (factor) => {
      const r = scale.getVisibleLogicalRange()
      if (r) scale.setVisibleLogicalRange({ from: r.to - (r.to - r.from) * factor, to: r.to })
    }
    actions.current = {
      paint,
      fit,
      zoom,
      save() {
        const snap = chart.takeScreenshot()
        snap.getContext('2d').drawImage(overlay.current, 0, 0)
        const a = document.createElement('a')
        a.download = titleOf(name) + ' ' + steps[hours] + '.png'
        a.href = snap.toDataURL()
        a.click()
      },
    }
    return () => {
      layer.onpointerdown = layer.onpointermove = layer.onpointerup = null
      chart.remove()
      actions.current = null
      draft.current = []
      layer.width = 0
    }
  }, [bars, kind, lines, options, magnet, range, trades, position])
  return (
    <section className={'plot ' + (tool === 'cursor' ? '' : 'drawing')}>
      <div className="canvas" ref={host} />
      <canvas className="drawing-layer" ref={overlay} />
      <div className="legend">
        <div className="headline">
          <button onClick={search} className="skin-name">
            {titleOf(name)} <span>({wear(name)})</span>
          </button>
          <span className="source">· {steps[hours]} · Steam</span>
          <button
            className={'status ' + (data?.stale ? 'old' : '')}
            title="Источник котировок"
            onClick={info}
          >
            <i />
          </button>
          {bar && (
            <div className={'ohlc ' + (delta >= 0 ? 'up' : 'down')}>
              {['open', 'high', 'low', 'close'].map((k, i) => (
                <span key={k}>
                  <b>{['О', 'М', 'Мин', 'З'][i]}</b>
                  {num(bar[k])}{' '}
                </span>
              ))}
              {delta > 0 ? '+' : ''}
              {num(delta)} ({pct((delta / bar.open) * 100)})
            </div>
          )}
        </div>
        {bar && !compact && (
          <div className="leg-values">
            {options.volume && (
              <div>
                Объём <span className={delta >= 0 ? 'up' : 'down'}>{num(bar.volume, 0)}</span>
              </div>
            )}
            {options.ema9 && (
              <div>
                EMA <b>9 close</b> <span style={{ color: orange }}>{num(lines[0][index]?.value)}</span>
              </div>
            )}
            {options.ema21 && (
              <div>
                EMA <b>21 close</b> <span style={{ color: blue }}>{num(lines[1][index]?.value)}</span>
              </div>
            )}
          </div>
        )}
        <button className="fold" onClick={() => toggle(!compact)} title={compact ? 'Развернуть легенду' : 'Свернуть легенду'}>
          {compact ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>
      {!bars.length && (
        <div className="middle">
          {loading ? (
            'Загружаем данные Steam…'
          ) : (
            <>
              Нет истории продаж для этого варианта
              <button className="btn" onClick={refresh}>
                <RefreshCw />
                Повторить
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
