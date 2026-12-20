// 전단지 PDF（A4）가 제대로 만들어지는지（설치 없이 node --test）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jpegToPdf } from '../src/pdf.js';

test('JPEG 한 장 → A4 한 쪽 PDF（xref 위치가 맞음）', () => {
  const jpg = new Uint8Array(readFileSync(new URL('../public/img/sample/dog-1.jpg', import.meta.url)));
  const pdf = jpegToPdf(jpg, 800, 600);
  const txt = new TextDecoder('latin1').decode(pdf);
  assert.ok(txt.startsWith('%PDF-1.4'));
  assert.ok(txt.includes('/MediaBox [0 0 595.28 841.89]'));
  assert.ok(txt.includes(`/Length ${jpg.length}`));
  const xref = Number(txt.match(/startxref\n(\d+)/)[1]);
  assert.equal(txt.slice(xref, xref + 4), 'xref');
  const offs = [...txt.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(offs.length, 5);
  offs.forEach((o, i) => assert.equal(txt.slice(o, o + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
});
