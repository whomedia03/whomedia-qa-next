import { useMemo, useState } from 'react';
import { Building2, CheckCircle2, ClipboardCheck, Film, MessageSquare, ChevronRight, Activity } from 'lucide-react';
import type { Data } from '../lib/types';
import { latestStatus } from '../lib/review-status';
import { DashboardCharts } from './DashboardCharts';

export function IntegratedDashboard({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
 const [view, setView] = useState<'charts' | 'projects' | 'activity'>('charts');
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
 return <>
  <section className="stats integrated-stats" aria-label="후미디어 전체 통계">{[
   { title: '대학·기관', count: data.projects.length, unit: '개', icon: Building2, className: '' },
   { title: '전체 영상', count: data.videos.length, unit: '편', icon: Film, className: '' },
   { title: '검수 대기', count: summary.counts.pending, unit: '편', icon: ClipboardCheck, className: 'amber' },
   { title: '거절', count: summary.counts.changes, unit: '편', icon: MessageSquare, className: 'red' },
   { title: '승인 완료', count: summary.counts.approved, unit: '편', icon: CheckCircle2, className: 'green' }
  ].map(item => <div className={`stat ${item.className}`} key={item.title}><div><span>{item.title}</span><strong>{item.count}<small>{item.unit}</small></strong></div><item.icon size={22}/></div>)}</section>
  <nav className="integrated-switch" aria-label="통합 통계 화면"><button aria-pressed={view === 'charts'} onClick={() => setView('charts')}>전체 통계</button><button aria-pressed={view === 'projects'} onClick={() => setView('projects')}>대학별 현황</button><button aria-pressed={view === 'activity'} onClick={() => setView('activity')}>최근 기록</button></nav>
  <div className={`integrated-chart-area ${view === 'charts' ? 'is-visible' : ''}`}><DashboardCharts counts={summary.counts} reviews={data.reviews}/><article className="approval-summary"><header><h2>전체 승인율</h2><CheckCircle2 size={19}/></header><strong>{data.videos.length ? Math.round(summary.counts.approved / data.videos.length * 100) : 0}<small>%</small></strong><progress aria-label="전체 영상 승인율" value={summary.counts.approved} max={data.videos.length || 1}/><dl><div><dt>승인 완료</dt><dd>{summary.counts.approved}편</dd></div><div><dt>검수 대기</dt><dd>{summary.counts.pending}편</dd></div><div><dt>수정 필요</dt><dd>{summary.counts.changes}편</dd></div></dl></article></div>
  <section className={`content-panel integrated-projects ${view === 'projects' ? 'is-visible' : ''}`} aria-label="대학별 검수 현황">
   <header className="integrated-table-heading"><h2>대학별 검수 현황</h2><span>검수 기록 {data.reviews.length.toLocaleString()}건</span></header>
   <div className="integrated-table-body" role="region" aria-label="대학별 검수 현황 목록" tabIndex={0}><table><thead><tr><th>대학·기관</th><th>전체 영상</th><th>검수 대기</th><th>거절</th><th>승인 완료</th><th>승인율</th><th/></tr></thead><tbody>{summary.projects.map(project => <tr key={project.id}>
    <td><button className="institution-open" onClick={() => onOpen(project.id)}>{project.name}</button></td><td data-label="전체 영상">{project.total}편</td><td data-label="검수 대기">{project.pending}편</td><td data-label="거절">{project.changes}편</td><td data-label="승인 완료">{project.approved}편</td><td data-label="승인율">{project.total ? `${Math.round(project.approved / project.total * 100)}%` : '—'}</td><td><button aria-label={`${project.name} 현황 열기`} onClick={() => onOpen(project.id)}><ChevronRight size={17}/></button></td>
   </tr>)}</tbody></table>{!summary.projects.length && <div className="empty"><h3>등록된 대학·기관이 없습니다</h3></div>}</div>
   <footer className="panel-footer"><span>전체 {summary.projects.length}개 대학·기관</span></footer>
  </section>
  <section className={`recent-activity ${view === 'activity' ? 'is-visible' : ''}`} aria-label="최근 검수 기록"><header><h2>최근 검수 기록</h2><Activity size={18}/></header><div className="activity-items">{[...data.reviews].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,5).map(review => {
   const project = data.projects.find(item => item.id === review.project); const video = data.videos.find(item => item.id === review.video && item.project === review.project);
   return <button className="activity-item" key={review.id} onClick={() => onOpen(review.project)}><span className={`activity-icon ${review.status}`}>{review.status === 'approved' ? <CheckCircle2 size={18}/> : review.status === 'changes' ? <MessageSquare size={18}/> : <ClipboardCheck size={18}/>}</span><span><strong>{video?.title || '강의 영상'}</strong><small>{project?.name} · {review.author}</small></span><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('ko-KR',{month:'numeric',day:'numeric'})}</time></button>;
  })}{!data.reviews.length && <p className="activity-empty">아직 검수 기록이 없습니다.</p>}</div><footer>최근 {Math.min(data.reviews.length,5)}건 · 전체 {data.reviews.length}건</footer></section>
 </>;
}

