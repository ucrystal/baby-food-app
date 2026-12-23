const $ = s => document.querySelector(s);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
let recipes=[], ids=[], marks={}, snapshots={}, undo,timer, version=0;
const key='babyFoodShopping:v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function parse(text){
  return String(text||'').split(/\n|,(?!\d{3}\b)(?![^(]*\))/).map(x=>x.trim()).filter(Boolean).map(line=>{
    const m=line.match(/^(.+?)\s*((?:\d+\/\d+|[½¼¾]|\d+(?:\.\d+)?)(?:\s*[~-]\s*\d+(?:\.\d+)?)?\s*(?:kg|ml|g|개|마리|큰술|작은술|티스푼|스푼|숟가락|꼬집|분|쪽))$/i);
    return m?[m[1].trim(),m[2].replace(/\s/g,'')]:[line];
  });
}
async function loadPlan(){
  let saved,archive;
  if(cloudEnabled){
    if(!cloud){
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm');
      cloud=createClient(projectUrl,publishableKey);
    }
    const {data:{session}}=await cloud.auth.getSession();
    if(!session){location.replace('./index.html');return;}
    ownerId=session.user.id;
    const {data,error}=await cloud.from('recipe_archive').select('recipes,shopping_plan,shopping_revision').eq('user_id',ownerId).single();
    if(error)throw error;
    archive=data.recipes;saved=data.shopping_plan;version=data.shopping_revision;
  }else{
    archive=JSON.parse(localStorage.getItem('babyFoodRecipes:v1')||'[]');
    saved=JSON.parse(localStorage.getItem(key)||'{}');
  }
  recipes=new Map(archive.map(r=>[r.id,[r.title,r.type,'soup',parse(r.ingredients)]]));
  ids=saved.ids||[];snapshots=Object.assign(Object.create(null),saved.snapshots);marks=Object.assign(Object.create(null),saved.marks);
  for(const id of ids)if(!recipes.has(id)&&snapshots[id])recipes.set(id,snapshots[id]);
  $('#notice').textContent=recipes.size?'':'먼저 보관함에 레시피를 등록해 주세요.';
  render();
}
function collect() {
  const rows = new Map();
  for (const id of ids) for (const [name,qty] of snapshots[id][3]) {
    if (!rows.has(name)) rows.set(name,[]);
    rows.get(name).push([id,qty || '수량 미기재']);
  }
  return rows;
}
function amount(entries) {
  const sums = new Map(), parts = [];
  for (const [,raw] of entries) {
    const m = raw.match(/^(½|1\/2|\d+(?:\.\d+)?)(kg|g|ml|개|마리|큰술|작은술|스푼|숟가락|티스푼|꼬집|쪽)$/);
    if (!m) { parts.push(raw); continue; }
    if (!sums.has(m[2])) parts.push({unit:m[2]});
    sums.set(m[2],(sums.get(m[2]) || 0)+(['½','1/2'].includes(m[1])?0.5:Number(m[1])));
  }
  return parts.map(p=>typeof p==='string'?p:(sums.get(p.unit)===0.5?'½':Number(sums.get(p.unit).toFixed(6)))+p.unit).join(' + ');
}
function closeUndo() { clearTimeout(timer); undo=null; $('#undo').hidden=true; }
async function save(){
  document.body.inert=true;
  try{
    const plan={ids,marks,snapshots};
    if(cloudEnabled){
      const {error,data}=await cloud.from('recipe_archive').update({shopping_plan:plan,shopping_revision:version+1}).eq('user_id',ownerId).eq('shopping_revision',version).select('shopping_revision').maybeSingle();
      if(error||!data)throw Error();
      version=data.shopping_revision;
    }else localStorage.setItem(key,JSON.stringify(plan));
    return true;
  }catch{
    alert('저장하지 못했어요. 최신 목록을 다시 불러옵니다.');location.reload();return false;
  }finally{document.body.inert=false;}
}
async function toggle(i) {
  if (ids.includes(i) && ids.length===1 && Object.keys(marks).length && !confirm('마지막 메뉴와 장보기 체크 기록을 지울까요?')) return;
  closeUndo();
  const parts=(snapshots[i]||recipes.get(i))[3];
  if(ids.includes(i))delete snapshots[i];else snapshots[i]=recipes.get(i);
  ids=ids.includes(i)?ids.filter(v=>v!==i):[...ids,i];
  parts.forEach(([name])=>delete marks[name]);
  if(await save()) render();
}
async function setMark(name,status) {
  closeUndo();
  const prev=marks[name];
  if(status) marks[name]=status; else delete marks[name];
  if(!await save())return;render();
  undo=async()=>{if(prev) marks[name]=prev;else delete marks[name];closeUndo();if(!await save())return;render();};
  $('#undo').innerHTML=esc(name)+' · '+({home:'집에 있음',bought:'구매 완료'}[status] || '살 재료')+' <button>실행 취소</button>';
  $('#undo button').onclick=undo;$('#undo').hidden=false;timer=setTimeout(closeUndo,6000);
}
function render() {
  const list=location.hash==='#shopping' && ids.length>0;
  $('#library').hidden=list;$('#shopping').hidden=!list;$('footer').hidden=!ids.length;
  $('#menus').innerHTML=[...recipes].map(([i,[title,type,pic,items]])=>`<article><i class="art art-${type==='간식'?2:type==='반찬'?1:0}">${icon(type==='반찬'?'salad':type==='간식'?'utensils':'soup')}</i><div><small>${esc(type)}</small><h2>${esc(title)}</h2><p>${items.slice(0,3).map(x=>esc(x[0])).join(' · ')}</p></div><button data-id="${esc(i)}" aria-pressed="${ids.includes(i)}" aria-label="${esc(title)} 오늘 만들기">${ids.includes(i)?'✓ 선택됨':'+ 오늘 만들기'}</button></article>`).join('');
  $('#action').textContent=list?'장보기 마치기':'오늘 장보기 · 메뉴 '+ids.length+'개 보기';
  if (!list) return;
  $('#selected summary').textContent='선택한 메뉴 '+ids.length+'개';
  $('#selected p').textContent=ids.map(i=>snapshots[i][0]).join(' · ');
  const openGroups=new Set([...document.querySelectorAll('[data-group][open]')].map(el=>el.dataset.group));
  const rows=[...collect()];
  $('#groups').innerHTML=['','home','bought'].map((status,i)=>{
    const items=rows.filter(([n])=>(marks[n] || '')===status);
    const title=['살 재료','집에 있음','구매 완료'][i]+' <em>'+items.length+'</em>';
    const body=items.map(([n,entries])=>`<div class="row"><input type="checkbox" aria-label="${esc(n)} ${esc(amount(entries))} ${i?'살 재료로 되돌리기':'구매 완료'}" data-mark="${esc(n)}" ${i?'checked':''}><details><summary><b>${esc(n)}</b><span>${esc(amount(entries))}</span></summary><div class="source">${entries.map(([id,q])=>'<p>'+esc(snapshots[id][0])+' · '+esc(n)+' '+esc(q)+'</p>').join('')}</div></details><button data-home="${esc(n)}" aria-label="${esc(n)} ${i?'살 재료로 되돌리기':'집에 있음'}">${i?'되돌리기':'집에 있음'}</button></div>`).join('') || '<p class="empty">'+(i?'아직 없어요.':'살 재료가 없어요.')+'</p>';
    return i?`<details class="group" data-group="${status}" ${openGroups.has(status)?'open':''}><summary>${title}</summary>${body}</details>`:'<h2>'+title+'</h2>'+body;
  }).join('');
}
$('#menus').onclick=e=>{const b=e.target.closest('[data-id]');if(b)toggle(b.dataset.id);};
$('#groups').onclick=e=>{const name=e.target.dataset.mark || e.target.dataset.home;if(name)setMark(name,marks[name]?'':e.target.dataset.mark?'bought':'home');};
$('#action').onclick=async()=>{
  if(location.hash!=='#shopping'){location.hash='shopping';return;}
  if(!confirm('이번 장보기를 마칠까요? 메뉴 선택과 체크 기록만 지워집니다.'))return;
  closeUndo();ids=[];marks={};snapshots={};if(!await save())return;location.hash='';render();
};
$('#back').onclick=()=>{location.hash='';};
window.onhashchange=()=>{closeUndo();render();window.scrollTo(0,0);};
loadPlan().catch(()=>{$('#notice').textContent='목록을 불러오지 못했어요. 새로고침해 주세요.';});
