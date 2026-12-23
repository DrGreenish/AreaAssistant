/* AREA ASSISTANT — المخ (brain)
 * محرك ترتيب النتائج. نفس كود الموقع بالحرف، والأوزان بس هي اللي بقت ملف بره.
 * الاستخدام في الصفحة:  BRAIN.load(await (await fetch('brain/weights.json')).json()); BRAIN.search(rows,q)
 * الاستخدام في نود:      const BRAIN=require('./brain.js'); BRAIN.load(require('./weights.json'));
 * قاعدة: لو الملف مش متحمّل، الأوزان الافتراضية تحت = أوزان الموقع النهاردة، فالسلوك مايتغيرش.
 */
(function(root){
'use strict';
var DEFAULTS={gov:6,markaz:6,areaExact:5,areaPart:3,areaWord:1,streetUniq:5,street:2,landmark:2,fuzzy:1,conflict:200,gap:2};
var WEIGHTS=Object.assign({},DEFAULTS);
var LANDMARKS=['مسجد','مدرسه','مدرسه','محطه','مول','برج','نادي','كومبوند','جامعه','مستشفي','سوق','كوبري','ميدان'];
var _IDX=null,_IDXN=0,_VW=null,_VWN=0,_FZC=new Map();
function W(){return WEIGHTS}
function norm(s){
  s=String(s||'').toLowerCase();
  s=s.replace(/[\u064B-\u065F\u0670\u0640]/g,'');
  s=s.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
  s=s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  s=s.replace(/[^\u0621-\u064Aa-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
  return s;
}

function idxBuild(rows){if(_IDX&&_IDXN===rows.length)return _IDX;const gov={},maz={},st={};for(const r of rows){const g=norm(r.gov||''),mz=norm(r.markaz||'');if(g)gov[g]=1;if(mz)maz[mz]=1;if(r.n)for(const w of r.n.split(' ')){if(w.length<3)continue;if(!st[w])st[w]=new Set();st[w].add(r.store)}}_IDX={gov:gov,maz:maz,st:st};_IDXN=rows.length;return _IDX}

function wb_(h,t){try{if(!h||!t)return false;var i=h.indexOf(t);while(i>=0){var b=(i===0)?' ':h.charAt(i-1);var a=(i+t.length>=h.length)?' ':h.charAt(i+t.length);if(b===' '&&a===' ')return true;i=h.indexOf(t,i+1);}return false;}catch(e){return false;}}

function vocabWords_(rows){if(_VW&&_VWN===rows.length)return _VW;var s=new Set();for(var i=0;i<rows.length;i++){var w=rows[i].w||[];for(var j=0;j<w.length;j++){if(w[j].length>=4)s.add(w[j]);}}_VW=Array.from(s);_VWN=rows.length;_FZC=new Map();return _VW;}

function fzSet_(t,rows){var c=_FZC.get(t);if(c)return c;var V=vocabWords_(rows),o=new Set();for(var i=0;i<V.length;i++){if(near(V[i],t))o.add(V[i]);}_FZC.set(t,o);return o;}

function dl_(a,b){a=String(a||'');b=String(b||'');var m=a.length,n=b.length;if(!m)return n;if(!n)return m;var d=[];for(var i=0;i<=m;i++){d[i]=[i];}for(var j=0;j<=n;j++){d[0][j]=j;}for(var i=1;i<=m;i++){for(var j=1;j<=n;j++){var c=(a[i-1]===b[j-1])?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);}}return d[m][n];}

function brainSearch(rows,q){
const qn=norm(q);let qt=qn.split(' ').filter(Boolean);
if(!qt.length)return {match:[],kind:'empty',hint:'اكتب أي حرف من الشارع أو المنطقة'};
const IDX=idxBuild(rows),WW=W();const FZM=new Map();for(const t of qt){if(t.length>=4)FZM.set(t,fzSet_(t,rows));}
let FZ=null;if(typeof location!=='undefined'&&location.search.indexOf('fuzzy=1')>=0){const fx=fuzzyFix(qt,rows);if(fx.changed){var _ok=[];for(var _i=0;_i<fx.corr.length;_i++){if(dl_(norm(fx.corr[_i].from),norm(fx.corr[_i].to))<=1)_ok.push(fx.corr[_i]);}if(_ok.length){qt=fx.tokens;FZ=_ok;if(typeof window!=='undefined')window.FZLOG=(window.FZLOG||[]).concat(_ok);}}}
const govT=qt.filter(t=>IDX.gov[t]),mzT=qt.filter(t=>IDX.maz[t]);const qFull=qn,qIsGov=!!IDX.gov[qFull],qIsMaz=!!IDX.maz[qFull];const LQ=LANDMARKS.filter(function(lm){return qn.indexOf(lm)>=0});
const _spec=[];for(const t of qt){if(t.length<4)continue;if(/^[0-9]+$/.test(t))continue;if(IDX.gov[t]||IDX.maz[t])continue;let _c=0;for(const _r of rows){if((_r._na&&_r._na.indexOf(t)>=0)||(_r._nh&&_r._nh.indexOf(t)>=0)){_c++;if(_c>80)break}}if(_c>0)_spec.push([t,_c])}_spec.sort((a,b)=>a[1]-b[1]);const SPEC=_spec.length?_spec[0][0]:'';
const cand=[];let uniqAny=0;
for(const r of rows){
let sc=0,uniq=0,_hits=0;
const rg=r._ng,rm=r._nm;
if(govT.length){if(govT.some(t=>rg.indexOf(t)>=0))sc+=WW.gov;else if(rg)sc-=WW.conflict}
if(mzT.length){if(mzT.some(t=>rm.indexOf(t)>=0))sc+=WW.markaz;else if(rm)sc-=WW.conflict}
if(qFull.indexOf(' ')>=0){if(qIsGov&&rg&&rg===qFull)sc+=WW.gov;if(qIsMaz&&rm&&rm===qFull)sc+=WW.markaz;}
const ra=r._na,rh=r._nh;
for(const t of qt){
if(/^[0-9]+$/.test(t)){const _re=new RegExp('(^|[^0-9])'+t+'([^0-9]|$)');if(_re.test(ra)||_re.test(rh)){sc+=WW.areaPart}}
if(t.length<3)continue;
let got=0;
if(ra&&ra.indexOf(t)>=0&&(ra===t||t.length*2>=ra.length)){sc+=(ra===t?WW.areaExact:WW.areaPart);got=1;_hits++}
else if(ra&&ra.indexOf(t)>=0&&wb_(ra,t)){sc+=WW.areaWord;got=1;_hits++}
else if(rh&&rh.indexOf(t)>=0&&(rh===t||t.length*2>=rh.length)){sc+=WW.areaPart;got=1;_hits++}
else if(rh&&rh.indexOf(t)>=0&&wb_(rh,t)){sc+=WW.areaWord;got=1;_hits++}
if(r.n&&r.n.indexOf(t)>=0){_hits++;const u=IDX.st[t];if(u&&u.size===1&&u.has(r.store)){sc+=WW.streetUniq;uniq=1;uniqAny=1}else{sc+=WW.street}got=1}
if(SPEC&&_hits>=2&&((ra&&ra.indexOf(SPEC)>=0)||(rh&&rh.indexOf(SPEC)>=0))){sc+=WW.areaExact+WW.areaPart}
if(!got&&t.length>=4){const fs=FZM.get(t);if(fs&&fs.size){for(const w of r.w){if(w.length>=4&&fs.has(w)){sc+=WW.fuzzy;got=1;break}}}}
}
for(const lm of LQ){if(r.n&&r.n.indexOf(lm)>=0){sc+=WW.landmark;break}}
if(sc>0)cand.push([sc,r]);
}
cand.sort((a,b)=>b[0]-a[0]||(a[1].area||'').localeCompare(b[1].area||'','ar')||a[1].store.localeCompare(b[1].store));
let match=cand.slice(0,400).map(x=>x[1]);
const dbg=cand.slice(0,10).map(x=>({s:x[0],store:x[1].store,area:x[1].area,street:x[1].street,gov:x[1].gov,markaz:x[1].markaz}));
let conf=null,boost=null,kind='contains',hint='';
if(match.length){
const top=cand[0][0],second=cand.length>1?cand[1][0]:0;
conf=second>0?Math.round(100*top/(top+second)):100;
if(second>0&&top-second<WW.gap){hint='محتاج تأكيد: أكتر من مرشح قريبين — اسأل العميل عن المنطقة.';conf=Math.min(conf,60)}
if(uniqAny){const st=IDX.st;boost=null}
kind=top>=WW.areaExact?'exact':'contains';
}else{
const STOPW={'شارع':1,'في':1,'من':1,'نص':1,'على':1,'عند':1,'وحده':1,'وحدة':1,'شقه':1,'شقة':1,'الدور':1,'الارضي':1,'الأرضي':1,'بجوار':1,'امام':1,'أمام':1,'خلف':1,'عندكو':1,'رقم':1,'بلوك':1,'عماره':1,'عمارة':1,'فيلا':1,'بيت':1,'نفس':1,'قبل':1,'بعد':1};
const sc2=[];for(const r of rows){let cnt=0;const seen={};for(const t of qt){if(t.length<4||seen[t]||STOPW[t])continue;if(r.h.indexOf(t)>=0){seen[t]=1;cnt++}}if(cnt>=1)sc2.push([cnt,r])}
sc2.sort((a,b)=>b[0]-a[0]||(a[1].area||'').localeCompare(b[1].area||'','ar'));
if(sc2.length){const mx=sc2[0][0];match=sc2.filter(x=>x[0]===mx).slice(0,6).map(x=>x[1]);hint='مفيش مطابقة كاملة — دي أقرب النتائج، اختار الصح منها.';conf=25}else{hint='مفيش نتيجة فيها النص ده. جرّب جزء تاني من العنوان أو اسم المنطقة.';kind='none'}
}
return {match:match,kind:kind,hint:hint,conf:conf,dbg:dbg,corr:FZ,spec:(typeof SPEC!=='undefined'?SPEC:'')};
}

function near(a,b){if(Math.abs(a.length-b.length)>1)return false;if(a===b)return true;let i=0,j=0,d=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++d>1)return false;if(a.length>b.length){i++}else if(b.length>a.length){j++}else{i++;j++}}return d+(a.length-i)+(b.length-j)<=1}

function searchOld(rows,q){
const qn=norm(q);const qt=qn.split(' ').filter(Boolean);
if(!qt.length)return {match:[],kind:'empty',hint:'اكتب أي حرف من الشارع أو المنطقة'};
const out=[];
for(const r of rows){if(!qt.every(t=>r.h.indexOf(t)>=0))continue;let s=4;
if(r.n===qn)s=0;else if(r.n.indexOf(qn)===0)s=1;else if(qt.every(t=>r.n.split(' ').some(w=>w.indexOf(t)===0)))s=2;else s=3;
out.push([s,r])}
out.sort((a,b)=>a[0]-b[0]||(a[1].area||'').localeCompare(b[1].area||'','ar')||a[1].store.localeCompare(b[1].store));
let match=out.map(x=>x[1]);let hint=match.length?'':'مفيش نتيجة فيها النص ده. جرّب جزء تاني من العنوان أو اسم المنطقة.';
if(!match.length){const sc=[];for(const r of rows){let c=0;for(const t of qt){if(t.length<4)continue;if(r.h.indexOf(t)>=0)c++}if(c>0)sc.push([c,r])}
sc.sort((a,b)=>b[0]-a[0]);if(sc.length){const mx=sc[0][0];match=sc.filter(x=>x[0]===mx).slice(0,6).map(x=>x[1]);{const _s1=new Set(match.map(function(x){return x.store;}));if(_s1.size===1){hint='@@sure@@'+((BRANCHES[match[0].store]||[match[0].store])[0]);}else{hint='مفيش مطابقة كاملة — دي أقرب النتائج، اختار الصح منها.';}}}}
return {match:match,kind:match.length?'contains':'none',hint:hint}
}

function searchWithFallback(rows,q){try{var r=brainSearch(rows,q);if(!r||!r.match||!r.match.length){var o=searchOld(rows,q);if(o&&o.match&&o.match.length)return o;}return r;}catch(e){return searchOld(rows,q);}}


function areaRank_(list,qtext){try{if(!list||list.length<2)return list;var STOP={و:1,في:1,فى:1,من:1,على:1,عن:1,الى:1,'إلى':1,شارع:1,'ش':1,عمارة:1,عماره:1,برج:1,'الارضى':1,'الأرضي':1,'الارضي':1,الدور:1,بجوار:1,امام:1,'أمام':1,خلف:1,عند:1,مدخل:1,بوابه:1,بوابة:1,كمبوند:1,كومباوند:1,عايز:1};var toks=norm(qtext).split(/\s+/).filter(function(t){return t.length>=3&&!/^[0-9\u0660-\u0669]+$/.test(t)&&!STOP[t]});if(!toks.length)return list;var sets={};toks.forEach(function(t){var s=list.filter(function(r){return [r.area,r.hood,r.street].some(function(x){return norm(x).indexOf(t)>=0})});if(s.length&&s.length<list.length)sets[t]=s});var keys=Object.keys(sets);if(!keys.length)return list;keys.sort(function(a,b){return sets[a].length-sets[b].length});var pick=sets[keys[0]];if(!pick||!pick.length||pick.length===list.length)return list;var seen=new Set(pick);return pick.concat(list.filter(function(r){return !seen.has(r)}));}catch(e){return list}}

/* النتيجة النهائية = ترتيب المحرك ثم areaRank_ (نفس ترتيب الصفحة). قاعدة طلخا فلتر وقت التشغيل وبره المخ. */
function rank(rows,q){var r=searchWithFallback(rows,q);var m=(r&&r.match)?r.match:[];try{m=areaRank_(m,q);}catch(e){}return {match:m,kind:r&&r.kind,conf:r&&r.conf,dbg:r&&r.dbg};}


/* ---- الواجهة ---- */
function load(obj){
  if(!obj)return {ok:false,reason:'مفيش ملف'};
  var w=obj.weights||obj;
  var changed=[];
  Object.keys(w).forEach(function(k){
    if(typeof w[k]==='number'&&DEFAULTS.hasOwnProperty(k)&&WEIGHTS[k]!==w[k]){changed.push(k+': '+WEIGHTS[k]+' → '+w[k]);}
    if(typeof w[k]==='number')WEIGHTS[k]=w[k];
  });
  _IDX=null;_IDXN=0;_VW=null;_VWN=0;_FZC=new Map();
  return {ok:true,version:obj.version||null,changed:changed};
}
function reset(){WEIGHTS=Object.assign({},DEFAULTS);_IDX=null;_IDXN=0;_VW=null;_VWN=0;_FZC=new Map();}
function weights(){return Object.assign({},WEIGHTS)}
function score(rows,q){var r=brainSearch(rows,q);return r;}
/* إزالة إشارة واحدة (ablation) لمعرفة تأثيرها على نتيجة معينة */
function ablate(rows,q,key){
  var keep=WEIGHTS[key];WEIGHTS[key]=0;
  var r=brainSearch(rows,q);
  WEIGHTS[key]=keep;
  return r;
}
/* اللي حرّك النتيجة: بيقارن ترتيب أعلى نتيجة مع/بدون كل إشارة */
function explain(rows,q){
  var base=brainSearch(rows,q);
  var top=base&&base.match&&base.match[0]?base.match[0]:null;
  if(!top)return {top:null,contrib:[]};
  var out=[];
  Object.keys(WEIGHTS).forEach(function(k){
    if(k==='conflict'||k==='gap')return;
    var a=ablate(rows,q,k);
    var m=a&&a.match?a.match:[];
    var idx=-1;
    for(var i=0;i<m.length;i++){if(m[i]===top){idx=i;break;}}
    if(idx!==0)out.push({weight:k,value:WEIGHTS[k],topWithout:idx===-1?null:idx});
  });
  return {top:top,contrib:out};
}
var API={load:load,reset:reset,weights:weights,search:searchWithFallback,rank:rank,score:score,ablate:ablate,explain:explain,DEFAULTS:DEFAULTS,norm:norm};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
root.BRAIN=API;
})(typeof globalThis!=='undefined'?globalThis:this);
