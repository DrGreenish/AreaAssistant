/* تعديل الأوزان من تصحيح واحد لمحمد.
 * node learn.js --query "اسم المنطقة" --wrong HELAL --right TAHA [--source sheet|site] [--rows rows.json] [--dry]
 * ١) بيدور على الصف الغلط والصف الصح في نفس الاستعلام.
 * ٢) بيقيس مساهمة كل وزن في كل صف (بالفصل: الوزن مع/بدون).
 * ٣) بينقص step من الوزن اللي رجّح الغلط، ويزيد step للوزن اللي بيرجّح الصح.
 * ٤) بيكتب weights.json جديد + سطر في history.jsonl + سطر في CHANGELOG.md — مفيش تعديل من غير سبب مكتوب.
 */
const fs = require('fs');
const BRAIN = require('./brain.js');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.indexOf('--' + k) >= 0;
const query = arg('query'), wrong = (arg('wrong', '') || '').toUpperCase(), right = (arg('right', '') || '').toUpperCase();
const source = arg('source', 'sheet'), dry = flag('dry');
if (!query || !right) { console.error('محتاج --query و--right (والأفضل --wrong كمان)'); process.exit(2); }
const W = JSON.parse(fs.readFileSync(__dirname + '/weights.json', 'utf8'));
const rowsPath = arg('rows', __dirname + '/rows.json');
if (!fs.existsSync(rowsPath)) { console.error('محتاج ملف الصفوف: --rows rows.json'); process.exit(2); }
const rows = JSON.parse(fs.readFileSync(rowsPath, 'utf8'));
BRAIN.load(W);
const step = (W.learner && W.learner.step) || 1, MIN = (W.learner && W.learner.min) || 0, MAX = (W.learner && W.learner.max) || 400;
const scoreOf = (row, q) => { try { const r = BRAIN.search([row], q); return (r.dbg && r.dbg[0] && r.dbg[0].s) || 0; } catch (e) { return 0; } };
const contrib = (row, q, key) => { const keep = BRAIN.weights()[key]; BRAIN.load({ weights: Object.assign(BRAIN.weights(), { [key]: 0 }) }); const z = scoreOf(row, q); BRAIN.load({ weights: Object.assign(BRAIN.weights(), { [key]: keep }) }); return scoreOf(row, q) - z; };
const pick = (store) => rows.filter(r => (r.store || '').toUpperCase() === store && (BRAIN.norm(r.area || r.hood || '').length));
const wrongRow = (wrong ? pick(wrong) : []).map(r => [r, scoreOf(r, query)]).sort((a, b) => b[1] - a[1])[0];
const rightRows = pick(right).map(r => [r, scoreOf(r, query)]).sort((a, b) => b[1] - a[1]);
const rightRow = rightRows[0];
if (!rightRow) { console.error('مفيش صف بالفرع ' + right); process.exit(3); }
const keys = Object.keys(W.weights).filter(k => k !== 'conflict' && k !== 'gap');
let downKey = null, upKey = null;
if (wrongRow) { let best = -1e9; for (const k of keys) { const d = contrib(wrongRow[0], query, k) - contrib(rightRow[0], query, k); if (d > best) { best = d; downKey = k; } } }
let best2 = -1e9; for (const k of keys) { if (k === downKey) continue; const d = contrib(rightRow[0], query, k) - (wrongRow ? contrib(wrongRow[0], query, k) : 0); if (d > best2) { best2 = d; upKey = k; } }
const before = Object.assign({}, W.weights);
if (downKey) W.weights[downKey] = Math.max(MIN, W.weights[downKey] - step);
if (upKey) W.weights[upKey] = Math.min(MAX, W.weights[upKey] + step);
W.version = (W.version || 0) + 1;
W.updated_at = new Date().toISOString();
const entry = { version: W.version, at: W.updated_at, query, wrong_branch: wrong || null, right_branch: right, source, down: downKey ? { weight: downKey, from: before[downKey], to: W.weights[downKey] } : null, up: upKey ? { weight: upKey, from: before[upKey], to: W.weights[upKey] } : null, reason: 'تصحيح فرع من محمد — الوزن اللي رجّح الفرع الغلط نقص، والوزن اللي بيرجّح فرعه زاد' };
console.log(JSON.stringify(entry, null, 1));
if (dry) { console.log('تجربة بدون كتابة (--dry)'); process.exit(0); }
fs.writeFileSync(__dirname + '/weights.json', JSON.stringify(W, null, 2));
fs.appendFileSync(__dirname + '/history.jsonl', JSON.stringify(entry) + '\n');
const line = '- **v' + W.version + '** · ' + entry.at.slice(0, 16).replace('T', ' ') + ' · «' + query + '» ' + (wrong || '؟') + ' → ' + right + ' · ' + (downKey ? downKey + ' ' + before[downKey] + '→' + W.weights[downKey] : 'مفيش خصم') + ' · ' + (upKey ? upKey + ' ' + before[upKey] + '→' + W.weights[upKey] : 'مفيش زيادة') + ' · المصدر: ' + source + '\n';
const chPath = __dirname + '/CHANGELOG.md';
let ch = fs.existsSync(chPath) ? fs.readFileSync(chPath, 'utf8') : '# سجل تغييرات المخ\n\n';
const marker = '\n## السجل\n';
ch = ch.includes(marker) ? ch.replace(marker, marker + line) : ch + marker + line;
fs.writeFileSync(chPath, ch);
console.log('اتحفظت نسخة ' + W.version);
