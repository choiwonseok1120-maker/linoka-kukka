// 게시판 사진 저장（지금은 데이터베이스 postPhotos/{글}_{0~2} 에 JPEG 그대로. 1장 200KB 까지）
// 나중에 Cloudflare R2 로 옮길 때는 이 파일의 두 함수（addPhotos・photoURL）와 removePhotos 만 바꾸면 된다
import { doc, getDoc, Bytes, serverTimestamp } from 'firebase/firestore';
import { db, photoSrc } from './app.js';
import { shrink } from './shrink.js';

export const MAX_PHOTOS = 3;
const MAX_BYTES = 195 * 1024;

// 사진을 줄여서 batch 에 넣고 사진 번호 목록을 돌려준다（글과 같은 번에 저장해야 규칙이 허락한다）
export async function addPhotos(batch, postId, uid, files) {
  const ids = [];
  for (const [i, f] of files.slice(0, MAX_PHOTOS).entries()) {
    const blob = await shrink(f, { max: MAX_BYTES, sides: [1280, 1024, 800, 640] });
    const id = `${postId}_${i}`;
    batch.set(doc(db, 'postPhotos', id), { uid, jpeg: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), createdAt: serverTimestamp() });
    ids.push(id);
  }
  return ids;
}

const cache = new Map();
export function photoURL(id) {
  if (!cache.has(id)) cache.set(id, getDoc(doc(db, 'postPhotos', id)).then((s) => photoSrc(s)).catch(() => ''));
  return cache.get(id);
}

export function removePhotos(batch, ids) {
  for (const id of ids || []) batch.delete(doc(db, 'postPhotos', id));
}
