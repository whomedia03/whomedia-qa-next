import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { upload } from '@vercel/blob/client';
import QRCode from 'qrcode';
import { ArrowUpRight, Check, CheckCircle2, ChevronRight, CircleHelp, ClipboardCheck, Download, Film, FolderOpen, Link, LoaderCircle, LogOut, MessageSquare, Plus, Search, RefreshCw, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import type { Data, Review } from '../lib/types';
import { latestStatus } from '../lib/review-status';
import { Management } from './Management';
import { ManagementHome } from './ManagementHome';
import { DashboardCharts } from './DashboardCharts';
import { IntegratedDashboard } from './IntegratedDashboard';
import { StatusBadge } from './StatusBadge';
import { ReviewPanel } from './ReviewPanel';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './style.css';
import './review-studio.css';
import './responsive.css';
import './product-theme.css';
import './dashboard-theme.css';
import './viewport-theme.css';
import './review-viewport.css';
import './integrated-dashboard.css';
import './management-home.css';
import './reference-dashboard.css';

const params = new URLSearchParams(location.search);
const adminRoute = location.pathname === '/admin';
const scope = { p: params.get('p') || '', v: params.get('v') || '', token: params.get('token') || '' };
const labels = { pending: '검수 대기', approved: '승인', changes: '거절' };
function endpoint(action: string, extra: Record<string, string> = {}) { return `/api?${new URLSearchParams({ action, ...scope, ...extra })}`; }
function qrDownloadUrl(link: string) { return link ? `/api?${new URLSearchParams({ action: 'qr', ...Object.fromEntries(new URL(link).searchParams) })}` : '#'; }
async function api<T>(action: string, body?: unknown): Promise<T> {
 const r = await fetch(endpoint(action), { credentials: 'same-origin', ...(body !== undefined ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
 const data = await r.json().catch(() => ({ error: '서버에 연결하지 못했습니다. Vercel 배포 후 다시 열어 주세요.' }));
 if (!r.ok) throw new Error(data.error || '요청을 처리하지 못했습니다.'); return data;
}
function save(name: string, blob: Blob | string) {
 let file = blob;
 if (typeof file === 'string' && file.startsWith('data:')) {
  const comma = file.indexOf(','); const bytes = Uint8Array.from(atob(file.slice(comma + 1)), character => character.charCodeAt(0));
  file = new Blob([bytes], { type: file.slice(5, file.indexOf(';')) });
 }
 const objectUrl = typeof file !== 'string'; const url = objectUrl ? URL.createObjectURL(file as Blob) : file as string;
 const a = document.createElement('a'); a.href = url; a.download = name; a.hidden = true; document.body.append(a); a.click(); a.remove();
 if (objectUrl) setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const stamp = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
function App() {
 const [openAdmin, setOpenAdmin] = useState(false);
 const [admin, setAdmin] = useState(false); const [ready, setReady] = useState(false); const [data, setData] = useState<Data>({ projects: [], videos: [], reviews: [], baseUrl: '' });
 const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false);
 const [project, setProject] = useState(scope.p || '__all__'); const [query, setQuery] = useState(''); const [filter, setFilter] = useState('all'); const [active, setActive] = useState(scope.v);
 const [modal, setModal] = useState<'project' | 'upload' | 'share' | null>(null); const [share, setShare] = useState(''); const [qr, setQr] = useState(''); const [qrName, setQrName] = useState('');
 const [managementArea, setManagementArea] = useState(false);
 const [managementProject, setManagementProject] = useState('');
 const [tab, setTab] = useState<'videos' | 'reviews' | 'manage'>('videos');
 const [progress, setProgress] = useState(0);
 const [screen, setScreen] = useState<'overview' | 'videos' | 'reviews'>('overview');
 const [page, setPage] = useState(0); const [pageSize, setPageSize] = useState(1);
 const panelRef = useRef<HTMLElement>(null);
 useEffect(() => { setPage(0); }, [project, query, filter, tab, pageSize]);
 useEffect(() => {
  const panel = panelRef.current; if (!panel) return;
  const measure = () => { const height = panel.getBoundingClientRect().height; if (!height) return;
   const used = [...panel.children].filter(e => e.classList.contains('panel-tabs') || e.classList.contains('toolbar') || e.classList.contains('panel-footer')).reduce((sum, e) => sum + e.getBoundingClientRect().height, 0);
   const mobile = window.innerWidth <= 800;
   setPageSize(Math.max(1, Math.floor((height - used - (tab === 'videos' && !mobile ? 38 : 0)) / (tab === 'reviews' ? 120 : mobile ? 158 : 70))));
  };
  const observer = new ResizeObserver(measure); observer.observe(panel); measure(); return () => observer.disconnect();
 }, [ready, admin, tab, screen, project]);

 async function load() {
  const d = await api<Data>('data'); setData(d); setProject(p => p === '__all__' && !scope.token ? p : d.projects.some(item => item.id === p) ? p : d.projects[0]?.id || '');
 }
 useEffect(() => { (async () => {
  try { const s = await api<{ admin: boolean; prelaunchOpen?: boolean }>('session'); setAdmin(s.admin); setOpenAdmin(!!s.prelaunchOpen); if (s.admin || scope.token) await load(); }
  catch (e) { setError((e as Error).message); } finally { setReady(true); }
 })(); }, []);
 useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(t); }, [notice]);
 useEffect(() => {
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) { setModal(null); setActive(''); } };
  document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
 }, [busy]);
 async function run(task: () => Promise<void>) { if (busy) return; setBusy(true); setError(''); try { await task(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
 const integrated = admin && project === '__all__';
 const selected = data.projects.find(p => p.id === project); const allVideos = data.videos.filter(v => integrated || v.project === project);
 const latest = (id: string) => latestStatus(data.reviews.filter(r => r.video === id));
 const videos = allVideos.filter(v => `${v.title} ${v.fileName}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || latest(v.id) === filter)).sort((a, b) => a.week - b.week || a.lesson - b.lesson);
 const reviewing = data.videos.find(v => v.id === active); const reviews = useMemo(() => data.reviews.filter(r => integrated || r.project === project).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.reviews, project, integrated]);
 const visibleReviews = reviews.filter(r => (filter === 'all' || r.status === filter) && `${data.videos.find(v => v.id === r.video)?.title || ''} ${r.author} ${r.text}`.toLowerCase().includes(query.toLowerCase()));
 const counts = { approved: allVideos.filter(v => latest(v.id) === 'approved').length, pending: allVideos.filter(v => latest(v.id) === 'pending').length, changes: allVideos.filter(v => latest(v.id) === 'changes').length };
 useEffect(() => {
  if (!modal && !reviewing) return;
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) return;
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const previousOverflow = document.body.style.overflow;
  const controls = () => [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex="0"]')].filter(el => el.getClientRects().length > 0);
  controls()[0]?.focus();
  document.body.style.overflow = 'hidden';
  const trap = (event: KeyboardEvent) => {
   if (event.key !== 'Tab') return;
   const elements = controls(); const first = elements[0]; const last = elements.at(-1);
   if (!first || !last) return;
   if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
   else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', trap);
  return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', trap); if (previous?.isConnected) previous.focus(); };
 }, [modal, reviewing?.id]);
 async function sharing(video?: string) { await run(async () => {
  const shareProject = video ? data.videos.find(v => v.id === video)?.project : project;
  const result = await api<{ url: string }>('share', { project: shareProject, ...(video ? { video } : {}) });
  setShare(result.url); setQr(await QRCode.toDataURL(result.url, { width: 1600, margin: 4, errorCorrectionLevel: 'M' }));
  const v = data.videos.find(v => v.id === video); setQrName(`${selected?.alias || project}_${v ? `${v.week}주차_${v.title}` : '전체'}_QR`.replace(/[<>:"/\\|?*]/g, '_')); setModal('share');
 }); }
 function csv() {
  const cell = (s: unknown) => `"${String(s ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`;
  const rows = [['기관', '강의', '주차', '차시', '상태', '검수자', '타임코드', '의견', '작성일'], ...reviews.map(r => { const v = data.videos.find(v => v.id === r.video); return [data.projects.find(p => p.id === r.project)?.name, v?.title || '(삭제된 영상)', v?.week, v?.lesson, r.kind === 'comment' ? '의견' : labels[r.status], r.author, r.timestampAttached === false ? '영상 전체' : stamp(r.time), r.text, r.createdAt]; })];
  save(`${integrated ? 'WHOMEDIA_통합' : selected?.alias || 'review'}_검수결과.csv`, new Blob(['\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
 }
 const header = <a className="brand" aria-label="WHOMEDIA (주)후미디어 영상 검수 시스템" href={admin ? '/admin' : scope.token ? `${location.pathname}${location.search}` : '/'}><span className="brand-stack"><span className="brand-wordmark"><span className="brand-who">WHO</span><span className="brand-media">MEDIA</span><span className="brand-period" aria-hidden="true">·</span></span><strong className="brand-title">(주)후미디어 영상 검수 시스템</strong><small className="brand-subtitle">동영상 품질 검수 플랫폼</small></span></a>;
 if (!ready) return <div className="loading"><LoaderCircle className="spin"/>워크스페이스를 여는 중입니다.</div>;
 if (!admin && (adminRoute || !scope.token)) return <div className="welcome"><div className="welcome-nav">{header}<span>영상 품질 검수 플랫폼</span></div><div className="welcome-grid"><section className="login-card"><span className="icon-box"><ClipboardCheck/></span><h2>{adminRoute ? '관리자 로그인' : '영상 검수 워크스페이스'}</h2><p>{adminRoute ? '프로젝트를 관리하고 강의 영상을 등록하세요.' : '전달받은 전용 링크나 QR로 강의 영상을 열어 주세요.'}</p>{adminRoute ? <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(async () => { await api('login', { password: f.get('password') }); setAdmin(true); await load(); }); }}><label>관리자 비밀번호<input name="password" type="password" autoComplete="current-password" required placeholder="비밀번호 입력"/></label><button className="primary full" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : '워크스페이스 열기'}<ArrowUpRight size={18}/></button></form> : <a className="primary full" href="/admin">관리자 로그인<ArrowUpRight size={18}/></a>}<div className="subtle-note"><CircleHelp size={16}/>{adminRoute ? '관리자 비밀번호로 안전하게 로그인하세요.' : '검수 링크는 프로젝트 담당자에게 문의해 주세요.'}</div>{error && <div role="alert" className="error">{error}</div>}</section></div><footer>© {new Date().getFullYear()} WHOMEDIA · 더 나은 교육 콘텐츠를 만듭니다.</footer></div>;
 return <div className={`app screen-${screen} ${admin ? "admin-app" : "evaluator-app"}`}><aside className="sidebar" aria-label="주요 메뉴">{admin ? <><button className={`nav-item ${!managementArea ? 'current' : ''}`} aria-label="통합 현황" aria-current={!managementArea ? 'page' : undefined} disabled={busy} onClick={() => { setManagementArea(false); setProject('__all__'); setTab('videos'); setScreen('overview'); }}><Film size={22}/><span className="rail-label">통합 현황</span></button><button aria-label="프로젝트·영상 관리" aria-current={managementArea ? 'page' : undefined} className={`nav-item ${managementArea ? 'current' : ''}`} disabled={busy} onClick={() => { setManagementArea(true); setManagementProject(''); setTab('manage'); }}><ClipboardCheck size={21}/><span className="rail-label"><span className="desktop-menu-name">프로젝트·영상 관리</span><span className="mobile-menu-name">프로젝트 관리</span></span></button></> : <button className="nav-item current" aria-label="영상 검수" onClick={() => { setTab('videos'); setScreen('videos'); }}><FolderOpen size={21}/><span className="rail-label">영상 검수</span></button>}</aside><div className="main-shell"><header className="topbar">{header}<label className="project-switcher"><span className="sr-only">프로젝트 선택</span><select aria-label="프로젝트 선택" value={tab === 'manage' && !managementProject ? '' : project} disabled={busy || (!admin && !data.projects.length)} onChange={e => { setProject(e.target.value); setActive(''); setQuery(''); setFilter('all'); if (tab === 'manage') setManagementProject(e.target.value); else { setTab('videos'); setScreen('overview'); } }}>{admin && tab === 'manage' && <option value="" disabled>관리할 프로젝트 선택</option>}{admin && tab !== 'manage' && <option value="__all__">후미디어 통합 현황</option>}{data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><div><button className="refresh-data" disabled={busy} aria-label="최신 데이터 새로고침" onClick={() => void run(async () => { await load(); setNotice("최신 검수 현황을 불러왔습니다."); })}><RefreshCw size={16}/><span>새로고침</span></button><span className="online"><i/>연결됨</span>{admin && !openAdmin && <button title="로그아웃" onClick={() => void run(async () => { await api('logout', {}); location.assign('/admin'); })}><LogOut size={18}/></button>}</div></header><main className={tab === 'manage' ? 'management-main' : integrated && screen === 'overview' ? 'integrated-main' : undefined}><nav className={`mobile-views ${integrated || tab === 'manage' ? 'hidden-context' : ''}`} aria-label="대학 화면 선택">{[['overview','현황'],['videos','영상'],['reviews','기록']].map(([key,label]) => <button key={key} aria-pressed={screen === key && tab !== 'manage'} onClick={() => { setScreen(key as 'overview' | 'videos' | 'reviews'); setTab(key === 'reviews' ? 'reviews' : 'videos'); }}>{label}</button>)}</nav><div className="page-heading"><div><h1>{tab === 'manage' ? managementProject ? selected?.name : '프로젝트·영상 관리' : integrated ? '후미디어 통합 현황' : selected?.name || '프로젝트를 시작하세요'}</h1></div>{admin && tab === 'manage' && !managementProject ? <div className="actions"><button className="primary" aria-label="프로젝트 등록" onClick={() => setModal('project')}><Plus size={17}/>프로젝트 등록</button></div> : admin && !integrated && <div className="actions"><button className="primary action-edit" disabled={!selected || busy} onClick={() => setModal('upload')}><Plus size={17}/>영상 등록</button></div>}</div>{error && <div className="error" role="alert">{error}<button onClick={() => setError('')} aria-label="알림 닫기"><X size={16}/></button></div>}{!admin && selected?.description && <section className="reviewer-intro" aria-label="프로젝트 안내"><p>{selected.description}</p></section>}{integrated && screen === 'overview' && tab !== 'manage' ? <IntegratedDashboard data={data} onOpen={id => { setProject(id); setQuery(''); setFilter('all'); setTab('videos'); setScreen('overview'); }}/> : admin && tab === "manage" ? (managementProject ? <div className="management-detail"><div className="management-detail-nav"><button onClick={() => setManagementProject('')}>← 프로젝트 목록</button><button onClick={() => { setTab('videos'); setScreen('videos'); }}>영상 검수·기록 열기<ChevronRight size={15}/></button></div><Management key={project} project={selected} videos={allVideos} request={api} reload={load} onNotice={setNotice} onBusyChange={setBusy}/></div> : <ManagementHome data={data} onSelect={id => { setProject(id); setManagementProject(id); }} onReview={id => { setProject(id); setManagementProject(id); setTab('videos'); setScreen('videos'); }}/>) : <><section className="stats">{[{ title: '전체 영상', count: allVideos.length, icon: Film, className: '' }, { title: '검수 대기', count: counts.pending, icon: ClipboardCheck, className: 'amber' }, { title: '거절', count: counts.changes, icon: MessageSquare, className: 'red' }, { title: '승인 완료', count: counts.approved, icon: CheckCircle2, className: 'green' }].map(s => <div className={`stat ${s.className}`} key={s.title}><div><span>{s.title}</span><strong>{s.count}<small>편</small></strong></div><s.icon size={22}/></div>)}</section><DashboardCharts counts={counts} reviews={reviews}/><section className="content-panel" ref={panelRef}><div className="panel-tabs"><div><button aria-pressed={tab === "videos"} className={tab === 'videos' ? 'active' : ''} onClick={() => { setTab('videos'); setScreen('videos'); }}>강의 영상<span>{allVideos.length}</span></button><button aria-pressed={tab === "reviews"} className={tab === 'reviews' ? 'active' : ''} onClick={() => { setTab('reviews'); setScreen('reviews'); }}>검수 기록<span>{reviews.length}</span></button></div><button className="action-download" onClick={csv} disabled={!reviews.length}><Download size={15}/>결과 내보내기</button></div><div className="toolbar"><div className="filters">{[['all', '전체'], ['pending', '검수 대기'], ['changes', '거절'], ['approved', '승인']].map(([key, label]) => <button key={key} className={filter === key ? 'active' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>{filter === key && <Check size={14} aria-hidden="true"/>}{label}</button>)}</div><div className="search"><Search size={16}/><input placeholder="강의명 검색" aria-label="강의명 검색" value={query} onChange={e => setQuery(e.target.value)}/></div></div>{tab === 'videos' ? <>{videos.length ? <div className="table-scroll"><table><thead><tr><th>강의 영상</th><th>주차 / 차시</th><th>파일 크기</th><th>검수 상태</th><th>등록일</th><th/></tr></thead><tbody>{videos.slice(page * pageSize, (page + 1) * pageSize).map(v => <tr key={v.id}><td><button className="video-title" onClick={() => { setActive(v.id); }}><span className="video-thumb"><Film size={20}/></span><span><strong>{v.title}</strong><small>{integrated ? `${data.projects.find(p => p.id === v.project)?.name} · ` : ''}{v.fileName}</small></span></button></td><td data-label="주차 / 차시">{v.week}주차 · {v.lesson}차시</td><td data-label="파일 크기">{(v.bytes / 1024 ** 2).toFixed(1)} MB</td><td data-label="검수 상태"><StatusBadge status={latest(v.id)}/></td><td data-label="등록일">{new Date(v.createdAt).toLocaleDateString('ko-KR')}</td><td>{admin ? <div className="row-actions"><button className="action-share" aria-label={`${v.title} 영상 링크·QR 발급`} title="영상 QR 발급" onClick={() => void sharing(v.id)}><Link size={16}/><span className="row-action-text">링크·QR</span></button><button className="action-danger" aria-label={`${v.title} 영상 영구 삭제`} title="영상 삭제" onClick={() => { if (confirm(`'${v.title}' 영상을 삭제할까요? 원본 파일도 삭제됩니다.`)) void run(async () => { await api('delete', { project: v.project, video: v.id }); await load(); setNotice('영상이 삭제되었습니다.'); }); }}><Trash2 size={16}/><span className="row-action-text">삭제</span></button></div> : <button aria-label={`${v.title} 검수 열기`} onClick={() => setActive(v.id)}><ChevronRight size={18}/></button>}</td></tr>)}</tbody></table></div> : <div className="empty"><span className="empty-icon"><Film size={30}/></span><h3>{query || filter !== 'all' ? '검색 결과가 없습니다' : '아직 등록된 강의 영상이 없습니다'}</h3><p>{query || filter !== 'all' ? '검색어나 검수 상태를 변경해 보세요.' : admin ? '프로젝트를 만들고 첫 강의 영상을 등록해 보세요.' : '담당자가 강의 영상을 등록하면 이곳에서 확인할 수 있습니다.'}</p>{admin && !query && filter === 'all' && <button className="primary" onClick={() => setModal(selected ? 'upload' : 'project')}><Plus size={16}/>{selected ? '첫 영상 등록' : '프로젝트 만들기'}</button>}</div>}</> : <div className="review-list">{visibleReviews.length ? visibleReviews.slice(page * pageSize, (page + 1) * pageSize).map(r => <article key={r.id}><StatusBadge status={r.status} comment={r.kind === "comment"}/><strong>{data.videos.find(v => v.id === r.video)?.title || '삭제된 영상'}</strong><p>{r.text}</p><small>{r.author} · {r.timestampAttached === false ? '영상 전체' : stamp(r.time)} · {new Date(r.createdAt).toLocaleString('ko-KR')}</small></article>) : <div className="empty"><MessageSquare size={30}/><h3>아직 검수 기록이 없습니다</h3><p>영상에서 의견을 남기면 이곳에 모입니다.</p></div>}</div>}<div className="panel-footer"><span>{tab === 'videos' ? `총 ${videos.length}편의 강의 영상` : `총 ${visibleReviews.length}개의 검수 기록`}</span><div className="pagination" aria-label="목록 페이지"><button aria-label="이전 페이지" disabled={page === 0} onClick={() => setPage(p => p - 1)}>이전</button><span>{Math.min(page + 1, Math.max(1, Math.ceil((tab === 'videos' ? videos.length : visibleReviews.length) / pageSize)))} / {Math.max(1, Math.ceil((tab === 'videos' ? videos.length : visibleReviews.length) / pageSize))}</span><button aria-label="다음 페이지" disabled={(page + 1) * pageSize >= (tab === 'videos' ? videos.length : visibleReviews.length)} onClick={() => setPage(p => p + 1)}>다음</button></div></div></section></>}</main><footer>© {new Date().getFullYear()} WHOMEDIA</footer></div>
 {modal && <div className="overlay" onClick={e => { if (e.target === e.currentTarget && !busy) setModal(null); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="close" disabled={busy} aria-label="닫기" onClick={() => setModal(null)}><X size={20}/></button><div className="eyebrow">WHOMEDIA WORKSPACE</div><h2 id="modal-title">{modal === 'project' ? '새 프로젝트' : modal === 'upload' ? '강의 영상 등록' : '검수 링크·QR 발급'}</h2>{modal === 'project' ? <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void run(async () => { const p = await api<{ id: string }>('project', { name: f.get('name'), alias: f.get('alias') }); await load(); setProject(p.id); if (tab === 'manage') setManagementProject(p.id); setModal(null); setNotice('프로젝트가 생성되었습니다.'); }); }}><label>기관 / 프로젝트명<input name="name" required maxLength={200} placeholder="예: 포항공대 원격강좌"/></label><label>영문 슬러그<input name="alias" required pattern="[a-z0-9-]{2,40}" placeholder="예: postech"/></label><p className="muted">영문 소문자, 숫자, 하이픈 2~40자로 입력하세요.</p><button className="primary full" disabled={busy}>프로젝트 만들기</button></form> : modal === 'upload' ? <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const file = f.get('file') as File; void run(async () => {
  if (!file?.size) throw new Error('영상 파일을 선택해 주세요.'); const ext = file.name.split('.').pop()?.toLowerCase(); const mime: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska' };
  if (!ext || !mime[ext]) throw new Error('MP4, WebM, MOV, MKV 파일을 선택해 주세요.'); if (file.size > 2 * 1024 ** 3) throw new Error('파일당 최대 크기는 2GB입니다.');
  const id = crypto.randomUUID(); const pathname = `media/${project}/${id}.${ext}`; setProgress(0);
  await upload(pathname, file, { access: 'private', handleUploadUrl: endpoint('upload'), multipart: true, contentType: mime[ext], onUploadProgress: p => setProgress(Math.round(p.percentage)) });
  await api('video', { id, project, pathname, title: f.get('title'), week: Number(f.get('week')), lesson: Number(f.get('lesson')), fileName: file.name });
  await load(); setModal(null); setProgress(0); setNotice('강의 영상이 등록되었습니다.');
 }); }}><p className="muted">{selected?.name}에 실제 강의 영상을 등록합니다.</p><label>강의 제목<input name="title" required maxLength={200} placeholder="강의명을 입력하세요" disabled={busy}/></label><div className="form-row"><label>주차<input type="number" name="week" defaultValue={1} min={1} max={1000} required disabled={busy}/></label><label>차시<input type="number" name="lesson" defaultValue={1} min={1} max={1000} required disabled={busy}/></label></div><label className="upload-zone"><Upload size={28}/><strong>강의 영상 파일 선택</strong><small>MP4 · WebM · MOV · MKV / 최대 2GB</small><input name="file" type="file" accept=".mp4,.webm,.mov,.mkv" required disabled={busy}/></label><p className="muted">원활한 모바일 재생을 위해 H.264 MP4를 권장합니다.</p>{busy && <div className="upload-progress"><progress value={progress} max={100}/><span>{progress === 100 ? '영상 정보를 저장하고 있습니다…' : `${progress}% 업로드 중…`}</span></div>}<button className="primary full" disabled={busy}>{busy ? '업로드 중… 창을 닫지 마세요' : '영상 업로드'}</button></form> : <><p className="muted">전용 링크를 받은 분은 로그인 없이 검수할 수 있습니다. 유효기간은 발급일부터 90일입니다.</p><img className="qr" src={qr} alt="검수 링크 QR코드"/><input readOnly value={share} aria-label="검수 링크"/><div className="actions share-actions"><button onClick={() => void navigator.clipboard.writeText(share).then(() => setNotice('링크가 복사되었습니다.')).catch(() => setError('복사하지 못했습니다. 링크를 직접 선택해 복사해 주세요.'))}><Link size={16}/>링크 복사</button><a className="button action-download" href={qrDownloadUrl(share)} download={`${qrName}.png`}><Download size={16}/>QR PNG</a><a className="button" href={share} target="_blank" rel="noreferrer">새 탭 테스트<ArrowUpRight size={16}/></a></div></>}{error && <div className="error" role="alert">{error}</div>}</section></div>}
 {reviewing && <ReviewPanel key={reviewing.id} video={reviewing} reviews={data.reviews.filter(r => r.video === reviewing.id)} mediaUrl={endpoint('media', { p: reviewing.project, v: reviewing.id })} onClose={() => setActive('')} onBusyChange={setBusy} onSave={async draft => { await api('review', { project: reviewing.project, video: reviewing.id, ...draft }); await load(); setNotice(draft.kind === 'decision' ? '검수 결과가 확정되었습니다.' : '검수 의견이 저장되었습니다.'); }} onCopyLink={async () => {
  let link: string;
  if (scope.token) { const url = new URL(data.baseUrl || location.origin); url.searchParams.set('p', reviewing.project); url.searchParams.set('v', reviewing.id); url.searchParams.set('token', scope.token); link = url.href; }
  else { link = (await api<{ url: string }>('share', { project: reviewing.project, video: reviewing.id })).url; }
  await navigator.clipboard.writeText(link);
 }}/>}
 {notice && <div className="toast" role="status"><CheckCircle2 size={18}/>{notice}</div>}
 </div>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);

