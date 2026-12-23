/* تشغيل مجموعة الاختبار على المخ — node run-test.js [rows.json]
 * rows.json = صفوف الموقع بعد التجهيز (نفس اللي الصفحة بتبنيه: area, hood, street, gov, markaz, store, n, w, _na, _nh, _ng, _nm, h)
 * مفيش rows.json في الريبو لأنه بيانات الشغل — بيتمسك من الصفحة نفسها.
 */
const fs = require('fs');
const BRAIN = require('./brain.js');
const weights = JSON.parse(fs.readFileSync(__dirname + '/weights.json', 'utf8'));
const testset = JSON.parse(fs.readFileSync(__dirname + '/testset.json', 'utf8'));
const rowsPath = process.argv[2] || __dirname + '/rows.json';
if (!fs.existsSync(rowsPath)) { console.error('محتاج ملف الصفوف: node run-test.js rows.json'); process.exit(2); }
const rows = JSON.parse(fs.readFileSync(rowsPath, 'utf8'));
BRAIN.load(weights);
let pass = 0; const fail = [];
for (const it of testset.items) {
  let got = null;
  try { const r = BRAIN.search(rows, it.q); const t = (r.match || [])[0]; got = t ? [t.store || '', t.area || t.hood || '', t.n || ''] : null; } catch (e) { got = ['ERR', String(e.message || e)]; }
  if (JSON.stringify(got) === JSON.stringify(it.expect)) pass++; else fail.push({ q: it.q, expect: it.expect, got });
}
const total = testset.items.length;
console.log('نسخة الأوزان: ' + weights.version + ' · اختبارات: ' + total + ' · مطابق: ' + pass + ' · مختلف: ' + fail.length + ' · نسبة: ' + Math.round(1000 * pass / total) / 10 + '%');
if (fail.length) { console.log(JSON.stringify(fail.slice(0, 10), null, 1)); process.exit(1); }
