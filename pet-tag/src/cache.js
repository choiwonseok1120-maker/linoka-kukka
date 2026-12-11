// 휴대폰에 잠깐 저장해서 서버 「읽기」를 줄인다（무료 한도 안에서 더 많은 사람이 쓸 수 있게）
// - 사진：한 번 받으면 계속 저장（사진은 바뀌지 않는다. 바꾸면 새 번호가 된다）. 200장 넘으면 오래된 것부터 지움
// - 그날의 퀴즈：그날 하루만（날짜가 바뀌면 지움）
// - 미아 목록：3분만（새로 올라온 미아가 늦게 보이면 안 되니까 짧게）
// - 설정（알림 키 등）：1시간
import { doc, getDoc } from 'firebase/firestore';

const PHOTOS = 'mc-photos-v1';
const MAX_PHOTOS = 200;
const blobUrl = (b) => URL.createObjectURL(b);

export async function photoById(db, id) {
  if (!id) return '';
  const key = `/__photo/${encodeURIComponent(id)}`;
  let store = null;
  try { store = await caches.open(PHOTOS); const hit = await store.match(key); if (hit) return blobUrl(await hit.blob()); } catch { store = null; }
  const s = await getDoc(doc(db, 'photos', id)).catch(() => null);
  if (!s?.exists()) return '';
  const blob = new Blob([s.data().jpeg.toUint8Array()], { type: 'image/jpeg' });
  if (store) {
    store.put(key, new Response(blob, { headers: { 'content-type': 'image/jpeg' } }))
      .then(() => store.keys()).then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((k) => store.delete(k))))
      .catch(() => {});
  }
  return blobUrl(blob);
}

// ---- 날짜 단위・시간 단위 저장（localStorage / sessionStorage） ----
const localDay = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const get = (st, k) => { try { return JSON.parse(st.getItem(k) || 'null'); } catch { return null; } };
const put = (st, k, v) => { try { st.setItem(k, JSON.stringify(v)); } catch { /* 가득 차면 저장 안 함 */ } };

// 오늘 하루만 쓰는 저장소. 날짜가 바뀌면 어제 것은 지운다
export function dayStore(name) {
  const k = `day:${name}`;
  const today = localDay();
  let box = get(localStorage, k);
  if (box?.day !== today) { box = { day: today, v: {} }; put(localStorage, k, box); }
  return {
    get: (key) => box.v[key],
    set: (key, val) => { box.v[key] = val; put(localStorage, k, box); },
  };
}

// 문서 하나를 ttl 동안 저장（설정처럼 거의 안 바뀌는 것）
export async function cachedDocData(db, path, ttl = 36e5) {
  const k = `doc:${path}`;
  const hit = get(localStorage, k);
  if (hit && Date.now() - hit.at < ttl) return hit.v;
  const s = await getDoc(doc(db, ...path.split('/'))).catch(() => null);
  const v = s?.exists() ? s.data() : null;
  if (v) put(localStorage, k, { at: Date.now(), v }); // 아직 없는 설정은 저장하지 않는다（설정하면 바로 보이게）
  return v;
}

// 목록（getDocs 결과）을 ttl 동안 저장. 날짜（Timestamp）도 되살린다
const TS = 'firestore/timestamp/1.1.0';
const reviveTs = (_, v) => (v && v.type === TS && 'seconds' in v
  ? { seconds: v.seconds, nanoseconds: v.nanoseconds, toMillis: () => v.seconds * 1e3 + Math.floor(v.nanoseconds / 1e6), toDate: () => new Date(v.seconds * 1e3 + Math.floor(v.nanoseconds / 1e6)) }
  : v);
const asSnap = (rows) => ({ empty: !rows.length, size: rows.length, docs: rows.map(([id, d]) => ({ id, data: () => d, exists: () => true })) });

export async function cachedList(key, run, ttl = 3 * 60e3) {
  const k = `list:${key}`;
  try {
    const raw = sessionStorage.getItem(k);
    if (raw) { const hit = JSON.parse(raw, reviveTs); if (Date.now() - hit.at < ttl) return asSnap(hit.rows); }
  } catch { /* 못 읽으면 새로 받는다 */ }
  const snap = await run();
  try { sessionStorage.setItem(k, JSON.stringify({ at: Date.now(), rows: snap.docs.map((d) => [d.id, d.data()]) })); } catch { /* 가득 차면 저장 안 함 */ }
  return asSnap(snap.docs.map((d) => [d.id, d.data()]));
}
// 내가 미아 모드를 켜고 끄면 목록 저장을 바로 지운다（내 화면에 바로 반영되게）
export function clearLists() {
  try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('list:')) sessionStorage.removeItem(k); } catch { /* ignore */ }
}
