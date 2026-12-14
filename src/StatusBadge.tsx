import { CheckCircle2, Clock3, MessageSquare, XCircle } from 'lucide-react';
import type { Review } from '../lib/types';
const states = { approved: { label: '승인', Icon: CheckCircle2 }, changes: { label: '거절', Icon: XCircle }, pending: { label: '검수 대기', Icon: Clock3 } };
export function StatusBadge({ status, comment = false, className = 'status' }: { status: Review['status']; comment?: boolean; className?: string }) {
 const { label, Icon } = states[status];
 return <span className={`${className} ${comment ? 'comment' : status}`}><span aria-hidden="true" className="status-symbol">{comment ? <MessageSquare size={15}/> : <Icon size={15}/>}</span>{comment ? '의견' : label}</span>;
}
