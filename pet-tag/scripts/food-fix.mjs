// 2026-12-20 한 번만：사료 기록을 「기부 한 번 = 열 끼」로 맞춘다. 공개 시 GitHub Actions 에서 실행.
// 왜：12월 12~17일에는 10일 완주・100P 기부가 사료 한 끼였다（12/17 완주, 12/18 기부를 열 끼로 바꿈）.
// 그때 쌓인 합계（stats/food.meals）와 기부자 명단（donors, n 없음 = 한 끼로 보임）을 바꾸지 않아서 1끼・2끼가 남았다.
// 하는 일：그때의 기부를 한 번당 열 끼로 다시 세고, 명단의 n 을 10 으로. migrations/food10 이 있으면 다시 하지 않는다.
// 읽는 것：stats/food 와 donors（누구나 볼 수 있는 공개 명단）만. 회원 정보는 읽지 않는다. 로그에는 숫자만.
import { fileURLToPath } from 'node:url';

export async function fixFood(db) {
  const mark = db.doc('migrations/food10');
  const food = db.doc('stats/food');
  await db.runTransaction(async (tx) => {
    if ((await tx.get(mark)).exists) { console.log('food: already fixed'); return; }
    const before = (await tx.get(food)).data()?.meals || 0;
    const donors = await tx.get(db.collection('donors'));
    const ten = donors.docs.filter((d) => d.data().n === 10);
    const old = donors.docs.filter((d) => d.data().n !== 10);
    // 열 끼 기록 말고 남은 합계는 예전（한 끼짜리）기부 횟수. 명단이 생기기 전（12/12~13）기부는 기록이 없을 수 있다
    const oldTimes = Math.max(before - ten.length * 10, old.length, 0);
    const after = (ten.length + oldTimes) * 10;
    for (const d of old) tx.update(d.ref, { n: 10 });
    tx.set(food, { meals: after });
    tx.set(mark, { at: new Date(), before, after, oldTimes, records: donors.size });
    console.log(`food: ${before} -> ${after} (old donations ${oldTimes}, records ${donors.size}, records fixed ${old.length})`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await fixFood(getFirestore());
}
