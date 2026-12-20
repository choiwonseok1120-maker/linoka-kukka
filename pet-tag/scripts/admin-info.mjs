// 관리자 목록에 이메일・이름・로그인 방법이 보이도록（2026-12-20 원 요청）. 공개 시 GitHub Actions 에서 실행.
// 관리자（admins）로 등록된 계정만 Firebase 로그인 정보에서 읽어 admins/{uid} 에 적는다（관리자만 읽을 수 있는 곳）.
// 저장소가 공개라서 로그에는 사람 수만 쓰고, 이메일・이름은 절대 쓰지 않는다.
import { fileURLToPath } from 'node:url';

export async function adminInfo(db, auth) {
  const snap = await db.collection('admins').get();
  let n = 0;
  for (const d of snap.docs) {
    const u = await auth.getUser(d.id).catch(() => null);
    if (!u) continue;
    const providers = u.providerData.map((p) => p.providerId);
    await d.ref.set({
      ...(u.email ? { email: u.email } : {}),
      ...(u.displayName ? { name: u.displayName.slice(0, 60) } : {}),
      providers,
    }, { merge: true });
    n++;
  }
  console.log(`admins: ${snap.size}, info updated: ${n}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { getAuth } = await import('firebase-admin/auth');
  const projectId = process.argv[2];
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: applicationDefault(), projectId });
  await adminInfo(getFirestore(), getAuth());
}
