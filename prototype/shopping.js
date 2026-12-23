// Curated sample quantities; a missing amount is never inferred.
const recipes = [
  ['소고기애호박밥','한그릇','soup',[['애호박'],['소고기'],['양파'],['물','3숟가락'],['밥'],['간장'],['참기름']]],
  ['새우애호박덮밥','한그릇','utensils',[['애호박','½개'],['새우','8~10마리'],['다진마늘','2스푼'],['버터','20g'],['올리브유','1티스푼']]],
  ['오트밀 고구마케이크','간식','salad',[['고구마','100g'],['오트밀','30g'],['계란','1개'],['버터','8g'],['우유','40 (단위 미기재)']]],
];
const key = 'recipeShoppingPrototype:v1';
const $ = s => document.querySelector(s);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
let ids = [], marks = {}, undo, timer;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved) {
    ids = [...new Set(saved.ids)].filter(i => Number.isInteger(i) && recipes[i]);
    marks = saved.marks || {};
  }
} catch {}
function collect() {
  const rows = new Map();
  for (const id of ids) for (const [name,qty] of recipes[id][3]) {
    if (!rows.has(name)) rows.set(name,[]);
    rows.get(name).push([id,qty || '수량 미기재']);
  }
  return rows;
}
function amount(entries) {
  const sums = new Map(), parts = [];
  for (const [,raw] of entries) {
    const m = raw.match(/^(½|\d+(?:\.\d+)?)(g|ml|개|스푼|숟가락|티스푼)$/);
    if (!m) { parts.push(raw); continue; }
    if (!sums.has(m[2])) parts.push({unit:m[2]});
    sums.set(m[2],(sums.get(m[2]) || 0)+(m[1]==='½'?0.5:Number(m[1])));
  }
  return parts.map(p=>typeof p==='string'?p:(sums.get(p.unit)===0.5?'½':Number(sums.get(p.unit).toFixed(6)))+p.unit).join(' + ');
}
function closeUndo() { clearTimeout(timer); undo=null; $('#undo').hidden=true; }
function save() {
  try { localStorage.setItem(key,JSON.stringify({ids,marks})); }
  catch { alert('이 브라우저에서는 새로고침 후 목록이 유지되지 않아요.'); }
}
function toggle(i) {
  if (ids.includes(i) && ids.length===1 && Object.keys(marks).length && !confirm('마지막 메뉴와 장보기 체크 기록을 지울까요?')) return;
  closeUndo();
  ids=ids.includes(i)?ids.filter(v=>v!==i):[...ids,i];
  recipes[i][3].forEach(([name])=>delete marks[name]);
  save(); render();
}
function setMark(name,status) {
  closeUndo();
  const prev=marks[name];
  if(status) marks[name]=status; else delete marks[name];
  save();render();
  undo=()=>{if(prev) marks[name]=prev;else delete marks[name];closeUndo();save();render();};
  $('#undo').innerHTML=name+' · '+({home:'집에 있음',bought:'구매 완료'}[status] || '살 재료')+' <button>실행 취소</button>';
  $('#undo button').onclick=undo;$('#undo').hidden=false;timer=setTimeout(closeUndo,6000);
}
function render() {
  const list=location.hash==='#shopping' && ids.length>0;
  $('#library').hidden=list;$('#shopping').hidden=!list;$('footer').hidden=!ids.length;
  $('#menus').innerHTML=recipes.map(([title,type,pic,items],i)=>`<article><i class="art art-${i}">${icon(pic)}</i><div><small>${type}</small><h2>${title}</h2><p>${items.slice(0,3).map(x=>x[0]).join(' · ')}</p></div><button data-id="${i}" aria-pressed="${ids.includes(i)}" aria-label="${title} 오늘 만들기">${ids.includes(i)?'✓ 선택됨':'+ 오늘 만들기'}</button></article>`).join('');
  $('#action').textContent=list?'장보기 마치기':'오늘 장보기 · 메뉴 '+ids.length+'개 보기';
  if (!list) return;
  $('#selected summary').textContent='선택한 메뉴 '+ids.length+'개';
  $('#selected p').textContent=ids.map(i=>recipes[i][0]).join(' · ');
  const openGroups=new Set([...document.querySelectorAll('[data-group][open]')].map(el=>el.dataset.group));
  const rows=[...collect()];
  $('#groups').innerHTML=['','home','bought'].map((status,i)=>{
    const items=rows.filter(([n])=>(marks[n] || '')===status);
    const title=['살 재료','집에 있음','구매 완료'][i]+' <em>'+items.length+'</em>';
    const body=items.map(([n,entries])=>`<div class="row"><input type="checkbox" aria-label="${n} ${amount(entries)} ${i?'살 재료로 되돌리기':'구매 완료'}" data-mark="${n}" ${i?'checked':''}><details><summary><b>${n}</b><span>${amount(entries)}</span></summary><div class="source">${entries.map(([id,q])=>'<p>'+recipes[id][0]+' · '+n+' '+q+'</p>').join('')}</div></details><button data-home="${n}" aria-label="${n} ${i?'살 재료로 되돌리기':'집에 있음'}">${i?'되돌리기':'집에 있음'}</button></div>`).join('') || '<p class="empty">'+(i?'아직 없어요.':'살 재료가 없어요.')+'</p>';
    return i?`<details class="group" data-group="${status}" ${openGroups.has(status)?'open':''}><summary>${title}</summary>${body}</details>`:'<h2>'+title+'</h2>'+body;
  }).join('');
}
$('#menus').onclick=e=>{const b=e.target.closest('[data-id]');if(b)toggle(Number(b.dataset.id));};
$('#groups').onclick=e=>{const name=e.target.dataset.mark || e.target.dataset.home;if(name)setMark(name,marks[name]?'':e.target.dataset.mark?'bought':'home');};
$('#action').onclick=()=>{
  if(location.hash!=='#shopping'){location.hash='shopping';return;}
  if(!confirm('이번 장보기를 마칠까요? 메뉴 선택과 체크 기록만 지워집니다.'))return;
  closeUndo();ids=[];marks={};save();location.hash='';render();
};
$('#back').onclick=()=>{location.hash='';};
window.onhashchange=()=>{closeUndo();render();window.scrollTo(0,0);};
render();
