import { useEffect, useRef, useState } from 'react';
import { Chart, DoughnutController, ArcElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Filler, Tooltip } from 'chart.js';
import type { Review } from '../lib/types';

Chart.register(DoughnutController, ArcElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Filler, Tooltip);
const colors = ['#36b883', '#e35b72', '#eda64b'];
export function DashboardCharts({ counts, reviews }: { counts: { approved: number; changes: number; pending: number }; reviews: Review[] }) {
 const [chart, setChart] = useState<'status' | 'monthly'>('status');
 const donut = useRef<HTMLCanvasElement>(null); const trend = useRef<HTMLCanvasElement>(null);
 const total = counts.approved + counts.changes + counts.pending;
 const year = new Date().getFullYear();
 const monthly = Array.from({ length: 12 }, (_, month) => reviews.filter(r => { const date = new Date(r.createdAt); return date.getFullYear() === year && date.getMonth() === month; }).length);
 useEffect(() => {
  if (!donut.current || !trend.current) return;
  const d = new Chart(donut.current, { type: 'doughnut', data: { labels: total ? ['승인', '거절', '검수 대기'] : ['등록된 영상 없음'], datasets: [{ data: total ? [counts.approved, counts.changes, counts.pending] : [1], backgroundColor: total ? colors : ['#e5e8ef'], borderWidth: 0, hoverOffset: 3 }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, cutout: '76%', plugins: { tooltip: { enabled: !!total } } } });
  const l = new Chart(trend.current, { type: 'line', data: { labels: Array.from({ length: 12 }, (_, i) => `${i + 1}월`), datasets: [{ label: '검수 기록', data: monthly, borderColor: '#eda64b', backgroundColor: '#eda64b18', pointBackgroundColor: '#171c25', pointBorderColor: '#eda64b', pointRadius: 4, borderWidth: 2, fill: true, tension: 0.18 }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { tooltip: { displayColors: false } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#b5b9c4', font: { family: 'Pretendard Variable', size: 12 } } }, y: { beginAtZero: true, suggestedMax: Math.max(4, ...monthly), border: { display: false }, grid: { color: '#303541' }, ticks: { precision: 0, color: '#b5b9c4', font: { family: 'Pretendard Variable', size: 12 } } } } } });
  return () => { d.destroy(); l.destroy(); };
 }, [counts.approved, counts.changes, counts.pending, reviews, total, year]);
 return <section className={`dashboard-charts chart-${chart}`} aria-label="프로젝트 검수 통계"><nav className="chart-switch" aria-label="통계 차트 선택"><button aria-pressed={chart === 'status'} onClick={() => setChart('status')}>검수 현황</button><button aria-pressed={chart === 'monthly'} onClick={() => setChart('monthly')}>월별 기록</button></nav>
  <article className="chart-card"><header><h2>검수 현황</h2><span>영상 기준</span></header><div className="distribution-layout"><div className="donut-wrap"><canvas ref={donut} role="img" aria-label={`전체 ${total}편, 승인 ${counts.approved}편, 거절 ${counts.changes}편, 검수 대기 ${counts.pending}편`}/><div className="donut-center"><strong>{total.toLocaleString()}</strong><span>전체 영상</span></div></div><dl className="chart-legend">{[['승인', counts.approved], ['거절', counts.changes], ['검수 대기', counts.pending]].map(([name, count], i) => <div key={name}><dt><i style={{ backgroundColor: colors[i] }}/>{name}</dt><dd>{count}<span>편</span></dd></div>)}</dl></div></article>
  <article className="chart-card trend-card"><header><h2>월별 검수 기록</h2><span>{year}년 · 의견 및 결과</span></header><div className="trend-canvas"><canvas ref={trend} role="img" aria-label={`${year}년 월별 검수 기록. ${monthly.map((n, i) => `${i + 1}월 ${n}건`).join(', ')}`}/></div></article>
 </section>;
}

