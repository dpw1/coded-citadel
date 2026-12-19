import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
} from 'chart.js'
import { bindChartResize, safeChartResize } from '../../utils/chartUtils'
import {
  formatMoney,
  formatPriceHistoryDate,
  summarizePriceHistory,
} from '../../lib/steamPriceTrackerApi'
import SptModal from './SptModal'

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip)

function gradientFill(chart, height, topAlpha = 0.2) {
  const { ctx } = chart
  const grad = ctx.createLinearGradient(0, 0, 0, height)
  grad.addColorStop(0, `rgba(255,153,0,${topAlpha})`)
  grad.addColorStop(1, 'rgba(255,153,0,0)')
  return grad
}

function moveCopy(move) {
  if (move === 'better') return 'a lower price (better)'
  if (move === 'worse') return 'a higher price (worse)'
  return 'the same price'
}

function vsStartCopy(vsStart) {
  if (vsStart === 'better') return 'Lower than when you started watching.'
  if (vsStart === 'worse') return 'Higher than when you started watching.'
  return 'Back to the price you first saw.'
}

export default function SptPriceHistoryModal({ alert, currency, locale, onClose }) {
  const canvasRef = useRef(null)
  const name = alert?.apps?.name || `App ${alert?.appid}`
  const summary = summarizePriceHistory(alert?.price_history, alert?.created_at)
  const { points, changeCount, lastMove, vsStart, first, last } = summary

  useEffect(() => {
    const canvas = canvasRef.current
    const series = summarizePriceHistory(alert?.price_history, alert?.created_at).points
    if (!canvas || series.length < 2) return undefined

    Chart.defaults.color = '#7a8599'
    Chart.defaults.font.family = "'Inter', sans-serif"
    Chart.defaults.font.size = 11

    const labels = series.map((row) => formatPriceHistoryDate(row.observed_at, locale))
    const values = series.map((row) => Number(row.final_cents))
    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            data: values,
            borderColor: '#ff9900',
            borderWidth: 2.5,
            fill: true,
            backgroundColor: (ctx) => gradientFill(ctx.chart, 220, 0.2),
            tension: 0.4,
            pointRadius: 4,
            pointBackgroundColor: '#ff9900',
            pointBorderColor: '#090b10',
            pointBorderWidth: 2,
            pointHoverRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#131824',
            borderColor: '#1f2636',
            borderWidth: 1,
            titleColor: '#7a8599',
            bodyColor: '#ffffff',
            callbacks: {
              label: (ctx) => ` ${formatMoney(ctx.parsed.y, currency, locale)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { color: '#1a2130' },
            ticks: { color: '#7a8599', maxTicksLimit: 8 },
          },
          y: {
            beginAtZero: false,
            grid: { color: '#1a2130' },
            ticks: {
              color: '#7a8599',
              callback: (value) => formatMoney(Math.round(Number(value)), currency, locale),
            },
          },
        },
      },
    })

    const unbindResize = bindChartResize(chart)
    requestAnimationFrame(() => safeChartResize(chart))
    return () => {
      unbindResize()
      chart.destroy()
    }
  }, [alert?.price_history, alert?.created_at, currency, locale])

  if (!alert || typeof document === 'undefined') return null

  return createPortal(
    <SptModal
      onClose={onClose}
      title="Price history"
      titleId="spt-price-history-title"
      size="plans"
    >
      <p className="CC__spt-checkout__copy">
        {name}
        {changeCount
          ? ` · ${changeCount} price change${changeCount === 1 ? '' : 's'} since you started watching.`
          : ' · No recorded changes yet.'}
      </p>
      {points.length >= 2 ? (
        <div className="CC__spt-price-chart" style={{ height: 220 }}>
          <canvas ref={canvasRef} aria-label={`Price history for ${name}`} />
        </div>
      ) : (
        <p className="CC__spt-hint">We will plot the first price and every change after that.</p>
      )}
      <p className="CC__spt-hint">
        Started at {first ? formatMoney(first.final_cents, currency, locale) : '-'}
        {first?.observed_at ? ` (${formatPriceHistoryDate(first.observed_at, locale)})` : ''}. Now{' '}
        {last ? formatMoney(last.final_cents, currency, locale) : '-'}.
        {lastMove ? ` Last change was ${moveCopy(lastMove)}.` : ''}
        {vsStart ? ` ${vsStartCopy(vsStart)}` : ''}
      </p>
    </SptModal>,
    document.body,
  )
}
