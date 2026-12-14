import { useState } from 'react';
import { Film, FolderOpen, ChevronRight } from 'lucide-react';
import type { Data } from '../lib/types';
export function ManagementHome({ data, onSelect, onReview }: { data: Data; onSelect: (id: string) => void; onReview: (id: string) => void }) {
 const [query, setQuery] = useState('');
 const projects = data.projects.filter(project => `${project.name} ${project.alias}`.toLowerCase().includes(query.toLowerCase()));
 return <section className="management-home" aria-label="프로젝트 관리 목록"><header><h2>관리할 프로젝트 선택</h2><input aria-label="프로젝트 검색" placeholder="대학·프로젝트명 검색" value={query} onChange={e => setQuery(e.target.value)}/></header><div className="management-project-grid">{projects.map(project => {
 const videos = data.videos.filter(video => video.project === project.id);
 return <article className="management-project-card" key={project.id}><div className="management-card-title"><FolderOpen size={24}/><h3>{project.name}</h3></div><div className="management-project-meta"><span><Film size={16}/>영상 {videos.length}편</span><span>등록 {new Date(project.createdAt).toLocaleDateString('ko-KR')}</span></div><div className="management-card-actions"><button onClick={() => onSelect(project.id)} aria-label={`${project.name} 관리 열기`}>프로젝트·영상 수정<ChevronRight size={15}/></button><button className="primary" onClick={() => onReview(project.id)} aria-label={`${project.name} 영상 검수 열기`}>영상 검수·기록<ChevronRight size={15}/></button></div></article>;
 })}{!projects.length && <div className="empty"><h3>{query ? '검색 결과가 없습니다' : '등록된 프로젝트가 없습니다'}</h3></div>}</div><footer>전체 {data.projects.length}개 프로젝트</footer></section>;
}

