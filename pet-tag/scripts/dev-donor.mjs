// 2026-12-20 한 번만：모두가 모은 사료 합계 중 명단에 이름이 없는 몫을「개발자」 이름으로 명단에 넣는다. 공개 시 GitHub Actions 에서 실행.
// 왜：합계 20끼 중 10끼는 명단에 있고（리노）, 10끼는 명단이 생기기 전 기부라 이름이 없었다. 원님 결정：개발자 이름으로.
// 하는 일：명단 합계（n, 없으면 10）보다 stats/food 합계가 10끼 이상 많으면, 모자란 만큼 dev: true 기록을 하나 넣는다.
// 합계（stats/food）는 바꾸지 않는다. migrations/devDonor 가 있으면 다시 하지 않는다. 읽는 것：stats/food 와 donors（공개 명단）만.
import { fileURLToPath } from 'node:url';

export async function devDonor(db) {
  const mark = db.doc('migrations/devDonor');
  await db.runTransaction(async (tx) => {
    if ((await tx.get(mark)).exists) { console.log('dev donor: already done'); return; }
    const meals = (await tx.get(db.doc('stats/food'))).data()?.meals || 0;
    const donors = await tx.get(db.collection('donors'));
    const listed = donors.docs.reduce((a, d) => a + (d.data().n || 10), 0);
    const gap = meals - listed;
    if (gap < 10) { tx.set(mark, { at: new Date(), meals, listed, added: 0 }); console.log(`dev donor: nothing to add (${meals} / ${listed})`); return; }
    const n = Math.floor(gap / 10) * 10;
    // 명단이 생기기 전 기부라서 가장 오래된 기록보다 앞에 둔다
    const times = donors.docs.map((d) => d.data().at?.toDate?.()).filter(Boolean).map((x) => x.getTime());
    const at = new Date(times.length ? Math.min(...times) - 1000 : Date.UTC(2026, 11, 13));
    tx.set(db.collection('donors').doc(), { pet: '開発者', dev: true, n, at });
    tx.set(mark, { at: new Date(), meals, listed, added: n });
    console.log(`dev donor: added ${n} (${meals} / ${listed})`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await devDonor(getFirestore());
}
