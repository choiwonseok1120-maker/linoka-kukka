// JPEG 그림 한 장을 A4 세로 PDF 한 쪽으로 만든다（라이브러리 없이, 휴대폰 안에서）. 편의점 복사기 인쇄용
// 그림 비율이 A4 와 다르면 가운데에 맞추고 남는 곳은 흰색
const A4 = [595.28, 841.89]; // pt

export function jpegToPdf(jpeg, wPx, hPx) {
  const enc = new TextEncoder();
  const [pw, ph] = A4;
  const s = Math.min(pw / wPx, ph / hPx);
  const w = (wPx * s).toFixed(2); const h = (hPx * s).toFixed(2);
  const x = ((pw - wPx * s) / 2).toFixed(2); const y = ((ph - hPx * s) / 2).toFixed(2);
  const content = `q ${w} 0 0 ${h} ${x} ${y} cm /Im0 Do Q`;
  const parts = [];
  const offsets = [];
  let len = 0;
  const push = (p) => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream']);
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
