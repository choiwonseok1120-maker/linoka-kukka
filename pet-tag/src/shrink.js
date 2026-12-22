// 사진 줄이기（기본：긴 변 1024px、145KB 이하）. 후기・응원 댓글・게시판 사진에 같이 쓴다
const MAX = 145 * 1024;
export async function shrink(file, { max = MAX, sides = [1024, 800, 640] } = {}) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  for (const side of sides) {
    const s = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.75, 0.62, 0.5]) {
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (b.size <= max) return b;
    }
  }
  throw new Error('too large');
}
