import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, CheckCircle2, ClipboardCheck, Film, MessageSquare, ChevronRight } from 'lucide-react';
import type { Data } from '../lib/types';
import { latestStatus } from '../lib/review-status';
import { DashboardCharts } from './DashboardCharts';

export function IntegratedDashboard({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
 const [view, setView] = useState<'charts' | 'projects'>('charts'); const [page, setPage] = useState(0); const [size, setSize] = useState(1);
 const panel = useRef<HTMLElement>(null);
 const summary = useMemo(() => {
  const status = new Map(data.videos.map(video => [video.id, latestStatus(data.reviews.filter(review => review.video === video.id))]));
  const counts = { approved: 0, changes: 0, pending: 0 };
  for (const state of status.values()) counts[state]++;
  const projects = data.projects.map(project => {
   const videos = data.videos.filter(video => video.project === project.id); const states = { approved: 0, changes: 0, pending: 0 };
   for (const video of videos) states[status.get(video.id) || 'pending']++;
   return { ...project, ...states, total: videos.length };
  });
  return { counts, projects };
 }, [data]);
 useEffect(() => { const element = panel.current; if (!element) return;
  const measure = () => { const body = element.querySelector('.integrated-table-body'); const height = body?.getBoundingClientRect().height || 0; if (!height) return; const header = element.querySelector('thead')?.getBoundingClientRect().height || 0;
   setSize(Math.max(1, Math.floor((height - header) / (window.innerWidth <= 800 ? 114 : 64)))); };
  const observer = new ResizeObserver(measure); observer.observe(element); measure(); return () => observer.disconnect();
 }, [view]);
 useEffect(() => setPage(0), [size]);
 const pages = Math.max(1, Math.ceil(summary.projects.length / size)); const current = Math.min(page, pages - 1);
 return <>
  <section className="stats integrated-stats" aria-label="후미디어 전체 통계">{[
   { title: '대학·기관', count: data.projects.length, unit: '개', icon: Building2, className: '' },
   { title: '전체 영상', count: data.videos.length, unit: '편', icon: Film, className: '' },
   { title: '검수 대기', count: summary.counts.pending, unit: '편', icon: ClipboardCheck, className: 'amber' },
   { title: '거절', count: summary.counts.changes, unit: '편', icon: MessageSquare, className: 'red' },
   { title: '승인 완료', count: summary.counts.approved, unit: '편', icon: CheckCircle2, className: 'green' }
  ].map(item => <div className={`stat ${item.className}`} key={item.title}><div><span>{item.title}</span><strong>{item.count}<small>{item.unit}</small></strong></div><item.icon size={22}/></div>)}</section>
  <nav className="integrated-switch" aria-label="통합 통계 화면"><button aria-pressed={view === 'charts'} onClick={() => setView('charts')}>전체 검수 통계</button><button aria-pressed={view === 'projects'} onClick={() => setView('projects')}>대학별 현황</button></nav>
  <div className={`integrated-chart-area ${view === 'charts' ? 'is-visible' : ''}`}><DashboardCharts counts={summary.counts} reviews={data.reviews}/></div>
  <section className={`content-panel integrated-projects ${view === 'projects' ? 'is-visible' : ''}`} ref={panel} aria-label="대학별 검수 현황">
   <header className="integrated-table-heading"><h2>대학별 검수 현황</h2><span>검수 기록 {data.reviews.length.toLocaleString()}건</span></header>
   <div className="integrated-table-body"><table><thead><tr><th>대학·기관</th><th>전체 영상</th><th>검수 대기</th><th>거절</th><th>승인 완료</th><th>승인율</th><th/></tr></thead><tbody>{summary.projects.slice(current * size, (current + 1) * size).map(project => <tr key={project.id}>
    <td><button className="institution-open" onClick={() => onOpen(project.id)}>{project.name}</button></td><td data-label="전체 영상">{project.total}편</td><td data-label="검수 대기">{project.pending}편</td><td data-label="거절">{project.changes}편</td><td data-label="승인 완료">{project.approved}편</td><td data-label="승인율">{project.total ? `${Math.round(project.approved / project.total * 100)}%` : '—'}</td><td><button aria-label={`${project.name} 현황 열기`} onClick={() => onOpen(project.id)}><ChevronRight size={17}/></button></td>
   </tr>)}</tbody></table>{!summary.projects.length && <div className="empty"><h3>등록된 대학·기관이 없습니다</h3></div>}</div>
   <footer className="panel-footer"><span>전체 {summary.projects.length}개 대학·기관</span><div className="pagination"><button aria-label="이전 대학 페이지" disabled={current === 0} onClick={() => setPage(p => p - 1)}>이전</button><span>{current + 1} / {pages}</span><button aria-label="다음 대학 페이지" disabled={current + 1 >= pages} onClick={() => setPage(p => p + 1)}>다음</button></div></footer>
  </section>
 </>;
}

