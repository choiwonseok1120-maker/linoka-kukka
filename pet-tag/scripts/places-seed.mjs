// 지도（함께 가요）에 운영팀이 미리 정리한 장소를 넣는다. 公開時に GitHub Actions から実行。
// - places/*.json の各行 → places/{id}（kind 'park'＝ドッグラン, uid 'official'）
// - osm-dogruns.json は OpenStreetMap（© OpenStreetMap contributors, ODbL）から取った場所。src 'osm' を付けて出典を表示する
// - 이미 있는 문서는 건드리지 않는다（관리자가 고친 내용을 덮어쓰지 않음）
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'places');

export async function seedPlaces(db, FieldValue) {
  let added = 0;
  for (const f of readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
    for (const p of JSON.parse(readFileSync(join(DIR, f), 'utf8'))) {
      const ref = db.collection('places').doc(p.id);
      if ((await ref.get()).exists) continue;
      const d = { kind: p.kind || 'park', name: p.name, region: p.region || 'JP-13', uid: 'official', status: 'live',
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
      for (const k of ['addr', 'desc', 'url', 'phone', 'src']) if (p[k]) d[k] = p[k];
      if (typeof p.lat === 'number') { d.lat = p.lat; d.lng = p.lng; }
      await ref.set(d);
      added++;
    }
  }
  console.log(`places: ${added} added`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await seedPlaces(getFirestore(), FieldValue);
}
