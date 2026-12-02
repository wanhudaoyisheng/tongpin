
/* ---------- data ---------- */
const HOME_GROUPS=[
  ['华北',['北京','天津','河北','山西','内蒙古']],
  ['东北',['辽宁','吉林','黑龙江']],
  ['华东',['上海','江苏','浙江','安徽','福建','江西','山东']],
  ['华中',['河南','湖北','湖南']],
  ['华南',['广东','广西','海南']],
  ['西南',['重庆','四川','贵州','云南','西藏']],
  ['西北',['陕西','甘肃','青海','宁夏','新疆']],
  ['港澳台',['香港','澳门','台湾']]
];
const HOMES=HOME_GROUPS.reduce((a,g)=>a.concat(g[1]),[]);
const CATS = {
  '兴趣爱好':['摄影','羽毛球','追剧','健身','音乐','阅读','桌游','骑行','动漫','咖啡'],
  '家乡':HOMES,
  '专业':['计算机','经管','中文','设计','医学','法学','外语','心理'],
  '作息':['早睡早起','夜猫子','作息规律','午休党'],
  '想一起做':['吃饭','自习','运动','逛展','看电影','散步','打游戏','图书馆']
};
const GRAD = [
  ['#ff8a65','#ff5e3a'],['#7c9cff','#5b73e8'],['#63c7a6','#37a683'],
  ['#c58cf0','#a463d6'],['#f2a93b','#e08b1e'],['#5ac0d8','#359fb8'],
  ['#ef7f9e','#dd5c80'],['#8bb26f','#6b9450']
];
const USERS = [
  {id:1,name:'林小满',bio:'刚来谁都不认识，想找人一起把食堂吃遍',tags:['摄影','广东','设计','早睡早起','吃饭','逛展']},
  {id:2,name:'陈屿',bio:'夜猫子一枚，找个能一起泡图书馆的搭子',tags:['阅读','浙江','中文','夜猫子','自习','图书馆']},
  {id:3,name:'苏念',bio:'羽毛球缺个搭子，水平不重要，开心就好',tags:['羽毛球','四川','经管','作息规律','运动','吃饭']},
  {id:4,name:'周予安',bio:'想找人一起追剧、吐槽，最好也能一起早起',tags:['追剧','黑龙江','外语','早睡早起','看电影','散步'],},
  {id:5,name:'江晚',bio:'一个人吃饭有点尴尬，找个饭搭子先',tags:['音乐','湖南','医学','午休党','吃饭','散步']},
  {id:6,name:'许知夏',bio:'想找同乡，顺便一起探索校园周边好吃的',tags:['咖啡','福建','法学','作息规律','吃饭','逛展']},
  {id:7,name:'沈星',bio:'二次元，找人一起打游戏、看展都行',tags:['动漫','山东','计算机','夜猫子','打游戏','逛展']},
  {id:8,name:'顾言',bio:'健身打卡中，缺个互相监督的伙伴',tags:['健身','江苏','心理','早睡早起','运动','自习']},
  {id:9,name:'唐梨',bio:'喜欢拍照，想找人周末一起在城市里乱走',tags:['摄影','云南','设计','作息规律','散步','逛展']},
  {id:10,name:'陆沉',bio:'桌游爱好者，周末缺人开局，来就带',tags:['桌游','广东','经管','夜猫子','打游戏','看电影']},
  {id:11,name:'温柚',bio:'想找人一起晨跑，然后美美吃个早饭',tags:['骑行','四川','外语','早睡早起','运动','吃饭']},
  {id:12,name:'季川',bio:'新生一枚，什么都想试试，缺个同行的人',tags:['音乐','吉林','计算机','作息规律','看电影','图书馆']}
];

/* ---------- state ---------- */
const store = {
  get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},
  set(k,v){localStorage.setItem(k,JSON.stringify(v))}
};
let sent = new Set(store.get('tf_sent',[]));
let agreed = new Set(store.get('tf_agreed',[]));
let requests = store.get('tf_requests',{});
let chats = store.get('tf_chats',{});
let selected = new Set(store.get('tf_sel',[]));
let customs = new Set(store.get('tf_custom',[]));
let reqTarget = null;

const REQ_TTL = 7*24*60*60*1000;   // 发出后 7 天不回复自动过期
const REPLY_DELAY = 8000;          // 演示用：对方回应延迟
const reqTimers = {};              // 每个请求的回应定时器
const DEMO = new URLSearchParams(location.search).get('demo')==='1';

// 消息通知：与 toast 分开，独立持久化
let notices = store.get('tf_notices', []);
let incoming = store.get('tf_incoming', {});
if(!Array.isArray(notices)) notices = [];
if(!incoming || typeof incoming!=='object' || Array.isArray(incoming)) incoming = {};
let expandedRid = null, profIncomingRid = null, profileBackTo = null;

let myProfile = store.get('tf_me',null);
let meSel = new Set();
let meCustom = new Set();

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const el = (tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
function avatar(u,size){
  const g=GRAD[(u.id-1)%GRAD.length];
  const a=el('div','avatar',u.name[0]);
  a.style.background=`linear-gradient(135deg,${g[0]},${g[1]})`;
  if(size){a.style.width=a.style.height=size+'px'}
  return a;
}
// 从用户标签里按分类语义取值，不再依赖固定下标
function pick(u,cat){
  const pool=CATS[cat]||[];
  return u.tags.find(t=>pool.includes(t))||u.tags[0]||'';
}
// 标签命中判定：精确相等恒命中；包含匹配要求两边都≥2字，避免单字误命中
function tagHit(t,x){
  return t===x || (t.length>=2 && x.length>=2 && (x.includes(t)||t.includes(x)));
}
function toast(msg){
  const t=$('#toast');
  t.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="#7ce0ad" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>${msg}`;
  t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2600);
}

/* ---------- 消息通知内核 ---------- */
const NOTICE_ICON={incoming:'约',agreed:'✓',expiring:'!',expired:'!'};
function noticeKey(type,uid,reqTime,rid){
  if(type==='incoming')return rid;   // rid 本身已带 in_ 前缀
  const p={agreed:'ag',expiring:'xp',expired:'ex'}[type];
  return p+'_'+uid+'_'+reqTime;
}
// 叶子函数：只落库 + 刷红点，绝不调 render，避免递归
function addNotice(n){
  const id=n.id||noticeKey(n.type,n.uid,n.reqTime,n.rid);
  if(notices.some(x=>x.id===id))return false;
  notices.push(Object.assign({id,ts:Date.now(),read:false,rid:null,actionText:''},n));
  store.set('tf_notices',notices);
  updateNoticeBadge();
  return true;
}
function unreadCount(){return notices.filter(n=>!n.read).length}
function updateNoticeBadge(){
  const b=$('#noticeBadge');if(!b)return;
  const n=unreadCount();
  b.textContent=n>9?'9+':String(n);
  b.classList.toggle('on',n>0);
}
function markAllNoticesRead(){
  let changed=false;
  notices.forEach(n=>{if(!n.read){n.read=true;changed=true}});
  if(changed)store.set('tf_notices',notices);
  updateNoticeBadge();
}
function noticeText(n){
  if(n.type==='incoming')return [`${n.name} 想和你${n.activity}`,'点开看主页和请求内容'];
  if(n.type==='agreed')return [`${n.name}同意了你的请求`,'可以开始聊天了'];
  if(n.type==='expiring')return [`你发给${n.name}的请求将在 24 小时后过期`,'对方还没回应，可以再看看别的人'];
  return [`你发给${n.name}的请求已过期`,'可以重新发起'];
}
function timeAgo(ts){
  const d=Date.now()-ts;
  if(d<60000)return '刚刚';
  if(d<3600000)return Math.floor(d/60000)+' 分钟前';
  if(d<86400000)return Math.floor(d/3600000)+' 小时前';
  return Math.floor(d/86400000)+' 天前';
}
function findUser(uid){return USERS.find(u=>u.id===uid)||null}
function renderNoticeList(){
  const box=$('#noticeList');if(!box)return;
  box.innerHTML='';
  if(!notices.length){box.appendChild(el('div','notice-empty','暂时没有新消息'));return}
  notices.slice().sort((a,b)=>b.ts-a.ts).forEach(n=>{
    const rec=n.rid?incoming[n.rid]:null;
    const handled=!!(rec&&rec.status!=='pending');
    const item=el('div','notice-item '+n.type+(handled?' handled':''));
    item.appendChild(el('div','notice-ico',NOTICE_ICON[n.type]||'!'));
    const body=el('div','notice-body');
    const [title,desc]=noticeText(n);
    body.appendChild(el('div','notice-title',title));
    body.appendChild(el('div','notice-desc',desc));
    body.appendChild(el('div','notice-time',timeAgo(n.ts)));
    if(n.type==='incoming'&&rec){
      item.dataset.act=handled?'':'detail';
      item.dataset.rid=n.rid;
      if(expandedRid===n.rid){
        const det=el('div','notice-detail');
        det.appendChild(el('div','k','想一起做的事'));
        det.appendChild(el('div','v',n.activity));
        det.appendChild(el('div','k','TA 说'));
        det.appendChild(el('div','v',n.msg));
        if(!handled){
          const acts=el('div','notice-acts');
          const bp=el('button','btn ghost','看主页');bp.dataset.act='profile';bp.dataset.rid=n.rid;
          const ba=el('button','btn primary','同意');ba.dataset.act='agree';ba.dataset.rid=n.rid;
          const bi=el('button','btn ghost','忽略');bi.dataset.act='ignore';bi.dataset.rid=n.rid;
          [bp,ba,bi].forEach(x=>acts.appendChild(x));
          det.appendChild(acts);
        }
        body.appendChild(det);
      }
      if(handled)body.appendChild(el('div','notice-done',n.actionText||'已处理'));
    }
    item.appendChild(body);
    box.appendChild(item);
  });
}
function openNotices(){
  markAllNoticesRead();       // 打开即全部已读
  renderNoticeList();
  document.body.classList.add('modal-open');
  $('#noticeOverlay').classList.add('show');
}
function closeNotices(){
  $('#noticeOverlay').classList.remove('show');
  document.body.classList.remove('modal-open');
}
function refreshNoticesIfOpen(){
  if($('#noticeOverlay')?.classList.contains('show')){
    markAllNoticesRead();
    renderNoticeList();
  }
}

/* ---------- filters ---------- */
// 家乡：34 个省级行政区，按七大区 + 港澳台分组，只能选一个
function homeSelect(value,onChange){
  const box=el('div','chips');
  const sel=document.createElement('select');
  sel.className='home-sel';
  const none=document.createElement('option');none.value='';none.textContent='不限';sel.appendChild(none);
  HOME_GROUPS.forEach(([g,items])=>{
    const og=document.createElement('optgroup');og.label=g;
    items.forEach(t=>{const o=document.createElement('option');o.value=t;o.textContent=t;og.appendChild(o)});
    sel.appendChild(og);
  });
  sel.value=HOMES.includes(value)?value:'';
  sel.onchange=()=>onChange(sel.value);
  box.appendChild(sel);
  return box;
}
function buildFilters(){
  const box=$('#filterRows');box.innerHTML='';
  for(const [cat,items] of Object.entries(CATS)){
    const row=el('div','frow');
    row.appendChild(el('div','label',cat));
    if(cat==='家乡'){
      const cur=HOMES.find(t=>selected.has(t))||'';
      row.appendChild(homeSelect(cur,v=>{
        HOMES.forEach(t=>selected.delete(t));
        if(v)selected.add(v);
        store.set('tf_sel',[...selected]);buildFilters();render();
      }));
      box.appendChild(row);continue;
    }
    const chips=el('div','chips');
    items.forEach(t=>{
      const c=el('button','chip'+(selected.has(t)?' on':''),t);
      c.onclick=()=>{selected.has(t)?selected.delete(t):selected.add(t);store.set('tf_sel',[...selected]);buildFilters();render()};
      chips.appendChild(c);
    });
    row.appendChild(chips);box.appendChild(row);
  }
}
function renderCustoms(){
  const box=$('#customTags');box.innerHTML='';
  customs.forEach(t=>{
    const tag=el('span','tagx',`${t}<b>×</b>`);
    tag.querySelector('b').onclick=()=>{customs.delete(t);store.set('tf_custom',[...customs]);renderCustoms();render()};
    box.appendChild(tag);
  });
}
function addCustom(){
  const inp=$('#customInput'),v=inp.value.trim();
  if(!v)return;
  customs.add(v);inp.value='';store.set('tf_custom',[...customs]);renderCustoms();render();
}

/* ---------- results ---------- */
function matchScore(u){
  // 只按用户自己勾选的目标标签匹配；个人资料里的标签不参与，改了资料不会改变推荐结果
  const want=[...selected,...customs];
  if(!want.length)return 1;
  let n=0;
  want.forEach(t=>{
    if(u.tags.some(x=>tagHit(t,x))) n++;
    else if(t.length>=2 && u.bio.includes(t)) n++;
  });
  return n;
}
function render(){
  settleRequests();
  scanExpiring();
  const list=USERS.map(u=>({u,s:matchScore(u)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
  $('#count').textContent=list.length;
  const grid=$('#grid');grid.innerHTML='';
  if(!list.length){
    grid.appendChild(el('div','card','<div class="bio" style="text-align:center;padding:30px 0">没有符合条件的搭子，去掉几个标签试试</div>'));
    if(DEMO)drawDemo();
    refreshNoticesIfOpen();
    return;
  }
  list.forEach(({u,s},i)=>{
    const card=el('div','card');card.style.animationDelay=(i*35)+'ms';
    const top=el('div','top');top.appendChild(avatar(u));
    const who=el('div','who',`<h3>${u.name}</h3><div class="meta">${pick(u,'家乡')} · ${pick(u,'专业')} · ${pick(u,'作息')}</div>`);
    top.appendChild(who);card.appendChild(top);
    card.appendChild(el('div','bio',u.bio));
    const tags=el('div','tags');
    const hitAll=[...selected,...customs];
    u.tags.forEach(t=>{
      const hit=hitAll.some(x=>tagHit(t,x));
      tags.appendChild(el('span',hit?'hit':'',t));
    });
    card.appendChild(tags);
    const req=requests[u.id];
    const foot=el('div','foot');
    const b=el('button');
    if(agreed.has(u.id)){
      b.className='btn chat';b.textContent='去聊天';b.onclick=()=>openChat(u);
      foot.appendChild(b);
    }else if(req&&req.status==='pending'){
      // 已发出、等对方回应：可随时撤回，不需理由
      b.className='btn wait';b.textContent='等待回应…';b.disabled=true;foot.appendChild(b);
      const w=el('button','btn withdraw','撤回');
      w.title='撤回后可以重新发起，不需说明理由';
      w.onclick=()=>withdrawReq(u.id);
      foot.appendChild(w);
    }else if(req&&req.status==='expired'){
      card.appendChild(el('div','cnote','过去 7 天没有回复，请求已过期'));
      b.className='btn primary';b.textContent='重新发起';b.onclick=()=>openReq(u);
      foot.appendChild(b);
    }else{
      b.className='btn primary';b.textContent='打个招呼';b.onclick=()=>openReq(u);
      foot.appendChild(b);
    }
    card.appendChild(foot);
    card.onclick=e=>{if(e.target.closest('.foot'))return;openProfile(u)};
    grid.appendChild(card);
  });
  if(DEMO)drawDemo();
  refreshNoticesIfOpen();
}

/* ---------- request flow ---------- */
function openReq(u){
  reqTarget=u;
  $('#reqTo').textContent=`发给 ${u.name}（${pick(u,'家乡')} · ${pick(u,'专业')}）`;
  const hit=[...selected,...customs];
  // 请求流程里也能看到对方的简介和标签，作为要不要发出去的判断依据
  const box=$('#reqProf');box.innerHTML='';
  box.appendChild(el('div','rp-bio',u.bio));
  box.appendChild(el('div','rp-sec','TA 的标签'));
  const pt=el('div','rp-tags');
  u.tags.forEach(t=>pt.appendChild(el('span',hit.some(x=>tagHit(t,x))?'hit':'',t)));
  box.appendChild(pt);
  const common=u.tags.find(t=>hit.some(x=>tagHit(t,x)))||pick(u,'想一起做');
  $('#reqActivity').value='一起'+common;
  $('#reqMsg').value=`嗨 ${u.name}，看到我们都喜欢${common}，要不要一起？`;
  $('#reqOverlay').classList.add('show');
}
function closeReq(){$('#reqOverlay').classList.remove('show')}

// 超时结算：还在等回应、且已过 7 天 → 过期
function settleRequests(){
  let changed=false;
  for(const [id,r] of Object.entries(requests)){
    if(!r||r.status!=='pending')continue;
    if(Date.now()-r.time>=REQ_TTL){
      r.status='expired';changed=true;
      if(reqTimers[id]){clearTimeout(reqTimers[id]);delete reqTimers[id]}
      const u=findUser(Number(id));
      if(u)addNotice({type:'expired',uid:u.id,name:u.name,activity:r.activity,msg:r.msg,reqTime:r.time});
    }
  }
  if(changed)store.set('tf_requests',requests);
  return changed;
}
// 第 6 天（到期前 24 小时）提醒一次；已过期的不再提醒
function scanExpiring(){
  const soon=REQ_TTL-24*60*60*1000, now=Date.now();
  for(const [id,r] of Object.entries(requests)){
    if(!r||r.status!=='pending')continue;
    const age=now-r.time;
    if(age<soon||age>=REQ_TTL)continue;
    const u=findUser(Number(id));
    if(u)addNotice({type:'expiring',uid:u.id,name:u.name,activity:r.activity,msg:r.msg,reqTime:r.time});
  }
}
// 撤回：随时可撤，不填理由
function withdrawReq(id){
  if(reqTimers[id]){clearTimeout(reqTimers[id]);delete reqTimers[id]}
  delete requests[id];store.set('tf_requests',requests);
  sent.delete(id);store.set('tf_sent',[...sent]);
  render();toast('已撤回，可以重新发起');
}
function sendReq(){
  if(!reqTarget)return;
  const u=reqTarget, id=u.id;
  const activity=$('#reqActivity').value.trim()||'一起'+pick(u,'想一起做');
  const msg=$('#reqMsg').value.trim()||`嗨 ${u.name}，要不要一起？`;
  if(reqTimers[id]){clearTimeout(reqTimers[id]);delete reqTimers[id]}
  // 用户真实输入进入数据模型；过期后重新发起就是覆盖旧记录
  requests[id]={activity,msg,time:Date.now(),status:'pending'};
  store.set('tf_requests',requests);
  sent.add(id);store.set('tf_sent',[...sent]);
  closeReq();render();toast('邀请已发出，等待对方回应');
  reqTimers[id]=setTimeout(()=>{
    delete reqTimers[id];
    const r=requests[id];
    if(!r||r.status!=='pending')return;   // 已撤回 / 已过期，不再回应
    if(Date.now()-r.time>=REQ_TTL){
      r.status='expired';store.set('tf_requests',requests);
      addNotice({type:'expired',uid:id,name:u.name,activity:r.activity,msg:r.msg,reqTime:r.time});
      render();return;
    }
    // 少数情况未回应，可再次发起
    if(Math.random()<0.15){
      r.status='declined';store.set('tf_requests',requests);
      render();toast(`${u.name} 暂时没回应，可以再打个招呼`);
      return;
    }
    r.status='agreed';
    agreed.add(id);store.set('tf_agreed',[...agreed]);store.set('tf_requests',requests);
    // 聊天首条就是用户刚才填的开场白
    chats[id]=[{from:'me',text:msg,t:now()},{from:'them',text:'好呀，很高兴认识你！这周末有空吗？',t:now()}];
    store.set('tf_chats',chats);
    addNotice({type:'agreed',uid:id,name:u.name,activity,msg,reqTime:r.time});
    render();toast(`${u.name} 同意了，可以开始聊天啦`);
  },REPLY_DELAY);
}

/* ---------- chat ---------- */
const REPLY_POOL={
  ask:['这个我也想问，你怎么想到？','你是说哪方面？','哈哈我不确定，你觉得呢？'],
  time:['我这周都可以，你定时间','周中晚上行吗？','周末我有空，到时候约'],
  general:['好呀，没问题！','我也这么想，那说定了～','听起来不错，一起去！','哈哈，居然同好','到时候联系，先加个标记','可以呀，见到真人啦'],
  emoji:['👍','😄','🎉','哈哈，收到！']
};
const EMOJIS=['😀','😄','😂','🤣','😊','😍','🥰','😘',
  '😎','🤔','😅','😭','🥹','😱','😴','🤗',
  '👍','👏','🙌','🤝','🙏','💪','🎉','❤️',
  '🔥','✨','☕','🍚','📚','🏃','🌙','🐶'];
function buildEmoji(){
  const g=$('#emojiGrid');if(!g)return;
  EMOJIS.forEach(e=>{const b=el('button','',e);b.type='button';b.dataset.emoji=e;b.title=e;g.appendChild(b)});
}
function toggleEmoji(force){
  const p=$('#emojiPanel'),btn=$('#emojiBtn');if(!p)return;
  const show=force===undefined?!p.classList.contains('show'):force;
  p.classList.toggle('show',show);btn.classList.toggle('on',show);
}
function insertEmoji(btn){
  const inp=$('#chatText');
  const s=inp.selectionStart??inp.value.length,t=inp.selectionEnd??s;
  inp.value=inp.value.slice(0,s)+btn.dataset.emoji+inp.value.slice(t);
  const pos=s+btn.dataset.emoji.length;
  inp.setSelectionRange(pos,pos);inp.focus();
}
// 纯表情（不超过 8 个）当贴纸放大显示
function isStickerText(t){
  const s=(t||'').trim();
  if(!s||[...s].length>8)return false;
  return /^[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\s]+$/u.test(s);
}
function autoReply(text){
  if(isStickerText(text))return REPLY_POOL.emoji[Math.floor(Math.random()*REPLY_POOL.emoji.length)];
  let pool=REPLY_POOL.general;
  if(/[?？]/.test(text))pool=REPLY_POOL.ask;
  else if(/周|点|时候|时间|明天|下午|晚上/.test(text))pool=REPLY_POOL.time;
  return pool[Math.floor(Math.random()*pool.length)];
}
function now(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
let chatUser=null;
function openChat(u){
  chatUser=u;
  $('#chatName').textContent=u.name;
  const a=$('#chatAvatar');a.textContent=u.name[0];
  const g=GRAD[(u.id-1)%GRAD.length];a.style.background=`linear-gradient(135deg,${g[0]},${g[1]})`;
  const act=requests[u.id]?.activity;
  $('#chatAct').textContent=act?'约：'+act:'';
  toggleEmoji(false);
  drawChat();$('#drawer').classList.add('open');$('#drawerMask').classList.add('show');
}
function closeChat(){
  toggleEmoji(false);
  $('#drawer').classList.remove('open');$('#drawerMask').classList.remove('show');
}
function drawChat(){
  const body=$('#chatBody');body.innerHTML='';
  (chats[chatUser.id]||[]).forEach(m=>{
    const row=el('div','msg '+m.from+(isStickerText(m.text)?' sticker':''));
    const txt=document.createElement('div');txt.textContent=m.text;   // 用户输入按纯文本渲染
    row.appendChild(txt);row.appendChild(el('div','t',m.t));
    body.appendChild(row);
  });
  body.scrollTop=body.scrollHeight;
}
function sendChat(){
  const inp=$('#chatText'),v=inp.value.trim();if(!v)return;
  const id=chatUser.id;
  chats[id]=chats[id]||[];
  chats[id].push({from:'me',text:v,t:now()});store.set('tf_chats',chats);
  inp.value='';drawChat();
  setTimeout(()=>{
    const r=autoReply(v);
    chats[id].push({from:'them',text:r,t:now()});store.set('tf_chats',chats);
    if(chatUser&&chatUser.id===id)drawChat();
  },700);
}

/* ---------- 他人主页 ---------- */
let profUser=null;
function openProfile(u,incomingRid=null){
  profUser=u;
  // 每次打开都重置，避免普通主页残留「同意并聊天」
  profIncomingRid=(incomingRid&&incoming[incomingRid]?.status==='pending')?incomingRid:null;
  if(!profIncomingRid)profileBackTo=null;
  const a=$('#profAva');
  a.textContent=u.name[0];
  const g=GRAD[(u.id-1)%GRAD.length];
  a.style.background=`linear-gradient(135deg,${g[0]},${g[1]})`;
  $('#profName').textContent=u.name;
  $('#profMeta').textContent=`${pick(u,'家乡')} · ${pick(u,'专业')} · ${pick(u,'作息')}`;
  $('#profBio').textContent=u.bio;
  const hitAll=[...selected,...customs];
  const box=$('#profTags');box.innerHTML='';
  u.tags.forEach(t=>box.appendChild(el('span',hitAll.some(x=>tagHit(t,x))?'hit':'',t)));
  const btn=$('#profReq');
  if(profIncomingRid){
    const rec=incoming[profIncomingRid];
    $('#profReqBox').style.display='';
    $('#profReqAct').textContent=rec.activity;
    $('#profReqMsg').textContent=rec.msg;
    btn.style.display='none';$('#profIgnore').style.display='';$('#profAgree').style.display='';
  }else{
    btn.style.display='';$('#profIgnore').style.display='none';$('#profAgree').style.display='none';
    $('#profReqBox').style.display='none';
    if(agreed.has(u.id)){btn.className='btn chat';btn.textContent='去聊天';btn.disabled=false}
    else if(requests[u.id]?.status==='pending'){btn.className='btn wait';btn.textContent='已发出，等待回应';btn.disabled=true}
    else{btn.className='btn primary';btn.textContent='打个招呼';btn.disabled=false}
  }
  $('#profOverlay').classList.add('show');
}
function closeProfile(){
  $('#profOverlay').classList.remove('show');
  if(profileBackTo==='notice'){
    profileBackTo=null;
    renderNoticeList();
    $('#noticeOverlay').classList.add('show');
    document.body.classList.add('modal-open');
  }
}
function profileAction(){
  const u=profUser;if(!u)return;
  if(profIncomingRid){handleIncoming(profIncomingRid,'agree');return}
  if(agreed.has(u.id)){closeProfile();openChat(u);return}
  if(requests[u.id]?.status==='pending')return;
  closeProfile();openReq(u);
}

/* ---------- 收到的搭子请求 ---------- */
function noticeClick(e){
  const t=e.target.closest('[data-act]');if(!t)return;
  const act=t.dataset.act,rid=t.dataset.rid;
  if(act==='detail'){expandedRid=expandedRid===rid?null:rid;renderNoticeList()}
  else if(act==='profile'){
    const rec=incoming[rid];if(!rec)return;
    const u=findUser(rec.fromUid);if(!u)return;
    profileBackTo='notice';closeNotices();openProfile(u,rid);
  }
  else if(act==='agree')handleIncoming(rid,'agree');
  else if(act==='ignore')handleIncoming(rid,'ignore');
}
function handleIncoming(rid,action){
  const rec=incoming[rid];if(!rec||rec.status!=='pending')return;
  const u=findUser(rec.fromUid);if(!u)return;
  if(action==='ignore'){
    rec.status='ignored';store.set('tf_incoming',incoming);
    const n=notices.find(x=>x.id===rid);if(n){n.actionText='已忽略';store.set('tf_notices',notices)}
    expandedRid=null;renderNoticeList();drawDemo();toast(`已忽略 ${u.name} 的请求`);
    return;
  }
  rec.status='agreed';store.set('tf_incoming',incoming);
  agreed.add(u.id);store.set('tf_agreed',[...agreed]);
  requests[u.id]={activity:rec.activity,msg:rec.msg,time:rec.time,status:'agreed'};
  store.set('tf_requests',requests);
  chats[u.id]=[{from:'me',text:rec.msg,t:now()},{from:'them',text:'好呀，很高兴认识你！这周末有空吗？',t:now()}];
  store.set('tf_chats',chats);
  const n=notices.find(x=>x.id===rid);if(n){n.actionText='已同意';store.set('tf_notices',notices)}
  expandedRid=null;profIncomingRid=null;profileBackTo=null;
  closeNotices();closeProfile();render();openChat(u);toast(`已同意 ${u.name} 的请求`);
}

/* ---------- 产品建议 ---------- */
function openFb(){
  $('#fbForm').style.display='';$('#fbDone').style.display='none';
  $('#fbText').value='';$('#fbCount').textContent='0 / 300';
  $('#fbOverlay').classList.add('show');
  setTimeout(()=>$('#fbText').focus(),60);
}
function closeFb(){$('#fbOverlay').classList.remove('show')}
function submitFb(){
  const t=$('#fbText').value.replace(/\s+/g,' ').trim();
  if(t.length<4){toast('再多写几个字');$('#fbText').focus();return}
  const list=store.get('tf_feedback',[]);
  list.push({text:t,ts:Date.now()});
  store.set('tf_feedback',list);
  $('#fbForm').style.display='none';$('#fbDone').style.display='';
}

/* ---------- 演示浮层（只在 ?demo=1 时出现） ---------- */
function buildDemo(){
  if(!DEMO)return;
  const p=el('div','demo-panel');p.id='demoPanel';
  p.appendChild(el('div','demo-h','演示控制'));
  p.appendChild(el('div','demo-s','仅本地演示用，正常访问不显示'));
  p.appendChild(el('div','demo-list'));
  document.body.appendChild(p);
  drawDemo();
}
function demoInjectIncoming(){
  const busy=new Set([...Object.keys(requests).map(Number),...agreed]);
  Object.values(incoming).forEach(rec=>{if(rec.status==='pending')busy.add(rec.fromUid)});
  const pool=USERS.filter(u=>!busy.has(u.id));
  if(!pool.length){toast('演示用户都试过了，先撤回或忽略一条');return}
  const u=pool[Math.floor(Math.random()*pool.length)];
  const rid='in_'+u.id+'_'+Date.now();
  const act='一起'+pick(u,'想一起做');
  const hobby=pick(u,'兴趣爱好');
  const msg=`嗨，看到我们都喜欢${hobby}，要不要一起？`;
  incoming[rid]={rid,fromUid:u.id,activity:act,msg,time:Date.now(),status:'pending'};
  store.set('tf_incoming',incoming);
  addNotice({type:'incoming',uid:u.id,name:u.name,activity:act,msg,reqTime:Date.now(),rid});
  drawDemo();toast(`${u.name} 向你发来一条请求`);
}
function drawDemo(){
  if(!DEMO)return;
  const p=$('#demoPanel');if(!p)return;
  const list=p.querySelector('.demo-list');list.innerHTML='';
  const irow=el('div','demo-row');
  irow.appendChild(el('span','demo-name','收到请求'));
  const ib=el('button','demo-b','注入一条');ib.onclick=demoInjectIncoming;
  irow.appendChild(ib);list.appendChild(irow);
  const pend=USERS.filter(u=>requests[u.id]?.status==='pending');
  if(!pend.length){list.appendChild(el('div','demo-empty','没有等待中的请求，先发一个'));return}
  pend.forEach(u=>{
    const r=requests[u.id];
    const days=Math.floor((Date.now()-r.time)/86400000);
    const row=el('div','demo-row');
    row.appendChild(el('span','demo-name',`${u.name} · ${days} 天`));
    const acts=el('div','demo-acts');
    const b6=el('button','demo-b','推到第 6 天');
    b6.onclick=()=>{
      r.time=Date.now()-(REQ_TTL-24*60*60*1000)-60000;
      store.set('tf_requests',requests);
      scanExpiring();render();toast('已推到第 6 天');
    };
    const b7=el('button','demo-b','推到 7 天前');
    b7.onclick=()=>{
      r.time=Date.now()-REQ_TTL-60000;
      store.set('tf_requests',requests);
      settleRequests();render();toast('已按 7 天前结算');
    };
    acts.appendChild(b6);acts.appendChild(b7);row.appendChild(acts);list.appendChild(row);
  });
}

/* ---------- my profile ---------- */
function renderMe(){
  if(myProfile && (myProfile.name||(myProfile.tags&&myProfile.tags.length))){
    $('#meAva').textContent=myProfile.name?myProfile.name[0]:'我';
    $('#meTitle').textContent=myProfile.name||'我';
    $('#meDesc').textContent=myProfile.bio||'已完善资料，去找到同频的人吧';
    const box=$('#meTags');box.innerHTML='';
    (myProfile.tags||[]).forEach(t=>box.appendChild(el('span','',t)));
  }else{
    $('#meAva').textContent='我';
    $('#meTitle').textContent='先完善你的资料';
    $('#meDesc').textContent='填上你的标签，别人才找得到同频的你';
    $('#meTags').innerHTML='';
  }
}
function buildMeRows(){
  const box=$('#meRows');box.innerHTML='';
  for(const [cat,items] of Object.entries(CATS)){
    const row=el('div','me-tag-row');
    row.appendChild(el('div','lab',cat));
    if(cat==='家乡'){
      const cur=HOMES.find(t=>meSel.has(t))||'';
      row.appendChild(homeSelect(cur,v=>{
        HOMES.forEach(t=>meSel.delete(t));
        if(v)meSel.add(v);
      }));
      box.appendChild(row);continue;
    }
    const chips=el('div','chips');
    items.forEach(t=>{
      const c=el('button','chip'+(meSel.has(t)?' on':''),t);
      c.onclick=()=>{meSel.has(t)?meSel.delete(t):meSel.add(t);buildMeRows()};
      chips.appendChild(c);
    });
    row.appendChild(chips);box.appendChild(row);
  }
}
function renderMeCustoms(){
  const box=$('#meCustomTags');box.innerHTML='';
  meCustom.forEach(t=>{
    const tag=el('span','tagx',`${t}<b>×</b>`);
    tag.querySelector('b').onclick=()=>{meCustom.delete(t);renderMeCustoms()};
    box.appendChild(tag);
  });
}
function addMeCustom(){
  const inp=$('#meCustomInput'),v=inp.value.trim();if(!v)return;
  meCustom.add(v);inp.value='';renderMeCustoms();
}
function openMe(){
  meSel=new Set(myProfile?.tags||[]);
  meCustom=new Set(myProfile?.custom||[]);
  $('#meName').value=myProfile?.name||'';
  $('#meBio').value=myProfile?.bio||'';
  buildMeRows();renderMeCustoms();
  $('#meOverlay').classList.add('show');
}
function saveMe(){
  myProfile={name:$('#meName').value.trim(),bio:$('#meBio').value.trim(),tags:[...meSel],custom:[...meCustom]};
  store.set('tf_me',myProfile);
  $('#meOverlay').classList.remove('show');
  renderMe();render();toast('资料已保存');
}

/* ---------- 我也一样 ---------- */
// 题库：o 为两个选项文案（按题目句式定制），p 为第一个选项的占比
const Q_BANK=[
  // 学业
  {id:'a1',q:'你上课会走神吗？',o:['会','不会'],p:73},
  {id:'a2',q:'你会拖到截止日期前才开始写作业吗？',o:['会','不会'],p:68},
  {id:'a3',q:'你会因为听不懂课，又不好意思问而发愁吗？',o:['会','不会'],p:64},
  {id:'a4',q:'你上完课会发现自己没记住多少内容吗？',o:['会','不会'],p:71},
  {id:'a5',q:'你会因为周围同学看起来很努力，而觉得自己不够努力吗？',o:['会','不会'],p:76},
  {id:'a6',q:'你会临近考试才开始复习吗？',o:['会','不会'],p:67},
  {id:'a7',q:'你会觉得大学课程比想象中难吗？',o:['会','不会'],p:69},
  {id:'a8',q:'你会打开学习资料，却忍不住先刷会儿手机吗？',o:['会','不会'],p:78},
  // 人际
  {id:'b1',q:'你在担心和舍友的关系吗？',o:['在','不在'],p:57},
  {id:'b2',q:'你会因为怕尴尬，而不敢主动和同学说话吗？',o:['会','不会'],p:62},
  {id:'b3',q:'你会担心自己在班里没什么朋友吗？',o:['会','不会'],p:66},
  {id:'b4',q:'你会因为不想扫兴，答应其实不太想参加的活动吗？',o:['会','不会'],p:59},
  {id:'b5',q:'你会觉得和高中朋友渐渐没那么多话聊了吗？',o:['会','不会'],p:63},
  {id:'b6',q:'你会在人多的场合不知道该说什么吗？',o:['会','不会'],p:65},
  // 未来与规划
  {id:'c1',q:'你在焦虑保研吗？',o:['在','不在'],p:54},
  {id:'c2',q:'你会担心自己绩点不够好吗？',o:['会','不会'],p:72},
  {id:'c3',q:'你会焦虑以后找不到工作吗？',o:['会','不会'],p:70},
  {id:'c4',q:'你会觉得别人已经开始规划未来，自己还没头绪吗？',o:['会','不会'],p:74},
  {id:'c5',q:'你会担心自己参加的活动太少、简历没东西可写吗？',o:['会','不会'],p:61},
  // 生活状态
  {id:'d1',q:'你会担心大学生活过得不够“充实”吗？',o:['会','不会'],p:68},
  {id:'d2',q:'你受到熬夜的困扰吗？',o:['有','没有'],p:77},
  {id:'d3',q:'最近你有在刷视频上浪费时间吗？',o:['有','没有'],p:74},
  {id:'d4',q:'你会躺下之后还要刷很久手机才睡吗？',o:['会','不会'],p:71},
  {id:'d5',q:'你会早上醒了，但在床上赖很久吗？',o:['会','不会'],p:69},
  {id:'d6',q:'你会因为消息太多而不想点开微信吗？',o:['会','不会'],p:56},
  {id:'d7',q:'你会反复打开手机，却想不起来自己本来要干什么吗？',o:['会','不会'],p:66},
  // 适应与情绪
  {id:'e1',q:'你会想家吗？',o:['会','不会'],p:79},
  {id:'e2',q:'你会觉得大学生活和自己想象的不太一样吗？',o:['会','不会'],p:75},
  {id:'e3',q:'你会不知道周末该干什么吗？',o:['会','不会'],p:58},
  {id:'e4',q:'你会觉得身边的人好像都适应得比自己快吗？',o:['会','不会'],p:72},
  {id:'e5',q:'你会觉得自己还没有找到在大学里的位置吗？',o:['会','不会'],p:67}
];

let ii=Object.assign({unlocked:false,cur:null,seen:[]},store.get('tf_ii',null));
let iiCompose=false;

function randOf(a){return a[Math.floor(Math.random()*a.length)]}
function allQs(){return Q_BANK.concat(store.get('tf_ii_qs',[]))}
function saveII(){store.set('tf_ii',ii)}
function findQ(id){return allQs().find(x=>x.id===id)}
function hashStr(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return h}
// 自建题的比例：同一句话永远得到同一个值，且避开 50% 附近
function customP(s){
  let p=34+Math.abs(hashStr(s))%32;
  if(p>=46&&p<=54)p+=9;
  return p;
}

// 抽一题：排除已答过、已跳过的，也排除当前这题
function nextQ(){
  const all=allQs();
  let pool=all.filter(x=>!ii.seen.includes(x.id)&&x.id!==(ii.cur&&ii.cur.qid));
  if(!pool.length){
    ii.seen=ii.cur?[ii.cur.qid]:[];
    pool=all.filter(x=>x.id!==(ii.cur&&ii.cur.qid));
    if(!pool.length)pool=all.slice();
    toast('题库转了一圈，从头再来');
  }
  ii.cur={qid:randOf(pool).id,pick:null,ts:Date.now()};
  iiCompose=false;saveII();renderII();
}
function ensureII(){
  if(ii.unlocked&&ii.cur&&ii.cur.pick!=null&&findQ(ii.cur.qid))return;
  nextQ();
}

function iiLink(text,act,cls){
  const b=el('button','ii-link'+(cls?' '+cls:''),text);b.dataset.act=act;return b;
}
function renderII(){
  const box=$('#iiBox');if(!box)return;
  const q=ii.cur&&findQ(ii.cur.qid);
  if(!q){box.innerHTML='';return}
  box.innerHTML='';
  if(iiCompose){renderCompose(box);return}
  box.appendChild(el('div','ii-q',q.q));
  const pick=ii.cur.pick;
  if(pick==null){
    const opts=el('div','ii-opts');
    q.o.forEach((label,i)=>{
      const b=el('button','ii-opt',label);
      b.dataset.act='answer';b.dataset.i=i;
      opts.appendChild(b);
    });
    box.appendChild(opts);
    const foot=el('div','ii-foot');
    foot.appendChild(iiLink('换一题','skip'));
    foot.appendChild(iiLink('我想问一个','new','acc'));
    box.appendChild(foot);
    return;
  }
  const mine=pick===0?q.p:100-q.p;
  const main=el('div','ii-main');
  main.appendChild(el('b','',mine+'%'));
  main.appendChild(el('span','','的人和你选了一样的答案'));
  box.appendChild(main);
  box.appendChild(el('div','ii-sub',`你选了「${q.o[pick]}」，另外 ${100-mine}% 选了「${q.o[1-pick]}」`));
  const bar=el('div','ii-bar'),fill=el('i');
  fill.style.width=mine+'%';
  bar.appendChild(fill);box.appendChild(bar);
  const foot=el('div','ii-foot');
  foot.appendChild(iiLink('再抽一题','again'));
  foot.appendChild(iiLink('我想问一个','new','acc'));
  box.appendChild(foot);
}
function renderCompose(box){
  const form=el('div','ii-form');
  const inp=document.createElement('input');
  inp.id='iiInput';inp.type='text';inp.maxLength=30;inp.autocomplete='off';
  inp.placeholder='写一个你也在意的问题，如：你会一个人去食堂吗？';
  form.appendChild(inp);
  form.appendChild(el('div','ii-hint','一句话就够，会加进题库'));
  const foot=el('div','ii-foot');
  foot.appendChild(iiLink('算了','cancel'));
  const add=el('button','ii-link acc','加进题库');add.dataset.act='save';
  foot.appendChild(add);form.appendChild(foot);box.appendChild(form);
  inp.focus();
}
function answerII(i){
  if(!ii.cur||ii.cur.pick!=null)return;
  ii.cur.pick=i;ii.unlocked=true;
  if(!ii.seen.includes(ii.cur.qid))ii.seen.push(ii.cur.qid);
  saveII();renderII();
}
function skipII(){
  if(!ii.cur)return;
  if(!ii.seen.includes(ii.cur.qid))ii.seen.push(ii.cur.qid);
  saveII();nextQ();
}
function addII(){
  const inp=$('#iiInput');if(!inp)return;
  let v=inp.value.replace(/\s+/g,' ').trim();
  if(v.length<4){toast('再多写几个字');inp.focus();return}
  if(v.length>30)v=v.slice(0,30);
  if(!/[？?]$/.test(v))v+='？';
  if(allQs().some(x=>x.q===v)){toast('这个问题已经在题库里了');return}
  const list=store.get('tf_ii_qs',[]);
  const nq={id:'u'+Date.now(),q:v,o:['会','不会'],p:customP(v),ts:Date.now()};
  list.push(nq);store.set('tf_ii_qs',list);
  ii.cur={qid:nq.id,pick:null,ts:Date.now()};
  iiCompose=false;saveII();renderII();toast('已加进题库，先答一题');
}

/* ---------- events ---------- */
$('#customAdd').onclick=addCustom;
$('#customInput').addEventListener('keydown',e=>{if(e.key==='Enter')addCustom()});
$('#clearAll').onclick=()=>{selected.clear();customs.clear();store.set('tf_sel',[]);store.set('tf_custom',[]);buildFilters();renderCustoms();render()};
$('#reqCancel').onclick=closeReq;
$('#reqSend').onclick=sendReq;
$('#reqOverlay').onclick=e=>{if(e.target.id==='reqOverlay')closeReq()};
$('#chatClose').onclick=closeChat;
$('#drawerMask').onclick=closeChat;
$('#chatQuit').onclick=()=>{closeChat();toast('已退出对话')};
$('#chatReport').onclick=()=>toast('已记录，我们会处理');
$('#chatSend').onclick=sendChat;
$('#chatText').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});
$('#emojiBtn').onclick=()=>toggleEmoji();
$('#emojiGrid').onclick=e=>{const b=e.target.closest('button[data-emoji]');if(b)insertEmoji(b)};
document.addEventListener('click',e=>{if(!e.target.closest('.emoji-wrap'))toggleEmoji(false)});

$('#meEdit').onclick=openMe;
$('.nav-me').onclick=openMe;
$('#meCancel').onclick=()=>$('#meOverlay').classList.remove('show');
$('#meSave').onclick=saveMe;
$('#meOverlay').onclick=e=>{if(e.target.id==='meOverlay')$('#meOverlay').classList.remove('show')};
$('#meCustomInput').addEventListener('keydown',e=>{if(e.key==='Enter')addMeCustom()});

$('#profClose').onclick=closeProfile;
$('#profReq').onclick=profileAction;
$('#profIgnore').onclick=()=>{if(profIncomingRid)handleIncoming(profIncomingRid,'ignore')};
$('#profAgree').onclick=()=>{if(profIncomingRid)handleIncoming(profIncomingRid,'agree')};
$('#profOverlay').onclick=e=>{if(e.target.id==='profOverlay')closeProfile()};

$('#noticeEntry').onclick=openNotices;
$('#noticeClose').onclick=closeNotices;
$('#noticeOverlay').onclick=e=>{if(e.target.id==='noticeOverlay')closeNotices()};
$('#noticeList').onclick=noticeClick;

$('#fbOpen').onclick=openFb;
$('#fbCancel').onclick=closeFb;
$('#fbSend').onclick=submitFb;
$('#fbAgain').onclick=openFb;
$('#fbDoneClose').onclick=closeFb;
$('#fbOverlay').onclick=e=>{if(e.target.id==='fbOverlay')closeFb()};
$('#fbText').addEventListener('input',e=>{$('#fbCount').textContent=e.target.value.length+' / 300'});
$('#fbText').addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')submitFb()});

$('#iiBox').addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');if(!t)return;
  const act=t.dataset.act;
  if(act==='answer')answerII(Number(t.dataset.i));
  else if(act==='skip')skipII();
  else if(act==='again')nextQ();
  else if(act==='new'){iiCompose=true;renderII()}
  else if(act==='cancel'){iiCompose=false;renderII()}
  else if(act==='save')addII();
});
$('#iiBox').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.id==='iiInput'){e.preventDefault();addII()}
  else if(e.key==='Escape'&&iiCompose){iiCompose=false;renderII()}
});

buildEmoji();buildFilters();renderCustoms();render();renderMe();ensureII();renderII();buildDemo();updateNoticeBadge();
