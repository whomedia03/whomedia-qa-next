import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, Copy, FileVideo, Info, LoaderCircle, MessageSquare, Pause, Play, RotateCcw, RotateCw, Send, X, XCircle } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { latestStatus } from '../lib/review-status';
import type { Data, Review } from '../lib/types';

export type ReviewDraft = Pick<Review, 'author' | 'text' | 'time' | 'status' | 'timestampAttached' | 'kind'>;
type Props = {
  video: Data['videos'][number];
  reviews: Review[];
  mediaUrl: string;
  onClose: () => void;
  onSave: (draft: ReviewDraft) => Promise<void>;
  onCopyLink: () => Promise<void>;
  onBusyChange: (busy: boolean) => void;
};
const statusLabels = { pending: '검수 대기', approved: '승인', changes: '거절' };
const speeds = [.5, .75, 1, 1.25, 1.5, 1.75, 2];
export function timeLabel(seconds: number) {
  const value = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = String(value % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${String(minutes).padStart(2, '0')}:${secs}`;
}

export function ReviewPanel({ video, reviews, mediaUrl, onClose, onSave, onCopyLink, onBusyChange }: Props) {
  const player = useRef<HTMLVideoElement>(null);
  const authorInput = useRef<HTMLInputElement>(null);
  const noteInput = useRef<HTMLTextAreaElement>(null);
  const ordered = [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const currentStatus = latestStatus(reviews);
  const [status, setStatus] = useState<Review['status']>(currentStatus);
  const [tab, setTab] = useState<'comments' | 'history' | 'information'>('comments');
  const [view, setView] = useState<'player' | 'review'>('player');
  const [recordPage, setRecordPage] = useState(0);
  const [infoPage, setInfoPage] = useState(0);
  const records = ordered.flatMap(review => { const text = review.text || ''; const chars = Array.from(text); const parts = Array.from({ length: Math.max(1, Math.ceil(chars.length / 100)) }, (_, index) => chars.slice(index * 100, (index + 1) * 100).join('')); return parts.map((part, index) => ({ ...review, text: part, part: index + 1, parts: parts.length })); });
  const currentPage = Math.min(recordPage, Math.max(0, records.length - 1));
  const [author, setAuthor] = useState('');
  const [note, setNote] = useState('');
  const [attachTime, setAttachTime] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [decisionSelected, setDecisionSelected] = useState(false);
  const [error, setError] = useState('');
  const [mediaError, setMediaError] = useState('');
  useEffect(() => { if (!decisionSelected) setStatus(currentStatus); }, [currentStatus, decisionSelected]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  function seek(value: number) {
    if (!player.current || !Number.isFinite(player.current.duration)) return;
    player.current.currentTime = Math.max(0, Math.min(player.current.duration, value));
    setTime(player.current.currentTime);
  }
  async function togglePlay() {
    if (!player.current) return;
    try { if (player.current.paused) await player.current.play(); else player.current.pause(); }
    catch { setMediaError('영상을 재생하지 못했습니다. 잠시 후 다시 재생해 주세요.'); }
  }
  async function submit(decision = false) {
    if (saving) return;
    const name = author.trim(); const content = note.trim();
    if (!name) { setError('검수자 이름을 입력해 주세요.'); authorInput.current?.focus(); return; }
    if ((!decision && !content) || (decision && status === 'changes' && !content)) { setError(decision ? '거절 사유를 검수 의견에 입력해 주세요.' : '검수 의견을 입력해 주세요.'); noteInput.current?.focus(); return; }
    setSaving(true); onBusyChange(true); setError('');
    try {
      await onSave({ author: name, text: content, time: !decision && attachTime ? Math.floor(time) : 0, timestampAttached: !decision && attachTime, status: decision ? status : currentStatus, kind: decision ? 'decision' : 'comment' });
      setNote(''); setRecordPage(0); setDecisionSelected(false); setFeedback(decision ? `${statusLabels[status]} 결과가 저장되었습니다.` : '검수 의견이 등록되었습니다.');
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); onBusyChange(false); }
  }
  async function copyLink() {
    if (copying) return;
    setCopying(true); setError('');
    try { await onCopyLink(); setCopied(true); }
    catch { setError('링크를 복사하지 못했습니다. 브라우저의 클립보드 접근을 확인해 주세요.'); }
    finally { setCopying(false); }
  }
  const infoItems = [['강의명', video.title], ['주차 · 차시', `${video.week}주차 · ${video.lesson}차시`], ['파일명', video.fileName], ['파일 크기', `${(video.bytes / 1024 ** 2).toFixed(1)} MB`], ['영상 길이', duration ? timeLabel(duration) : '불러오는 중'], ['강의 설명', video.description || '등록된 설명이 없습니다.'], ['등록일', new Date(video.createdAt).toLocaleDateString('ko-KR')]].flatMap(([label, value]) => { const chars = Array.from(value); const count = Math.max(1, Math.ceil(chars.length / 100)); return Array.from({length:count}, (_, index) => ({label: count > 1 ? `${label} (${index + 1}/${count})` : label, value: chars.slice(index * 100, (index + 1) * 100).join('')})); });
  return <div className="overlay review-overlay">
    <section className={`review-modal studio-review view-${view}`} role="dialog" aria-modal="true" aria-labelledby="studio-review-title">
      <header className="studio-shellbar"><strong>영상 검수</strong><nav aria-label="모바일 검수 화면"><button aria-pressed={view === 'player'} onClick={() => setView('player')}>영상</button><button aria-pressed={view === 'review'} onClick={() => setView('review')}>검수 의견</button></nav><button type="button" className="studio-close" onClick={() => { if (!saving) onClose(); }} disabled={saving} aria-label="영상 닫기"><X size={20}/></button></header><div className="studio-grid">
        <div className="studio-player">
          <div className="studio-stage">
            <video ref={player} controls playsInline preload="metadata" src={mediaUrl}
              onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
              onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
              onDurationChange={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
              onRateChange={e => setSpeed(e.currentTarget.playbackRate)}
              onError={() => setMediaError('영상 재생에 실패했습니다. 링크 유효기간과 파일 형식을 확인해 주세요.')}/>
            <div className="studio-chips"><span className="studio-title-chip"><i/>{video.title}</span><StatusBadge status={currentStatus} className="studio-state-chip"/></div>
          </div>
          <div className="studio-transport">
            <input className="studio-scrubber" type="range" aria-label="영상 재생 위치" min={0} max={duration || .01} step={.1} value={Math.min(time, duration || 0)} onChange={e => seek(Number(e.target.value))} disabled={!duration}/>
            <div className="studio-playback-row">
              <div className="studio-seek-controls">
                <button type="button" onClick={() => seek(time - 10)} disabled={!duration} aria-label="10초 뒤로"><RotateCcw size={14}/>10초</button>
                <button type="button" onClick={() => void togglePlay()} aria-label={playing ? '영상 일시 정지' : '영상 재생'}>{playing ? <Pause size={14}/> : <Play size={14}/>} {playing ? '일시 정지' : '재생'}</button>
                <button type="button" onClick={() => seek(time + 10)} disabled={!duration} aria-label="10초 앞으로">10초<RotateCw size={14}/></button>
              </div>
              <output aria-label="재생 시간">{timeLabel(time)} <span>/ {timeLabel(duration)}</span></output>
            </div>
            <div className="studio-speed-row"><span>재생 속도</span><div>{speeds.map(value => <button key={value} type="button" aria-label={`${value}배속`} aria-pressed={speed === value} className={speed === value ? 'selected' : ''} onClick={() => { if (player.current) player.current.playbackRate = value; }}>{speed === value && <span aria-hidden="true">✓ </span>}{value}×</button>)}</div></div>
            {mediaError && <p className="studio-media-error" role="alert">{mediaError}</p>}
          </div>
        </div>
        <aside className={`studio-side subtab-${tab}`}>
          <div className="studio-side-top">
            <div className="studio-tabs" role="tablist" aria-label="검수 패널">
              <button id="studio-comments-tab" type="button" role="tab" aria-controls="studio-comments-panel" aria-selected={tab === 'comments'} onClick={() => setTab('comments')}><MessageSquare size={14}/>의견 작성</button>
              <button id="studio-history-tab" type="button" role="tab" aria-controls="studio-comments-panel" aria-selected={tab === 'history'} onClick={() => setTab('history')}>검수 기록 ({reviews.length})</button>
              <button id="studio-information-tab" type="button" role="tab" aria-controls="studio-information-panel" aria-selected={tab === 'information'} onClick={() => setTab('information')}><Info size={14}/>강의 정보</button>
            </div>

          </div>
          {tab !== 'information' ? <div id="studio-comments-panel" role="tabpanel" aria-labelledby={tab === 'history' ? 'studio-history-tab' : 'studio-comments-tab'}>
            <form onSubmit={e => { e.preventDefault(); void submit(false); }}>
              <label className="studio-label">검수자 <span className="required-marker">(필수)</span><input ref={authorInput} name="author" value={author} onChange={e => setAuthor(e.target.value)} placeholder="검수자 이름" required maxLength={60} disabled={saving}/></label>
              <div className="studio-result-label"><span>검수 결과</span><StatusBadge status={currentStatus}/></div>
              <div className="studio-status-actions" role="group" aria-label="검수 결과 선택">
                <button type="button" className={`approved ${status === 'approved' ? 'selected' : ''}`} aria-pressed={status === 'approved'} onClick={() => { setStatus('approved'); setDecisionSelected(true); setFeedback(''); } } disabled={saving}><CheckCircle2 size={16}/>승인</button>
                <button type="button" className={`changes ${status === 'changes' ? 'selected' : ''}`} aria-pressed={status === 'changes'} onClick={() => { setStatus('changes'); setDecisionSelected(true); setFeedback(''); } } disabled={saving}><XCircle size={16}/>거절</button>
                <button type="button" className={`pending ${status === 'pending' ? 'selected' : ''}`} aria-pressed={status === 'pending'} onClick={() => { setStatus('pending'); setDecisionSelected(true); setFeedback(''); } } disabled={saving}><Clock3 size={16}/>대기</button>
              </div>
              <div className={`decision-confirm ${status}`}><button type="button" className="primary action-confirm" disabled={saving || !decisionSelected} onClick={() => void submit(true)}>{saving ? "저장 중…" : `${statusLabels[status]} 확인`}</button></div>{feedback && <p className="studio-feedback" role="status">✓ {feedback}</p>}
              <label className="studio-label studio-note-label">검수 의견{status === 'changes' && decisionSelected && <small>거절 사유 필수</small>}<textarea ref={noteInput} name="note" value={note} onChange={e => setNote(e.target.value)} placeholder="예) 03:12 자막의 표현을 확인해 주세요." maxLength={4000} rows={4} disabled={saving}/></label>
              <div className="studio-submit-row"><label className="studio-attach"><input type="checkbox" checked={attachTime} onChange={e => setAttachTime(e.target.checked)} disabled={saving}/>현재 재생 시점 첨부<span>{timeLabel(time)}</span></label><button type="submit" className="primary action-save" disabled={saving || !author.trim() || !note.trim()}>{saving ? <LoaderCircle size={14} className="spin"/> : <Send size={14}/>}의견 등록</button></div>
              {error && <div className="error" role="alert">{error}</div>}
            </form>
            <section className="studio-records"><div className="studio-comments-heading">등록된 검수 의견<span>{reviews.length}</span></div>
            <div className="studio-comments">{records.length ? records.slice(currentPage, currentPage + 1).map(review => <article key={`${review.id}-${review.part}`}>
              <div className="studio-comment-meta"><strong>{review.author}</strong><StatusBadge status={review.status} comment={review.kind === "comment"}/></div>
              <p>{review.text}</p>{review.parts > 1 && <small>의견 내용 {review.part} / {review.parts}</small>}<div className="studio-comment-footer">{review.timestampAttached !== false ? <button type="button" className="timecode" onClick={() => { seek(review.time); setView('player'); }}>{timeLabel(review.time)}로 이동</button> : <span>영상 전체 의견</span>}<time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleString('ko-KR')}</time></div>
            </article>) : <div className="studio-comments-empty"><MessageSquare size={23}/><p>등록된 검수 의견이 없습니다.</p></div>}</div>
          <div className="record-pagination" aria-label="검수 의견 페이지"><button disabled={currentPage === 0} onClick={() => setRecordPage(p => p - 1)}>이전 의견</button><span>{records.length ? currentPage + 1 : 0} / {records.length}</span><button disabled={currentPage + 1 >= records.length} onClick={() => setRecordPage(p => p + 1)}>다음 의견</button></div></section></div> : <div id="studio-information-panel" role="tabpanel" aria-labelledby="studio-information-tab" className="studio-information">
            <FileVideo size={29}/><h3>강의 정보</h3><dl><dt>{infoItems[infoPage]?.label}</dt><dd>{infoItems[infoPage]?.value}</dd></dl><div className="record-pagination"><button disabled={infoPage === 0} onClick={() => setInfoPage(p => p - 1)}>이전 정보</button><span>{infoPage + 1} / {infoItems.length}</span><button disabled={infoPage + 1 >= infoItems.length} onClick={() => setInfoPage(p => p + 1)}>다음 정보</button></div>
          </div>}
        </aside>
      </div>
      <footer className="studio-footer"><div><h2 id="studio-review-title">{video.title}</h2><p>{video.week}주차 · {video.lesson}차시<span>파일 {(video.bytes / 1024 ** 2).toFixed(1)} MB</span><span>등록 {new Date(video.createdAt).toLocaleDateString('ko-KR')}</span></p></div><button type="button" onClick={() => void copyLink()} disabled={copying}>{copied ? <CheckCircle2 size={15}/> : <Copy size={15}/>} {copied ? '복사 완료' : '영상 링크 복사'}</button></footer>
    </section>
  </div>;
}

