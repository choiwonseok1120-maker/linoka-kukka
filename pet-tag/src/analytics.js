// 방문 통계（Google 애널리틱스, Firebase）
// - 내 컴퓨터（localhost）와 관리자 화면（/admin）에서는 켜지 않는다
// - 콘솔에서 애널리틱스를 켜기 전에는 설정에 measurementId 가 없으므로 아무것도 하지 않는다
// - 태그 번호·주소 뒤의 ?값·반려동물 이름이 구글로 가지 않도록 주소와 제목을 가려서 보낸다
import { getApps, getApp, initializeApp } from 'firebase/app';
import { isSupported, initializeAnalytics, logEvent } from 'firebase/analytics';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

// /t/AB12CD → /t/ , /T/... → /t/ , 주소 뒤 ?t=... 와 #... 는 버린다
function cleanPath(path) {
  if (/^\/t\//i.test(path)) return '/t/';
  return path;
}

export async function startAnalytics(app) {
  try {
    if (LOCAL || /^\/admin/.test(location.pathname)) return;
    if (!(await isSupported())) return;
    if (!app) {
      app = getApps().length ? getApp() : initializeApp(await (await fetch('/__/firebase/init.json')).json());
    }
    if (!app.options.measurementId) return;
    const path = cleanPath(location.pathname);
    const analytics = initializeAnalytics(app, { config: { send_page_view: false } });
    logEvent(analytics, 'page_view', {
      page_location: location.origin + path,
      page_path: path,
      page_title: path === '/t/' ? 'tag' : document.title,
    });
  } catch {
    // 통계가 실패해도 화면은 그대로 쓴다
  }
}
