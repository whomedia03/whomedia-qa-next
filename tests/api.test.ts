import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { sign } from '../lib/security.ts';
process.env.SESSION_SECRET = 'test-only-secret-with-at-least-32-characters';
process.env.ADMIN_PASSWORD = 'test-only-password-with-at-least-32-characters';
process.env.BLOB_READ_WRITE_TOKEN = 'test-token';
const memory = new Map<string, unknown>();
await mock.module('@vercel/blob', { namedExports: {
 get: async (path: string) => memory.has(path) ? { statusCode: 200, stream: new Blob([JSON.stringify(memory.get(path))]).stream(), headers: new Headers(), blob: { contentType: 'application/json' } } : null,
 put: async (path: string, value: string, options: { allowOverwrite?: boolean }) => { if (memory.has(path) && !options.allowOverwrite) throw new Error('Duplicate record'); memory.set(path, JSON.parse(value)); },
 list: async ({ prefix }: { prefix: string }) => ({ blobs: [...memory.keys()].filter(k => k.startsWith(prefix)).map(pathname => ({ pathname })), hasMore: false }),
 del: async (path: string) => { memory.delete(path); }, head: async () => ({ size: 100 })
} });
await mock.module('@vercel/blob/client', { namedExports: { handleUpload: async ({ body, onBeforeGenerateToken }: { body: { pathname?: string }; onBeforeGenerateToken: (path: string) => Promise<unknown> }) => onBeforeGenerateToken(body.pathname || 'media/postech/vid-a.mp4') } });
const { handler } = await import('../api/index.ts');
async function request(action: string, options: { body?: unknown; token?: string; project?: string; video?: string; admin?: boolean; origin?: string } = {}) {
 const q = new URLSearchParams({ action, p: options.project || '', v: options.video || '', token: options.token || '' });
 const headers = new Headers({ origin: options.origin || 'https://qa.example', 'Content-Type': 'application/json' });
 if (options.admin) headers.set('cookie', `qa_session=${sign({ role: 'admin', exp: Date.now() + 10000 })}`);
 return handler(new Request(`https://qa.example/api?${q}`, { headers, method: options.body === undefined ? 'GET' : 'POST', ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}) }));
}
test('API: 비로그인 조회와 잘못된 비밀번호를 거부한다', async () => {
 assert.equal((await request('data')).status, 401);
 assert.equal((await request('login', { body: { password: 'wrong' } })).status, 401);
 const result = await request('login', { body: { password: process.env.ADMIN_PASSWORD } });
 assert.equal(result.status, 200); assert.match(result.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict/); assert.match(result.headers.get('set-cookie')!, /Secure/);
});
test('API: 다른 출처의 변경 요청을 거부한다', async () => {
 assert.equal((await request('project', { admin: true, origin: 'https://attacker.example', body: { name: '기관', alias: 'test' } })).status, 403);
});
test('API: 프로젝트·영상·의견·QR 발급 흐름 및 기관 격리', async () => {
 const created = await request('project', { admin: true, body: { name: '포항공대', alias: 'postech' } }); assert.equal(created.status, 201);
 const project = (await created.json()).id;
 await request('project', { admin: true, body: { name: '다른 기관', alias: 'khcu' } });
 for (const id of ['vid-a', 'vid-b']) {
  const r = await request('video', { admin: true, body: { project, id, pathname: `media/${project}/${id}.mp4`, title: '실제 강의', week: 1, lesson: 1, fileName: 'lecture.mp4' } }); assert.equal(r.status, 201);
 }
 const shared = await request('share', { admin: true, body: { project, video: 'vid-a' } }); const link = new URL((await shared.json()).url); const token = link.searchParams.get('token')!;
 const dataResponse = await request('data', { project, video: 'vid-a', token }); assert.equal(dataResponse.status, 200);
 const data = await dataResponse.json(); assert.equal(data.projects.length, 1); assert.equal(data.videos.length, 1); assert.equal(data.videos[0].pathname, undefined);
 const qr = await request('qr', { project, video: 'vid-a', token });
 assert.equal(qr.status, 200); assert.equal(qr.headers.get('content-type'), 'image/png');
 assert.match(qr.headers.get('content-disposition')!, /^attachment;/);
 assert.deepEqual([...new Uint8Array(await qr.arrayBuffer()).slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
 const sessionWithLink = await request('session', { admin: true, project, video: 'vid-a', token });
 assert.equal((await sessionWithLink.json()).admin, false);
 const dataWithAdminCookie = await (await request('data', { admin: true, project, video: 'vid-a', token })).json();
 assert.equal(dataWithAdminCookie.projects.length, 1); assert.equal(dataWithAdminCookie.projects[0].id, project);
 assert.equal(dataWithAdminCookie.videos.length, 1); assert.equal(dataWithAdminCookie.videos[0].id, 'vid-a');
 assert.equal((await request('data', { admin: true, project, video: 'vid-b', token })).status, 401);
 assert.equal((await request('data', { admin: true, project: 'khcu', video: 'vid-a', token })).status, 401);
 assert.equal((await request('data', { admin: true, project, video: 'vid-a', token: token + 'tampered' })).status, 401);
 assert.equal((await request('project', { admin: true, project, video: 'vid-a', token, body: { name: 'forbidden', alias: 'forbidden' } })).status, 403);
 assert.equal((await request('data', { project, video: 'vid-b', token })).status, 401);
 assert.equal((await request('data', { project, token })).status, 401);
 assert.equal((await request('data', { project: 'khcu', video: 'vid-a', token })).status, 401);
 const body = { project, video: 'vid-a', author: '심사위원', text: '음량을 확인해 주세요.', status: 'changes', time: 12 };
 const replies = await Promise.all([request('review', { project, video: 'vid-a', token, body }), request('review', { project, video: 'vid-a', token, body: { ...body, text: '자막 확인', time: 0, timestampAttached: false } })]);
 assert.deepEqual(replies.map(r => r.status), [201, 201]);
 const refreshed = await (await request('data', { project, video: 'vid-a', token })).json(); assert.equal(refreshed.reviews.length, 2);
 assert.equal(refreshed.reviews.find((review: { text: string }) => review.text === '자막 확인').timestampAttached, false);
 assert.equal(refreshed.reviews.find((review: { text: string }) => review.text === '음량을 확인해 주세요.').timestampAttached, true);
 assert.equal((await request('review', { project, video: 'vid-a', token, body: { ...body, video: 'vid-b' } })).status, 403);
 assert.equal((await request('project', { project, video: 'vid-a', token, body: { name: 'forbidden', alias: 'forbidden' } })).status, 403);
 const editProject = { project, name: '수정 기관', description: '외부 검수 안내' };
 assert.equal((await request('update-project', { admin: true, body: editProject })).status, 200);
 assert.equal((await request('update-project', { admin: true, project, video: 'vid-a', token, body: editProject })).status, 403);
 const editVideo = { project, video: 'vid-a', title: '수정 강의', week: 2, lesson: 3, description: '강의 설명' };
 assert.equal((await request('update-video', { admin: true, body: editVideo })).status, 200);
 assert.equal((await request('update-video', { project, video: 'vid-a', token, body: editVideo })).status, 403);
 assert.equal((await request('update-video', { admin: true, body: { ...editVideo, week: 0 } })).status, 400);
 const edited = await (await request('data', { project, video: 'vid-a', token })).json();
 assert.equal(edited.projects[0].name, '수정 기관'); assert.equal(edited.videos[0].title, '수정 강의'); assert.equal(edited.videos[0].pathname, undefined);
 const decision = { ...body, kind: 'decision', status: 'approved', text: '', time: 0, timestampAttached: false };
 const approved = await request('review', { project, video: 'vid-a', token, body: decision }); assert.equal(approved.status, 201); assert.equal((await approved.json()).text, '승인 확정');
 assert.equal((await request('review', { project, video: 'vid-a', token, body: { ...decision, status: 'changes' } })).status, 400);
 assert.equal((await request('review', { project, video: 'vid-a', token, body: { ...decision, author: '' } })).status, 400);
 assert.equal((await request('review', { project, video: 'vid-a', token, body: { ...decision, kind: 'comment' } })).status, 400);
 for (const kind of ['', null, false, 0, 'unknown']) {
  assert.equal((await request('review', { project, video: 'vid-a', token, body: { ...body, kind } })).status, 400);
 }
 const normalized = await request('review', { project, video: 'vid-a', token, body: { ...decision, timestampAttached: true, time: 15 } });
 assert.equal(normalized.status, 201); const normalizedDecision = await normalized.json();
 assert.equal(normalizedDecision.time, 0); assert.equal(normalizedDecision.timestampAttached, false);
 const noteResponse = await request('review', { project, video: 'vid-a', token, body: { ...body, kind: 'comment', status: 'pending' } });
 assert.equal(noteResponse.status, 201);
 const finalReviews = await (await request('data', { project, video: 'vid-a', token })).json();
 const { latestStatus } = await import('../lib/review-status.ts'); assert.equal(latestStatus(finalReviews.reviews), 'approved');
 const removed = await request('delete', { admin: true, body: { project, video: 'vid-a' } }); assert.equal(removed.status, 200);
 assert.equal((await request('media', { project, video: 'vid-a', token })).status, 404);
});
test('API: 업로드는 관리자만 허용한다', async () => {
 assert.equal((await request('upload', { body: {} })).status, 401);
});

test('API: 관리자 업로드 계약·확장자·기관 확인', async () => {
 const created = await request('project', { admin: true, body: { name: '업로드 검증 기관', alias: 'upload-qa' } });
 const project = (await created.json()).id;
 const allowed = await request('upload', { admin: true, body: { pathname: `media/${project}/upload-a.mp4` } });
 assert.equal(allowed.status, 200); const contract = await allowed.json();
 assert.equal(contract.maximumSizeInBytes, 2 * 1024 ** 3); assert.ok(contract.allowedContentTypes.includes('video/mp4')); assert.equal(contract.addRandomSuffix, false);
 assert.equal((await request('upload', { admin: true, body: { pathname: `media/${project}/upload-a.exe` } })).status, 400);
 assert.equal((await request('upload', { admin: true, body: { pathname: 'media/missing-project/upload-a.mp4' } })).status, 400);
});
test('API: 로그아웃 쿠키와 변조 세션 처리', async () => {
 const loggedOut = await request('logout', { admin: true, body: {} }); assert.equal(loggedOut.status, 200); assert.match(loggedOut.headers.get('set-cookie')!, /Max-Age=0/);
 const response = await handler(new Request('https://qa.example/api?action=data', { headers: { cookie: 'qa_session=tampered' } })); assert.equal(response.status, 401);
});

test('API: 임시 바로 접속은 명시적 설정으로만 열리고 검수 링크 범위는 유지된다', async () => {
 const previous = process.env.PRELAUNCH_OPEN_ADMIN;
 try {
  process.env.PRELAUNCH_OPEN_ADMIN = 'true';
  const session = await (await request('session')).json(); assert.equal(session.admin, true); assert.equal(session.prelaunchOpen, true);
  assert.equal((await request('data')).status, 200);
  const created = await request('project', { body: { name: '임시 개방 점검', alias: 'open-mode-qa' } }); assert.equal(created.status, 201); const project = (await created.json()).id;
  const shared = await (await request('share', { body: { project } })).json(); const token = new URL(shared.url).searchParams.get('token')!;
  assert.equal((await (await request('session', { project, token })).json()).admin, false);
  const scoped = await (await request('data', { project, token })).json(); assert.equal(scoped.projects.length, 1); assert.equal(scoped.projects[0].id, project);
  assert.equal((await request('data', { project: 'other-project', token })).status, 401);
  assert.equal((await request('data', { project, token: token + 'tampered' })).status, 401);
  assert.equal((await request('project', { project, token, body: { name: 'forbidden', alias: 'forbidden' } })).status, 403);
  const crossOrigin = await handler(new Request('https://qa.example/api?action=project', { method: 'POST', headers: { Origin: 'https://other.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'forbidden', alias: 'forbidden' }) })); assert.equal(crossOrigin.status, 403);
  process.env.PRELAUNCH_OPEN_ADMIN = 'false'; assert.equal((await request('data')).status, 401);
 } finally { if (previous === undefined) delete process.env.PRELAUNCH_OPEN_ADMIN; else process.env.PRELAUNCH_OPEN_ADMIN = previous; }
});

