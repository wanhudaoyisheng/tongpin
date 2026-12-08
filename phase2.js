/* 同频 · 第二阶段功能逻辑 */
(function () {
  'use strict';

  /* ============ 基础 ============ */
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nowStr = ts => { const d = new Date(ts || Date.now()); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); };
  const dayStr = ts => { const d = new Date(ts || Date.now()); return (d.getMonth()+1) + '月' + d.getDate() + '日 ' + nowStr(ts); };

  const LABEL = {home:'首页',map:'校园地图',canteen:'食堂攻略',schedule:'课程表',focus:'专注助手',help:'求助',find:'找搭子',resource:'心理资源',review:'今日回顾',me:'我的'};
  let currentView = 'home';

  /* ============ 通用浮层 ============ */
  function mkOverlay(id, inner, wide) {
    if ($('#' + id)) return;
    const d = document.createElement('div');
    d.className = 'overlay'; d.id = id;
    d.innerHTML = '<div class="modal' + (wide ? ' wide' : '') + '">' + inner + '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d) closeOverlay(id); });
  }
  function openOverlay(id) { const d = $('#' + id); if (d) d.classList.add('show'); }
  function closeOverlay(id) { const d = $('#' + id); if (d) d.classList.remove('show'); }

  /* ============ 设置 ============ */
  const DEF_SET = {publicInfo:true, accept:true, track:true};
  function settings() { return Object.assign({}, DEF_SET, store.get('tp2_settings', {})); }
  function setSetting(k, v) { const s = settings(); s[k] = v; store.set('tp2_settings', s); }

  /* ============ 足迹 ============ */
  function track(type, text) {
    const s = settings();
    if (!s.track) return;
    const list = store.get('tp2_tracks', []);
    list.unshift({type:type, text:text, ts:Date.now()});
    store.set('tp2_tracks', list.slice(0, 300));
    if (currentView === 'review') renderReview();
  }
  function todayTracks() {
    const t0 = new Date(); t0.setHours(0,0,0,0);
    return store.get('tp2_tracks', []).filter(x => x.ts >= t0.getTime());
  }

  /* ============ 路由 ============ */
  function go(view) {
    // 以页面里真实存在的视图为准，不再依赖名称白名单（新增页面不会漏登记）
    const target = $('#view-' + view);
    if (!target) return;
    $$('.view').forEach(v => v.classList.remove('active'));
    target.classList.add('active');
    $$('.side-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    const navBtn = $('.side-item[data-view="' + view + '"]');
    $('#crumb').textContent = LABEL[view] || (navBtn ? navBtn.textContent.trim() : '');
    $('#sidebar').classList.remove('open');
    currentView = view;
    window.scrollTo(0, 0);
    if (view === 'review') renderReview();
    if (view === 'me') renderMePage();
    if (view === 'focus') {
      const fl = $('#focusLoc');
      if (fl) fl.style.display = 'none';
      renderFocusHistory();
    }
  }
  $$('.side-item').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => go(b.dataset.goto)));
  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  /* 侧边栏伸缩（状态持久化到本地） */
  const shell = $('#appShell'), sideToggle = $('#sideToggle');
  if (store.get('tp2_side_collapsed', false)) shell.classList.add('side-collapsed');
  function syncToggle() {
    const c = shell.classList.contains('side-collapsed');
    sideToggle.title = c ? '展开侧边栏' : '收起侧边栏';
    sideToggle.setAttribute('aria-label', sideToggle.title);
  }
  syncToggle();
  sideToggle.addEventListener('click', () => {
    const c = shell.classList.toggle('side-collapsed');
    store.set('tp2_side_collapsed', c);
    syncToggle();
  });

  /* ============ 演示数据 ============ */
  const POIS = [
    {id:'p1',name:'明德楼群',cat:'教学楼',color:'#d98f6f',desc:'教学楼集中的区域，很多课程在这里上。',loc:'校园北部，靠近北门',open:'按教学安排开放'},
    {id:'p2',name:'宜园楼群',cat:'教学楼',color:'#e0c3a0',desc:'位于校园北部的教学楼群。',loc:'明德楼群东侧',open:'按教学安排开放'},
    {id:'p3',name:'北区食堂',cat:'食堂',color:'#e8c977',desc:'位于校园西北部，坐落在明德楼和知行楼群之间，共三层。',loc:'校园西北部，明德楼与知行楼群之间',open:'以现场公告为准',canteen:'north'},
    {id:'p4',name:'知行楼群',cat:'教学楼',color:'#e0c3a0',desc:'北区主要教学楼之一。',loc:'校园中北部',open:'按教学安排开放'},
    {id:'p5',name:'信息楼',cat:'教学楼',color:'#a9c4dc',desc:'信息类课程与办公区域。',loc:'校园东北部',open:'按教学安排开放'},
    {id:'p6',name:'教学四楼',cat:'教学楼',color:'#a9c4dc',desc:'普通教学楼。',loc:'信息楼南侧',open:'按教学安排开放'},
    {id:'p7',name:'图书馆',cat:'图书馆',color:'#8fb9d6',desc:'自习与借阅的主要场所，新生常来。',loc:'校园中部偏东',open:'以图书馆公告为准'},
    {id:'p8',name:'档案馆',cat:'生活服务',color:'#b9bcc9',desc:'办理部分档案相关事务的地方。',loc:'图书馆东侧',open:'以现场公告为准'},
    {id:'p9',name:'学生活动中心',cat:'生活服务',color:'#b9bcc9',desc:'社团与校园活动常在这里举办。',loc:'校园中部',open:'以活动安排为准'},
    {id:'p10',name:'中区食堂',cat:'食堂',color:'#e8c977',desc:'位于校园中部，临近图书馆、东风红楼宿舍群，分两层。',loc:'校园中部，临近图书馆',open:'以现场公告为准',canteen:'middle'},
    {id:'p11',name:'西区食堂',cat:'食堂',color:'#e8c977',desc:'位于校园西部，紧邻品园学生宿舍，一层分南北两厅。',loc:'校园西部，紧邻品园宿舍',open:'以现场公告为准',canteen:'west'},
    {id:'p12',name:'田径场',cat:'运动',color:'#cfe3c4',desc:'跑步和体育活动的地方。',loc:'校园中部',open:'以场地公告为准'},
    {id:'p13',name:'篮球场',cat:'运动',color:'#cfe3c4',desc:'球类运动场地。',loc:'品园楼群东侧',open:'以场地公告为准'},
    {id:'p14',name:'校医院',cat:'生活服务',color:'#b9bcc9',desc:'身体不适可来这里，具体流程以现场为准。',loc:'校园中南部',open:'以校医院公告为准'},
    {id:'p15',name:'教学一楼',cat:'教学楼',color:'#a9c4dc',desc:'普通教学楼。',loc:'校园南部，靠南环路',open:'按教学安排开放'},
    {id:'p16',name:'教学二楼',cat:'教学楼',color:'#a9c4dc',desc:'普通教学楼。',loc:'教学一楼西侧',open:'按教学安排开放'},
    {id:'p17',name:'教学三楼',cat:'教学楼',color:'#a9c4dc',desc:'普通教学楼。',loc:'教学二楼西侧',open:'按教学安排开放'},
    {id:'p18',name:'友谊餐厅',cat:'食堂',color:'#e8c977',desc:'位于校园南部，紧邻公共教学二楼，主营韩国风味及特色小吃。',loc:'校园南部，公共教学二楼旁',open:'以现场公告为准',canteen:'friendship'},
    {id:'p19',name:'是饭餐厅',cat:'食堂',color:'#e8c977',desc:'位于留学生公寓一号楼一层东侧，主营风味小吃、粉面、麻辣烫。',loc:'留学生公寓一号楼一层东侧',open:'以现场公告为准',canteen:'shifan'},
    {id:'p20',name:'品园楼群',cat:'宿舍',color:'#d98f6f',desc:'学生公寓区域。',loc:'校园西部',open:'住宿区域'},
    {id:'p21',name:'立德公寓',cat:'宿舍',color:'#d98f6f',desc:'学生公寓区域。',loc:'校园东南角',open:'住宿区域'},
    {id:'p22',name:'教二草坪',cat:'休闲',color:'#cfe3c4',desc:'课间休息、晒太阳的草坪。',loc:'田径场南侧',open:'开放区域'},
    {id:'p23',name:'百家园',cat:'休闲',color:'#cfe3c4',desc:'校园里的绿地空间。',loc:'汇贤楼东侧',open:'开放区域'}
  ];
  const POI_CATS = ['全部','教学楼','食堂','图书馆','宿舍','运动','生活服务','休闲'];
  const CANTEEN_SOURCE = '信息来源：微信公众号「温馨人大」《新生导航｜请查收 RUC 双校区美食地图！》中关村校区部分，整理于 2026-11-22。营业时间与供应以现场公示为准；地图位置为示意。';
  const CANTEENS = [
    // —— 学生食堂 ——
    {id:'east',name:'东区食堂',group:'学生食堂',loc:'校园东部，紧邻立德楼、公共教学楼、求是楼、国际交流中心',
     intro:'分两层。一层东厅为基本大伙，中厅、西厅以面食、米线、麻辣烫为主；二层为风味餐厅，经营风味小炒、地方小吃、盖饭、麻辣香锅等。周五中午有赶大集食品展卖，售卖老北京小吃、酱肉等。',
     hours:'一层｜早餐 6:45–8:45（延时至10:00）\n午餐 10:45–12:45 · 晚餐 16:45–18:45\n夜宵 20:00–22:00（周五休息）\n二层｜全日 9:00–20:30',
     pay:'仅限校园一卡通',dishes:['基本大伙','面食','米线','麻辣烫','风味小炒','盖饭','麻辣香锅'],poi:null},
    {id:'middle',name:'中区食堂',group:'学生食堂',loc:'校园中部，临近图书馆、国学馆、东风红楼宿舍群',
     intro:'分两层。一层为基本大伙餐厅，另设民族餐厅；二层为风味餐厅，经营拉面、刀削面、螺蛳粉、营养套餐等。周五中午有赶大集食品展卖。',
     hours:'一层｜早餐 6:45–8:45（延时至10:00）\n午餐 10:45–12:45 · 晚餐 16:45–18:45\n一层民族餐厅｜早餐 6:45–9:00\n午餐 10:45–13:30 · 晚餐 16:45–19:30\n二层｜午餐 10:30–13:30 · 晚餐 16:30–19:30',
     pay:'仅限校园一卡通',dishes:['基本大伙','拉面','刀削面','螺蛳粉','营养套餐'],poi:'p10'},
    {id:'west',name:'西区食堂',group:'学生食堂',loc:'校园西部，紧邻品园学生宿舍',
     intro:'一层设北厅与南厅。北厅为基本大伙食堂，南厅为风味餐厅，提供各类面食、米粉、麻辣烫等。周五中午有赶大集食品展卖。',
     hours:'一层北厅｜早餐 6:45–8:45（延时至10:00）\n午餐 10:45–12:45 · 晚餐 16:45–18:45\n一层南厅｜午餐 10:30–13:30\n晚餐 16:30–19:30 · 夜宵 20:00–22:00（周六休息）',
     pay:'仅限校园一卡通',dishes:['基本大伙','面食','米粉','麻辣烫'],poi:'p11'},
    {id:'north',name:'北区食堂',group:'学生食堂',loc:'校园西北部，坐落在明德楼和知行楼群之间',
     intro:'共三层。一层为基本大伙，另设江南风味窗口（鸡汤小馄饨、阳春面等）；二层为特色餐厅，有减脂餐、西北风味、麻辣香锅、脆皮烤鸭、江西小炒、炉煨砂锅菜、干锅锅仔、营养汤粥等；三层为教工餐厅，工作日中午供应教工自助，工作日晚餐与节假日面向全体师生开放；东门外便利店售卖手抓饼、煎饼果子、面包、饮品等。',
     hours:'一层｜早餐 6:45–8:45（延时至10:00）\n午餐 10:45–12:45（延时至13:15）· 晚餐 16:45–18:45\n二层｜午餐 10:45–12:45 · 晚餐 16:45–18:45\n三层｜工作日午餐 11:00–13:00（教工自助）\n非工作日午餐 11:00–14:00 · 晚餐+夜宵 16:30–22:00（点餐）',
     pay:'一层、二层仅限校园一卡通；三层教工自助仅限一卡通，点餐支持一卡通与第三方支付',
     dishes:['基本大伙','江南风味','减脂餐','麻辣香锅','脆皮烤鸭','江西小炒','砂锅菜','教工自助'],poi:'p3'},
    {id:'beiyuan',name:'北园餐厅',group:'学生食堂',loc:'校园北园 4 楼内',
     intro:'设有基本大伙窗口和风味窗口，供应各种小炒、面食、盖饭、砂锅。',
     hours:'早餐 6:45–9:00 · 午餐 10:45–13:00 · 晚餐 16:45–18:45',
     pay:'仅限校园一卡通',dishes:['基本大伙','风味窗口','小炒','面食','盖饭','砂锅'],poi:null},
    // —— 风味餐厅 ——
    {id:'qingzhen',name:'清真餐厅',group:'风味餐厅',loc:'中区食堂一楼西南厅',
     intro:'提供清真饮食的基本大伙和风味餐饮，一侧为麻辣烫，另一侧以干锅菜系、面类为主，菜量较大。',
     hours:'以中区食堂一层营业时间为准',pay:'以现场公示为准',dishes:['清真','麻辣烫','干锅','面食'],poi:'p10'},
    {id:'minyuan',name:'民园餐厅',group:'风味餐厅',loc:'公共教学楼三楼南侧',
     intro:'主营川味美食、粤式烧腊与创意茶饮等。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['川味','粤式烧腊','创意茶饮'],poi:null},
    {id:'friendship',name:'友谊餐厅',group:'风味餐厅',loc:'校园南部，紧邻公共教学二楼',
     intro:'主要经营韩国风味及其他特色风味小吃等。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['韩国风味','特色小吃'],poi:'p18'},
    {id:'huixianfu',name:'汇贤府',group:'风味餐厅',loc:'中区食堂三层',
     intro:'主营李氏新鲁菜、自助餐、学生一人食等，有特色北京烤鸭，可用于宴请接待。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['新鲁菜','自助餐','一人食','北京烤鸭'],poi:'p10'},
    {id:'shifan',name:'是饭餐厅',group:'风味餐厅',loc:'留学生公寓一号楼一层东侧，紧邻公共教学二楼、国际文化交流中心',
     intro:'主营风味小吃、粉面、麻辣烫等，售卖烤冷面、黄焖鸡米饭、酸菜鱼等。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['风味小吃','粉面','麻辣烫','烤冷面','黄焖鸡'],poi:'p19'},
    {id:'shifancafe',name:'是饭咖啡厅 · CIRCLE',group:'风味餐厅',loc:'留学生公寓一号楼一层东侧，紧邻公共教学二楼、是饭餐厅',
     intro:'主营西式简餐、小食、甜点、饮品等。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['西式简餐','小食','甜点','饮品'],poi:'p19'},
    {id:'meishi',name:'美食厨房',group:'风味餐厅',loc:'西区食堂北侧',
     intro:'主营杨国福麻辣烫、米线、盖饭、水饺等美食小吃。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['麻辣烫','米线','盖饭','水饺'],poi:'p11'},
    {id:'xiaoyufu',name:'小渝府',group:'风味餐厅',loc:'西区食堂北侧',
     intro:'主营重庆小面、抄手、米线等。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['重庆小面','抄手','米线'],poi:'p11'},
    {id:'newpattern',name:'New Pattern 餐厅',group:'风味餐厅',loc:'立德楼一层和地下一层',
     intro:'主营中西式简餐、创意融合菜、特色饮品等。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['中西式简餐','融合菜','特色饮品'],poi:'p21'},
    {id:'mingdeb1',name:'明德商学楼 B1 餐区',group:'风味餐厅',loc:'明德商学楼地下一层',
     intro:'餐厅内有肯德基、醉面、益禾堂、库迪咖啡等商家。支持校内在线点餐。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['肯德基','醉面','益禾堂','库迪咖啡'],poi:'p1'},
    {id:'zhixingq',name:'知行 Q 街区',group:'风味餐厅',loc:'知行四号楼地下一层',
     intro:'有赛百味、DQ 冰淇淋、薛记炒货、麦记牛奶、幸运咖、泡面星球、港师傅菠萝包、烤冷面、全家便利店、京轻便利店等商家入驻，是团建、小组讨论、周末聚会的好去处。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['赛百味','DQ','便利店','烤冷面','小组讨论'],poi:'p4'},
    {id:'youxun',name:'有薰一心和风洋食',group:'风味餐厅',loc:'汇贤大厦 B 座一层',
     intro:'主营日本料理，有寿喜锅、鳗鱼饭、三文鱼刺身、梅子茶泡饭等特色菜品。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['日本料理','寿喜锅','鳗鱼饭','刺身'],poi:null},
    {id:'yeguan',name:'夜罐罐米线',group:'风味餐厅',loc:'东风 7 楼西侧紫藤园学生服务区',
     intro:'主营罐罐米线、罐罐饭、云南特色风味小吃等。',hours:'以现场公示为准',pay:'以现场公示为准',dishes:['罐罐米线','罐罐饭','云南小吃'],poi:null},
    // —— 甜点饮品 ——
    {id:'drinks',name:'甜点饮品店',group:'甜点饮品',loc:'分布于各食堂与教学楼周边',
     intro:'中关村校区校内甜点饮品店共 9 家，位置与营业时间如下。',
     hours:'见下方各店营业时间',pay:'以各店公示为准',dishes:[],poi:null,
     rows:[
       ['CiCi 咖啡厅','中区食堂东侧','8:00–次日 1:00'],
       ['瑞幸咖啡','东风 7 楼西 / 汇贤大厦 C 座 F1','7:00–21:00'],
       ['紫藤园水站','东风 7 楼西侧','8:00–20:00'],
       ['益禾堂','明德商学楼 B1 餐区、明德餐厅内','10:00–22:00'],
       ['库迪咖啡','明德商学楼地下一层 / 东风 7 楼西侧','7:00–19:00'],
       ['小咖咖啡','公共教学一楼一层','7:30–21:00'],
       ['是饭咖啡厅','公共教学二楼后、是饭餐厅旁','9:00–22:00'],
       ['茶话弄','毗邻西区美食厨房','9:00–21:00'],
       ['英伦时光烘焙坊','毗邻中区食堂、图书馆对面','6:30–22:30']
     ]},
    // —— 商超水果 ——
    {id:'market',name:'商超水果店',group:'商超水果',loc:'分布于宿舍区与教学楼周边',
     intro:'中关村校区校内商超水果店共 10 家，位置与营业时间如下。',
     hours:'见下方各店营业时间',pay:'以各店公示为准',dishes:[],poi:null,
     rows:[
       ['静园水果店','静园 16 号楼与 17 号楼间','8:00–23:00'],
       ['物美超市水果店','东风七楼对面','7:00–23:00'],
       ['明德好邻居便利店','明德法学楼西门楼梯下','7:00–22:00'],
       ['品园商店、超市水果店','西区食堂北侧','7:00–23:00'],
       ['便利蜂','西区食堂北侧','24 小时'],
       ['是饮水果店','东风七楼对面、是饮饮品店内','9:30–22:30'],
       ['汇贤商店','静园内','10:00–19:00'],
       ['知行地下超市','知行四楼地下一层','24 小时'],
       ['7-11 便利店','公共教学三楼南面、友谊楼一层','24 小时'],
       ['教一便利店','公共教学一楼对面','24 小时']
     ]}
  ];
  const DEMO_COURSES = [
    {id:'k1',name:'心理学导论',day:1,start:1,end:2,loc:'教学一楼'},
    {id:'k2',name:'高等数学',day:1,start:5,end:6,loc:'教学二楼'},
    {id:'k3',name:'大学英语',day:2,start:3,end:4,loc:'教学三楼'},
    {id:'k4',name:'发展心理学',day:3,start:1,end:2,loc:'知行楼群'},
    {id:'k5',name:'计算机基础',day:3,start:7,end:8,loc:'信息楼'},
    {id:'k6',name:'体育',day:4,start:5,end:6,loc:'田径场'},
    {id:'k7',name:'中国近现代史',day:5,start:3,end:4,loc:'教学一楼'}
  ];
  const DEMO_HELPS = [
    {id:'h1',cat:'校园生活',title:'快递点在哪里呀？',body:'刚来学校，取快递的地方一直找不到，有人能说下大概位置吗？',author:'匿名同学',ts:Date.now()-3600000*5,mine:false,answers:[{name:'热心同学',text:'一般在西门附近，可以地图看看生活服务类地点。',ts:Date.now()-3600000*4,adopted:false}]},
    {id:'h2',cat:'适应问题',title:'选课的时候不知道怎么选',body:'第一学期选课完全没头绪，是选少一点比较稳吗？',author:'新生一枚',ts:Date.now()-3600000*26,mine:false,answers:[]},
    {id:'h3',cat:'学习',title:'图书馆占座合法吗？',body:'看到很多位置放本书就没人了，这样能坐吗？',author:'路人',ts:Date.now()-3600000*50,mine:false,answers:[{name:'老生',text:'不建议占座，人多的时候容易有纠纷，可以看看其他楼层。',ts:Date.now()-3600000*48,adopted:false}]}
  ];

  /* ============ 校园地图 ============ */
  let mapCat = '全部', favOnly = false, selectedPoi = null;
  function favs() { return store.get('tp2_favs', []); }
  function isFav(id) { return favs().indexOf(id) >= 0; }
  function toggleFav(id) {
    const l = favs(), i = l.indexOf(id);
    if (i >= 0) l.splice(i,1); else l.push(id);
    store.set('tp2_favs', l);
    renderPoiList();
    if (selectedPoi === id) renderPoiDetail(id);
    $('#favCount').textContent = '(' + l.length + ')';
    toast(i >= 0 ? '已取消收藏' : '已收藏，仅自己可见');
  }
  function renderMapCats() {
    $('#mapCats').innerHTML = POI_CATS.map(c => '<button data-cat="' + esc(c) + '" class="' + (c===mapCat?'on':'') + '">' + esc(c) + '</button>').join('');
    $$('#mapCats button').forEach(b => b.addEventListener('click', () => {
      mapCat = b.dataset.cat; favOnly = false; selectedPoi = null;
      renderMapCats(); renderPoiList(); clearMapFocus();
    }));
  }
  function renderPoiList() {
    const list = POIS.filter(p => (mapCat==='全部'||p.cat===mapCat) && (!favOnly||isFav(p.id)));
    $('#poiList').innerHTML = list.length ? list.map(p =>
      '<button class="poi-item' + (selectedPoi===p.id?' on':'') + '" data-id="' + p.id + '">' +
      '<span class="poi-dot" style="background:' + p.color + '"></span>' +
      '<span class="poi-name">' + esc(p.name) + '</span>' +
      '<span class="poi-cat">' + esc(p.cat) + '</span>' +
      (p.id === 'p7' ? '<span class="poi-go">专注</span>' : '') +
      (isFav(p.id) ? '<span class="poi-fav">★</span>' : '') + '</button>'
    ).join('') : '<div class="poi-empty">' + (favOnly ? '还没有收藏的地点' : '这个分类下暂无地点') + '</div>';
    $$('#poiList .poi-item').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.id === 'p7') openLibraryFocus(); else openPoi(b.dataset.id);
    }));
  }
  function clearMapFocus() {
    $$('#view-map svg .map-svg-focus').forEach(e => e.classList.remove('map-svg-focus'));
  }
  function focusMapPoi(id) {
    clearMapFocus();
    const name = (POIS.find(p=>p.id===id)||{}).name;
    const t = $$('#view-map svg text').find(x => x.textContent.trim() === name);
    if (t) { t.classList.add('map-svg-focus'); t.scrollIntoView({block:'nearest',behavior:'smooth'}); }
    const r = t && t.previousElementSibling;
    if (r && ['rect','ellipse','circle','polygon'].indexOf(r.tagName.toLowerCase()) >= 0) r.classList.add('map-svg-focus');
    if (window.campus3d && window.campus3d.focus) window.campus3d.focus(name);
  }
  // 地图点图书馆：直接进专注助手，并标出地点
  function openLibraryFocus() {
    go('focus');
    const fl = $('#focusLoc');
    if (fl) { fl.textContent = '图书馆 · 专注中'; fl.style.display = 'flex'; }
  }

  function openPoi(id) {
    const p = POIS.find(x => x.id === id); if (!p) return;
    selectedPoi = id; renderPoiList(); focusMapPoi(id);
    track('map', '查看了' + p.name + '位置');
    renderPoiDetail(id);
    openOverlay('poiOverlay');
  }
  function renderPoiDetail(id) {
    const p = POIS.find(x => x.id === id); if (!p) return;
    $('#poiBody').innerHTML =
      '<div class="cd-head"><h2>' + esc(p.name) + '</h2><span class="cd-badge">演示地点</span></div>' +
      '<div class="cd-grid">' +
        '<div class="cd-cell"><span>类别</span><b>' + esc(p.cat) + '</b></div>' +
        '<div class="cd-cell"><span>位置描述</span><b>' + esc(p.loc) + '</b></div>' +
        '<div class="cd-cell"><span>开放时间</span><b>' + esc(p.open) + '</b></div>' +
        '<div class="cd-cell"><span>说明</span><b>位置为示意，非精确测绘</b></div>' +
      '</div>' +
      '<div class="cd-sec"><h4>简介</h4><p style="font-size:13px;color:#5f5751;line-height:1.7">' + esc(p.desc) + '</p></div>' +
      '<div class="cd-sec" style="display:flex;gap:10px;flex-wrap:wrap">' +
        '<button class="btn ghost" id="poiFav">' + (isFav(p.id)?'★ 取消收藏':'☆ 收藏地点（仅自己可见）') + '</button>' +
        (p.canteen ? '<button class="btn primary" id="poiToCanteen">查看食堂攻略</button>' : '') +
        '<button class="btn ghost" id="poiClose">关闭</button>' +
      '</div>';
    $('#poiFav').onclick = () => toggleFav(p.id);
    $('#poiClose').onclick = () => closeOverlay('poiOverlay');
    const tc = $('#poiToCanteen');
    if (tc) tc.onclick = () => { closeOverlay('poiOverlay'); go('canteen'); selectCanteen(p.canteen); };
  }
  window.openCampusPoi = function (name) {
    const p = POIS.find(x => x.name === name);
    if (!p) return;
    if (p.id === 'p7') { openLibraryFocus(); return; }
    openPoi(p.id);
  };
  window.openCampusBuilding = function (name) {
    const p = POIS.find(x => x.name === name);
    if (p) { if (p.id === 'p7') { openLibraryFocus(); return; } openPoi(p.id); return; }
    const cat = /食堂|餐厅/.test(name) ? '食堂'
      : /图书馆|藏书/.test(name) ? '图书馆'
      : /公寓|宿舍|品园|静园|林园|宜园/.test(name) ? '宿舍'
      : /教学|明德|知行|信息/.test(name) ? '教学楼' : '校园建筑';
    $('#poiBody').innerHTML =
      '<div class="cd-head"><h2>' + esc(name) + '</h2><span class="cd-badge">校园建筑</span></div>' +
      '<div class="cd-grid">' +
        '<div class="cd-cell"><span>类别</span><b>' + esc(cat) + '</b></div>' +
        '<div class="cd-cell"><span>位置</span><b>校园地图内</b></div>' +
        '<div class="cd-cell"><span>说明</span><b>位置为示意，非精确测绘</b></div>' +
      '</div>' +
      '<div class="cd-sec"><h4>简介</h4><p style="font-size:13px;color:#5f5751;line-height:1.7">这是校园里的一栋建筑，具体用途与开放时间以现场为准。</p></div>' +
      '<div class="cd-sec"><button class="btn ghost" id="poiClose">关闭</button></div>';
    $('#poiClose').onclick = () => closeOverlay('poiOverlay');
    openOverlay('poiOverlay');
  };
  function bindMapSvg() {
    const svg = $('#view-map svg'); if (!svg) return;
    // 不编造学校名称：把素材上的具体校名改为中性演示标注
    $$('text.title', svg).forEach(t => { t.textContent = '校园示意图（演示）'; });
    $$('text.note', svg).forEach(t => { t.textContent = '地点与位置均为演示用途 · 非精确测绘 · 不代表真实校园'; });
    $$('text', svg).forEach(t => {
      if (t.classList.contains('c3d-poi')) return;
      const name = t.textContent.trim();
      const p = POIS.find(x => x.name === name);
      if (!p) return;
      t.classList.add('map-svg-hit');
      t.addEventListener('click', () => { if (p.id === 'p7') openLibraryFocus(); else openPoi(p.id); });
      const r = t.previousElementSibling;
      if (r && ['rect','ellipse','circle','polygon'].indexOf(r.tagName.toLowerCase()) >= 0) {
        r.classList.add('map-svg-hit');
        r.addEventListener('click', () => { if (p.id === 'p7') openLibraryFocus(); else openPoi(p.id); });
      }
    });
  }
  $('#mapFavEntry').addEventListener('click', () => {
    favOnly = !favOnly; mapCat = '全部'; selectedPoi = null;
    $('#mapFavEntry').classList.toggle('primary', favOnly);
    renderMapCats(); renderPoiList(); clearMapFocus();
  });
  mkOverlay('poiOverlay', '<div id="poiBody"></div>', true);
  renderMapCats(); renderPoiList(); bindMapSvg();
  $('#favCount').textContent = '(' + favs().length + ')';

  /* ============ 食堂攻略 ============ */
  let curCanteen = null;
  // 打分只反映本机使用者自己的评价，不虚构他人数据
  function ratings() { return store.get('tp2_ratings', {}); }
  function ratingOf(id) { const r = ratings()[id]; return r && typeof r === 'object' ? r : {sum:0, count:0, mine:0}; }
  function rateCanteen(id, score) {
    const all = ratings(), r = Object.assign({sum:0,count:0,mine:0}, all[id]);
    if (r.mine) r.sum = r.sum - r.mine + score;   // 改自己的分，人数不变
    else { r.sum += score; r.count += 1; }
    r.mine = score; all[id] = r; store.set('tp2_ratings', all);
    const name = (CANTEENS.find(x => x.id === id) || {}).name || '食堂';
    track('canteen', '给' + name + '打了 ' + score + ' 星');
  }
  function starRow(id, interactive) {
    const r = ratingOf(id), shown = r.mine || (r.count ? Math.round(r.sum / r.count) : 0);
    let s = '<div class="star-row' + (interactive ? ' interactive' : '') + '"' + (interactive ? ' data-rate-id="'+esc(id)+'"' : '') + '>';
    for (let i = 1; i <= 5; i++) s += '<button type="button" class="star' + (i <= shown ? ' on' : '') + '" data-score="' + i + '"' + (interactive ? '' : ' disabled') + '>★</button>';
    s += '</div>';
    return s;
  }
  function ratingText(id) {
    const r = ratingOf(id);
    if (!r.count) return '还没有人打分';
    return '平均 ' + (r.sum / r.count).toFixed(1) + ' 分 · ' + r.count + ' 人打分' + (r.mine ? '（含你）' : '');
  }
  function renderCanteenList() {
    const groups = [];
    CANTEENS.forEach(c => {
      let g = groups.find(x => x.name === c.group);
      if (!g) { g = {name:c.group, items:[]}; groups.push(g); }
      g.items.push(c);
    });
    $('#canteenList').innerHTML = groups.map(g =>
      '<div class="canteen-group">' + esc(g.name) + '</div>' +
      g.items.map(c =>
        '<button class="canteen-card' + (curCanteen===c.id?' on':'') + '" data-id="' + c.id + '">' +
        '<h3>' + esc(c.name) + (ratingOf(c.id).count ? '<span class="card-score">★ ' + (ratingOf(c.id).sum/ratingOf(c.id).count).toFixed(1) + '</span>' : '') + '</h3>' +
        '<p>' + esc(c.loc) + '</p></button>').join('')
    ).join('');
    $$('#canteenList .canteen-card').forEach(b => b.addEventListener('click', () => selectCanteen(b.dataset.id)));
  }
  function selectCanteen(id) {
    const c = CANTEENS.find(x => x.id === id); if (!c) return;
    curCanteen = id; renderCanteenList();
    track('canteen', '查看了' + c.name + '信息');
    const rowsHtml = c.rows ? '<div class="cd-sec"><h4>店铺一览</h4><div class="shop-table">' +
      c.rows.map(r => '<div class="shop-row"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span><em>' + esc(r[2]) + '</em></div>').join('') +
      '</div></div>' : '';
    $('#canteenDetail').innerHTML =
      '<div class="cd-head"><h2>' + esc(c.name) + '</h2><span class="cd-badge">' + esc(c.group) + '</span></div>' +
      '<div class="cd-grid">' +
        '<div class="cd-cell"><span>位置</span><b>' + esc(c.loc) + '</b></div>' +
        '<div class="cd-cell"><span>支付方式</span><b style="font-size:13px">' + esc(c.pay) + '</b></div>' +
      '</div>' +
      '<div class="cd-sec"><h4>营业时间</h4><div class="cd-hours">' + esc(c.hours).replace(/\n/g,'<br>') + '</div></div>' +
      '<div class="cd-sec"><h4>基本介绍</h4><p style="font-size:13px;color:#5f5751;line-height:1.8">' + esc(c.intro) + '</p></div>' +
      (c.dishes.length ? '<div class="cd-sec"><h4>供应与特色</h4><div class="dish-list">' + c.dishes.map(d => '<span class="dish">' + esc(d) + '</span>').join('') + '</div></div>' : '') +
      '<div class="cd-sec"><h4>打个分</h4><div class="rating-box">' + starRow(id, true) +
        '<div class="rating-info"><span id="ratingText">' + esc(ratingText(id)) + '</span><small>评分只保存在本机，不对外公开</small></div></div></div>' +
      rowsHtml +
      '<div class="cd-source">' + esc(CANTEEN_SOURCE) + '</div>' +
      (c.poi ? '<div class="cd-go"><button class="btn-sm ghost" id="canteenToMap">在地图上看位置</button></div>' : '');
    const toMap = $('#canteenToMap');
    if (toMap) toMap.onclick = () => {
      go('map'); mapCat = '全部'; favOnly = false; renderMapCats(); renderPoiList(); openPoi(c.poi);
    };
    const starBox = $('#canteenDetail [data-rate-id]');
    if (starBox) starBox.onclick = ev => {
      const b = ev.target.closest('[data-score]'); if (!b) return;
      rateCanteen(id, +b.dataset.score);
      renderCanteenList(); selectCanteen(id); toast('已记下你的评分');
    };
  }
  renderCanteenList();

  /* ============ 课程表 ============ */
  const DAYS = ['周一','周二','周三','周四','周五'];
  // 把"教学一楼A101"这类写法拆成地点 + 教室，保证地点能精确定位
  function splitRoom(raw) {
    let s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!s) return {loc:'', room:''};
    if (POIS.some(p => p.name === s)) return {loc:s, room:''};
    const names = POIS.map(p => p.name).sort((a,b) => b.length - a.length);
    for (const n of names) {
      if (s.indexOf(n) === 0) {
        const rest = s.slice(n.length).replace(/^[\s\-—·:：]+/, '').trim();
        return {loc:n, room:rest};
      }
    }
    const m = s.match(/^(.+?\S)\s*([A-Za-z]?\d{2,4}[A-Za-z]?)$/);
    if (m) return {loc:m[1].trim(), room:m[2]};
    return {loc:s, room:''};
  }
  // 兼容旧数据：location 里混着教室号的，读出来时拆开
  function courseLoc(c) { return c.room ? c : Object.assign({}, c, splitRoom(c.loc)); }
  function courses() {
    let l = store.get('tp2_courses', null);
    if (!Array.isArray(l)) { l = DEMO_COURSES.slice(); store.set('tp2_courses', l); }
    return l;
  }
  function renderSchedule() {
    const l = courses().map(courseLoc);
    $('#scheduleEmpty').style.display = l.length ? 'none' : 'block';
    if (!l.length) { $('#scheduleWrap').innerHTML = ''; return; }
    let html = '<div class="sched-grid"><div class="sched-cell head">节次</div>' + DAYS.map(d => '<div class="sched-cell head">' + d + '</div>').join('');
    for (let p = 1; p <= 12; p++) {
      html += '<div class="sched-cell time">第' + p + '节</div>';
      for (let d = 1; d <= 5; d++) {
        const c = l.find(x => x.day === d && x.start === p);
        if (c) {
          const span = Math.max(1, (c.end || c.start) - c.start + 1);
          html += '<div class="sched-cell" style="grid-row:span ' + span + '"><div class="course-box" data-id="' + esc(c.id) + '">' +
            '<span class="cops"><button class="cedit" data-edit="' + esc(c.id) + '" title="修改课程">✎</button>' +
            '<button class="cdel" data-del="' + esc(c.id) + '" title="删除课程">×</button></span>' +
            '<span class="cn">' + esc(c.name) + '</span>' +
            (c.loc ? '<span class="cl" data-loc="' + esc(c.loc) + '">' + esc(c.loc) + '</span>' : '<span class="cl none">暂无地点信息</span>') +
            (c.room ? '<span class="croom">教室 ' + esc(c.room) + '</span>' : '') +
            '</div></div>';
        } else if (!l.some(x => x.day === d && p > x.start && p <= x.end)) {
          html += '<div class="sched-cell"></div>';
        }
      }
    }
    html += '</div>';
    $('#scheduleWrap').innerHTML = html;
    $$('#scheduleWrap [data-loc]').forEach(e => e.addEventListener('click', () => {
      const name = e.dataset.loc, p = POIS.find(x => x.name === name);
      track('schedule', '从课程表定位了' + (p ? p.name : name));
      go('map');
      if (p) { mapCat = '全部'; favOnly = false; renderMapCats(); renderPoiList(); openPoi(p.id); }
      else toast('暂无该地点的地图信息');
    }));
    $$('#scheduleWrap [data-del]').forEach(e => e.addEventListener('click', ev => {
      ev.stopPropagation();
      const id = e.dataset.del;
      store.set('tp2_courses', courses().filter(x => x.id !== id));
      renderSchedule(); toast('已删除课程');
    }));
    $$('#scheduleWrap [data-edit]').forEach(e => e.addEventListener('click', ev => {
      ev.stopPropagation();
      const c = courses().find(x => x.id === e.dataset.edit);
      if (c) openCourseForm(c);
    }));
  }
  mkOverlay('courseOverlay',
    '<h3 id="courseTitle">添加课程</h3><div class="to">课程表默认只有你自己能看到</div>' +
    '<label>课程名</label><input id="courseName" placeholder="例如：心理学导论">' +
    '<label>星期</label><select id="courseDay">' + DAYS.map((d,i) => '<option value="' + (i+1) + '">' + d + '</option>').join('') + '</select>' +
    '<label>开始节次</label><select id="courseStart">' + Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">第'+(i+1)+'节</option>').join('') + '</select>' +
    '<label>结束节次</label><select id="courseEnd">' + Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">第'+(i+1)+'节</option>').join('') + '</select>' +
    '<label>地点（可不填，用于地图定位）</label><input id="courseLoc" placeholder="例如：教学一楼">' +
    '<label>教室（选填）</label><input id="courseRoom" placeholder="例如：A101">' +
    '<div class="modal-acts"><button class="btn ghost" id="courseCancel">取消</button><button class="btn primary" id="courseSave">保存</button></div>');
  let editingCourseId = null;
  function openCourseForm(c) {
    editingCourseId = c ? c.id : null;
    $('#courseTitle').textContent = c ? '修改课程' : '添加课程';
    $('#courseName').value = c ? c.name : '';
    $('#courseDay').value = c ? String(c.day) : '1';
    $('#courseStart').value = c ? String(c.start) : '1';
    $('#courseEnd').value = c ? String(c.end || c.start) : '1';
    const cc = c ? courseLoc(c) : null;
    $('#courseLoc').value = cc ? (cc.loc || '') : '';
    $('#courseRoom').value = cc ? (cc.room || '') : '';
    openOverlay('courseOverlay');
  }
  $('#courseAddBtn').addEventListener('click', () => openCourseForm(null));
  $('#courseCancel').onclick = () => closeOverlay('courseOverlay');
  $('#courseSave').onclick = () => {
    const name = $('#courseName').value.trim(); if (!name) { toast('请填写课程名'); return; }
    const s = +$('#courseStart').value, e = +$('#courseEnd').value;
    const data = {name:name, day:+$('#courseDay').value, start:s, end:Math.max(s,e),
      loc:$('#courseLoc').value.trim(), room:$('#courseRoom').value.trim()};
    const l = courses();
    if (editingCourseId) {
      const i = l.findIndex(x => x.id === editingCourseId);
      if (i >= 0) l[i] = Object.assign({}, l[i], data);
      track('schedule', '修改了一门课程');
    } else {
      l.push(Object.assign({id:'k' + Date.now()}, data));
      track('schedule', '添加了一门课程');
    }
    store.set('tp2_courses', l); closeOverlay('courseOverlay'); renderSchedule();
    toast(editingCourseId ? '已修改' : '已添加');
  };

  /* ---------- Excel 课表导入 ---------- */
  const DAY_KEYS = ['一','二','三','四','五','六','日'];
  function parseDay(v) {
    const s = String(v == null ? '' : v).trim();
    const m = s.match(/(?:星期|周|礼拜)?\s*([一二三四五六日天1-7])/);
    if (!m) return 0;
    const t = m[1];
    if (/[1-7]/.test(t)) return +t;
    if (t === '天') return 7;
    return DAY_KEYS.indexOf(t) + 1;
  }
  function parsePeriod(v) {
    const s = String(v == null ? '' : v).trim();
    const nums = s.match(/\d+/g);
    if (!nums) return 0;
    const n = +nums[0];
    return (n >= 1 && n <= 12) ? n : 0;
  }
  // 把单元格文本拆成课程名 + 地点
  function splitCourse(raw) {
    let s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!s) return null;
    let loc = '';
    const lines = s.split(/\n/).map(x => x.trim()).filter(Boolean);
    if (lines.length > 1) {
      s = lines[0];
      loc = lines.slice(1).join(' ');
    } else {
      // 常见写法：课程名@地点 / 课程名(地点) / 课程名 地点
      let m = s.match(/^(.+?)[@＠](.+)$/);
      if (m) { s = m[1].trim(); loc = m[2].trim(); }
      else {
        m = s.match(/^(.+?)[（(]([^（）()]{1,20})[）)]$/);
        if (m) { s = m[1].trim(); loc = m[2].trim(); }
        else {
          m = s.match(/^(.+?\S)\s+([^\s]{2,15}(?:楼|室|馆|场|中心|学院|园|区))$/);
          if (m) { s = m[1].trim(); loc = m[2].trim(); }
        }
      }
    }
    // 去掉时间串，如 1-2节 / 第3节
    s = s.replace(/[（(]?第?\s*\d+\s*[-–—~至]\s*\d+\s*节?[）)]?/g, '').trim();
    if (!s || /^(星期|周|节次|时间|上午|下午|晚上)$/.test(s)) return null;
    return {name:s.slice(0,40), loc:loc.slice(0,30)};
  }
  // 从二维表格里识别课程
  function recognizeSchedule(grid) {
    if (!Array.isArray(grid) || !grid.length) return [];
    let dayRow = -1, dayCols = {};
    // 找星期表头：某行里出现 3 个以上星期关键词
    for (let r = 0; r < Math.min(grid.length, 12); r++) {
      const map = {};
      (grid[r] || []).forEach((cell, c) => {
        const d = parseDay(cell);
        const s = String(cell == null ? '' : cell);
        if (d && /星期|周|礼拜|^[一二三四五六日天1-7]$|周[一二三四五六日天1-7]/.test(s)) map[d] = c;
      });
      if (Object.keys(map).length >= 3) { dayRow = r; dayCols = map; break; }
    }
    // 没找到表头：默认第一列是节次，后面 5 列是周一到周五
    if (dayRow < 0) {
      dayRow = 0;
      for (let d = 1; d <= 5; d++) {
        const c = (grid[0] || []).findIndex(x => parseDay(x) === d);
        if (c > 0) dayCols[d] = c;
      }
      if (!Object.keys(dayCols).length) for (let d = 1; d <= 5; d++) dayCols[d] = d;
    }
    const dayList = Object.keys(dayCols).map(Number).filter(d => d >= 1 && d <= 7).sort();
    const out = [];
    for (let r = dayRow + 1; r < grid.length; r++) {
      const row = grid[r] || [];
      // 尝试从行首找节次（第1节 / 1 / 1-2）
      let period = parsePeriod(row[0]);
      let colStart = 1;
      if (!period) {
        // 找本行第一个能解析成节次的单元格
        for (let c = 0; c < Math.min(row.length, 3); c++) {
          const p = parsePeriod(row[c]);
          if (p) { period = p; colStart = c + 1; break; }
        }
      }
      for (const d of dayList) {
        const c = dayCols[d];
        if (c == null || c < colStart) continue;
        const info = splitCourse(row[c]);
        if (!info) continue;
        // 单元格里若写了节次范围，用它
        let start = period || 1, end = start;
        const raw = String(row[c] == null ? '' : row[c]);
        const range = raw.match(/(\d+)\s*[-–—~至]\s*(\d+)\s*节/);
        if (range) { start = +range[1]; end = +range[2]; }
        else if (period && row.length > 1) {
          // 合并单元格会只在首行有内容，尝试看下一行同一列是否为空来判断跨节
          let span = 1;
          for (let k = r + 1; k < Math.min(grid.length, r + 4); k++) {
            const nx = (grid[k] || [])[c];
            if (nx && String(nx).trim()) break;
            span++;
          }
          end = Math.min(12, start + span - 1);
        }
        const sp = splitRoom(info.loc);
        out.push({name:info.name, day:d, start:start, end:Math.max(start,end), loc:sp.loc, room:sp.room});
      }
    }
    // 去重
    const seen = {}, uniq = [];
    out.forEach(x => {
      const k = [x.day,x.start,x.name].join('|');
      if (!seen[k]) { seen[k] = 1; uniq.push(x); }
    });
    return uniq;
  }

  mkOverlay('importOverlay',
    '<h3>导入 Excel 课表</h3>' +
    '<div class="to">支持 .xlsx / .xls / .csv，自动识别星期、节次、课程名和地点</div>' +
    '<div class="import-drop" id="importDrop">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 17v3h16v-3"/></svg>' +
      '<b>点击选择文件，或把文件拖到这里</b><span>第一行写周一到周五，左侧写节次，格子里写课程名</span>' +
    '</div>' +
    '<input type="file" id="importFile" accept=".xlsx,.xls,.csv" style="display:none">' +
    '<div class="import-preview" id="importPreview"></div>' +
    '<div class="modal-acts"><button class="btn ghost" id="importCancel">取消</button><button class="btn primary" id="importConfirm" disabled>确认导入</button></div>');

  let imported = [];
  function renderImportPreview() {
    const box = $('#importPreview');
    if (!imported.length) { box.innerHTML = ''; $('#importConfirm').disabled = true; return; }
    box.innerHTML = '<div class="ip-head">识别到 ' + imported.length + ' 门课程 <span>请核对后导入</span></div>' +
      '<div class="ip-list">' + imported.map((c,i) =>
        '<div class="ip-row"><b>' + esc(c.name) + '</b><span>' + DAYS[c.day-1] + ' 第' + c.start + (c.end>c.start?'-'+c.end:'') + '节</span>' +
        '<em>' + esc((c.loc || '无地点') + (c.room ? ' · ' + c.room : '')) + '</em><button data-rm="' + i + '">×</button></div>').join('') + '</div>';
    $('#importConfirm').disabled = false;
    $$('#importPreview [data-rm]').forEach(b => b.onclick = () => {
      imported.splice(+b.dataset.rm, 1); renderImportPreview();
    });
  }
  // Excel 解析库体积较大，改为点击导入时按需加载，避免拖慢首屏
  let xlsxLoading = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve();
    if (xlsxLoading) return xlsxLoading;
    xlsxLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'assets/xlsx.full.min.js?v=31e9848e';
      s.onload = () => resolve();
      s.onerror = () => { xlsxLoading = null; reject(new Error('xlsx load failed')); };
      document.head.appendChild(s);
    });
    return xlsxLoading;
  }
  function handleImportFile(file) {
    if (!file) return;
    toast('正在加载表格解析组件…');
    loadXLSX().then(() => {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
          const ws = wb.Sheets[wb.SheetNames[0]];
          const grid = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
          imported = recognizeSchedule(grid);
          renderImportPreview();
          if (!imported.length) toast('没识别出课程，检查一下表头是否写了周几');
        } catch (err) { toast('文件读取失败，换一个试试'); }
      };
      reader.readAsArrayBuffer(file);
    }).catch(() => toast('解析组件加载失败，检查网络后重试'));
  }
  $('#courseImportBtn').addEventListener('click', () => {
    imported = []; renderImportPreview(); openOverlay('importOverlay');
  });
  $('#importCancel').onclick = () => closeOverlay('importOverlay');
  $('#importDrop').onclick = () => $('#importFile').click();
  $('#importFile').onchange = e => handleImportFile(e.target.files[0]);
  ['dragenter','dragover'].forEach(ev => $('#importDrop').addEventListener(ev, e => { e.preventDefault(); $('#importDrop').classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => $('#importDrop').addEventListener(ev, e => { e.preventDefault(); $('#importDrop').classList.remove('over'); }));
  $('#importDrop').addEventListener('drop', e => handleImportFile(e.dataTransfer.files[0]));
  $('#importConfirm').onclick = () => {
    if (!imported.length) return;
    const l = courses();
    imported.forEach(c => l.push({id:'k' + Date.now() + Math.random().toString(36).slice(2,6), name:c.name, day:c.day, start:c.start, end:c.end, loc:c.loc, room:c.room || ''}));
    store.set('tp2_courses', l); closeOverlay('importOverlay'); renderSchedule();
    track('schedule', '导入了课表'); toast('已导入 ' + imported.length + ' 门课程');
  };
  renderSchedule();

  /* ============ 专注助手 ============ */
  let focus = {total:25*60, left:25*60, running:false, timer:null};
  function paintFocus() {
    const m = String(Math.floor(focus.left/60)).padStart(2,'0'), s = String(focus.left%60).padStart(2,'0');
    $('#focusTime').textContent = m + ':' + s;
    const p = focus.total ? (focus.total - focus.left) / focus.total : 0;
    $('#focusRing').style.background = 'conic-gradient(var(--brand) ' + (p*360) + 'deg, var(--brand-soft) ' + (p*360) + 'deg)';
    $('#focusState').textContent = focus.running ? '专注中…' : (focus.left === focus.total ? '准备开始' : '已暂停');
    $('#focusStart').style.display = focus.running ? 'none' : 'inline-block';
    $('#focusPause').style.display = focus.running ? 'inline-block' : 'none';
    $('#focusStop').style.display = (focus.left < focus.total) ? 'inline-block' : 'none';
  }
  function renderPresets() {
    $('#focusPresets').innerHTML = [15,25,45,60].map(n => '<button data-min="' + n + '" class="' + (focus.total===n*60?'on':'') + '">' + n + ' 分钟</button>').join('');
    $$('#focusPresets button').forEach(b => b.addEventListener('click', () => {
      if (focus.running) { toast('先结束当前专注'); return; }
      const n = +b.dataset.min; focus.total = n*60; focus.left = n*60; $('#focusMin').value = n;
      renderPresets(); paintFocus();
    }));
  }
  function renderFocusHistory() {
    const l = store.get('tp2_focus', []);
    $('#focusList').innerHTML = l.length ? l.map(x =>
      '<div class="focus-item"><div><div class="fi-time">' + x.minutes + ' 分钟专注</div><div class="fi-meta">' + dayStr(x.ts) + '</div></div>' +
      '<div class="' + (x.done?'fi-done':'fi-abort') + '">' + (x.done?'已完成':'未完成') + '</div></div>'
    ).join('') : '<div class="empty-state">还没有专注记录</div>';
  }
  function clearTimer() { if (focus.timer) { clearInterval(focus.timer); focus.timer = null; } }
  function finishFocus(done) {
    clearTimer(); focus.running = false;
    const mins = Math.round(focus.total/60);
    const l = store.get('tp2_focus', []);
    l.unshift({ts:Date.now(), minutes:mins, done:done}); store.set('tp2_focus', l);
    if (done) { toast('专注完成，已记录'); track('focus','完成了一次 ' + mins + ' 分钟专注'); }
    else { toast('已结束，本次记为未完成'); track('focus','结束了一次未完成的专注'); }
    focus.total = 25*60; focus.left = 25*60; renderPresets(); paintFocus(); renderFocusHistory();
  }
  $('#focusStart').onclick = () => {
    if (focus.running) return;
    const v = Math.max(1, Math.min(180, +$('#focusMin').value || 25));
    if (focus.left === focus.total) { focus.total = v*60; focus.left = v*60; }
    focus.running = true; paintFocus();
    clearTimer();
    focus.timer = setInterval(() => {
      if (focus.left > 0) { focus.left--; paintFocus(); if (focus.left === 0) finishFocus(true); }
    }, 1000);
  };
  $('#focusPause').onclick = () => { clearTimer(); focus.running = false; paintFocus(); };
  $('#focusStop').onclick = () => finishFocus(false);
  renderPresets(); paintFocus(); renderFocusHistory();

  /* ============ 求助 ============ */
  const HELP_CATS = ['全部','校园生活','适应问题','学习','其他'];
  let helpCat = '全部';
  function helps() {
    let l = store.get('tp2_helps', null);
    if (!Array.isArray(l)) { l = DEMO_HELPS.slice(); store.set('tp2_helps', l); }
    return l;
  }
  function renderHelpFilters() {
    $('#helpFilters').innerHTML = HELP_CATS.map(c => '<button data-cat="' + esc(c) + '" class="' + (c===helpCat?'on':'') + '">' + esc(c) + '</button>').join('');
    $$('#helpFilters button').forEach(b => b.addEventListener('click', () => { helpCat = b.dataset.cat; renderHelpFilters(); renderHelpList(); }));
  }
  function renderHelpList() {
    const l = helps().filter(x => helpCat==='全部' || x.cat===helpCat);
    $('#helpList').innerHTML = l.length ? l.map(q =>
      '<div class="help-card" data-id="' + esc(q.id) + '">' +
      '<div class="help-top"><span class="help-cat">' + esc(q.cat) + '</span><h3>' + esc(q.title) + '</h3>' +
      '<span class="help-meta">' + esc(q.author) + ' · ' + esc(dayStr(q.ts)) + '</span></div>' +
      '<div class="help-body">' + esc(q.body) + '</div>' +
      '<div class="help-foot"><button class="help-link" data-open="' + esc(q.id) + '">查看回答（' + q.answers.length + '）</button>' +
      '<button class="report-link" data-report="1">举报</button></div>' +
      '<div class="help-answers" id="ans-' + esc(q.id) + '"></div></div>'
    ).join('') : '<div class="empty-state">还没有求助，可以发起第一个</div>';
    $$('#helpList [data-open]').forEach(b => b.addEventListener('click', () => toggleAnswers(b.dataset.open)));
    $$('#helpList [data-report]').forEach(b => b.addEventListener('click', () => toast('已记录，我们会处理')));
  }
  function toggleAnswers(id) {
    const box = $('#ans-' + id); if (!box) return;
    const open = box.classList.toggle('open');
    if (!open) return;
    const q = helps().find(x => x.id === id); if (!q) return;
    box.innerHTML = q.answers.length ? q.answers.map((a,i) =>
      '<div class="answer"><div class="a-ava">' + esc(a.name[0] || '同') + '</div><div class="a-body">' +
      '<div class="a-name">' + esc(a.name) + (q.mine ? ' <button class="report-link" data-adopt="' + i + '">采纳</button>' : '') + '</div>' +
      '<div class="a-text">' + esc(a.text) + '</div>' + (a.adopted ? '<div class="a-adopt">✓ 提问者已采纳</div>' : '') +
      '</div></div>').join('') : '<div style="font-size:13px;color:#8a817a;margin-bottom:10px">还没有人回答，可以过段时间再看看</div>';
    box.insertAdjacentHTML('beforeend',
      '<div class="answer-form"><input id="ansInput-' + esc(id) + '" placeholder="写下你的回答…"><button class="btn-sm primary" data-send="' + esc(id) + '">回答</button></div>');
    const send = $('[data-send="' + id + '"]', box);
    send.onclick = () => {
      const inp = $('#ansInput-' + id, box), t = inp.value.trim();
      if (!t) { toast('先写点内容'); return; }
      const qq = helps(), target = qq.find(x => x.id === id);
      target.answers.push({name:(settings().publicInfo && myProfile && myProfile.name) ? myProfile.name : '同学', text:t, ts:Date.now(), adopted:false});
      store.set('tp2_helps', qq); track('help','回答了一条求助'); renderHelpList();
      const nb = $('#ans-' + id); if (nb) { nb.classList.add('open'); }
      toggleAnswers(id); toggleAnswers(id);
      toast('回答已发布');
    };
    $$('[data-adopt]', box).forEach(b => b.addEventListener('click', () => {
      const qq = helps(), target = qq.find(x => x.id === id);
      target.answers.forEach((a,i) => a.adopted = (i === +b.dataset.adopt));
      store.set('tp2_helps', qq); renderHelpList();
      const nb = $('#ans-' + id); if (nb) nb.classList.add('open'); toggleAnswers(id);
      toast('已采纳');
    }));
  }
  mkOverlay('helpAskOverlay',
    '<h3>我要提问</h3><div class="to">答案来自其他同学，仅供参考</div>' +
    '<label>类别</label><select id="helpCatSel">' + HELP_CATS.slice(1).map(c => '<option>' + esc(c) + '</option>').join('') + '</select>' +
    '<label>问题标题</label><input id="helpTitle" placeholder="一句话说清你的问题">' +
    '<label>具体情况</label><textarea id="helpBody" placeholder="写清楚一点，别人更容易帮到你"></textarea>' +
    '<label style="display:flex;align-items:center;gap:8px;font-weight:500"><input type="checkbox" id="helpAnon" style="width:auto" checked> 匿名发布</label>' +
    '<div class="modal-acts"><button class="btn ghost" id="helpAskCancel">取消</button><button class="btn primary" id="helpAskSend">发布</button></div>');
  $('#helpAskBtn').addEventListener('click', () => openOverlay('helpAskOverlay'));
  $('#helpAskCancel').onclick = () => closeOverlay('helpAskOverlay');
  $('#helpAskSend').onclick = () => {
    const title = $('#helpTitle').value.trim(), body = $('#helpBody').value.trim();
    if (!title || !body) { toast('标题和内容都要填'); return; }
    const l = helps();
    l.unshift({id:'h' + Date.now(),cat:$('#helpCatSel').value,title:title,body:body,
      author:$('#helpAnon').checked?'匿名同学':((myProfile&&myProfile.name)||'同学'),
      ts:Date.now(),mine:true,answers:[]});
    store.set('tp2_helps', l); closeOverlay('helpAskOverlay');
    $('#helpTitle').value=''; $('#helpBody').value='';
    helpCat='全部'; renderHelpFilters(); renderHelpList();
    track('help','发布了一条求助'); toast('已发布');
  };
  renderHelpFilters(); renderHelpList();

  /* ============ 今日回顾 ============ */
  function renderReview() {
    const s = settings();
    $('#reviewOff').checked = !s.track;
    if (!s.track) {
      $('#reviewList').innerHTML = '<div class="review-off-tip">回顾已关闭，不再记录与展示足迹。<br>想重新开启可到「我的」页面打开「记录使用足迹」。</div>';
      return;
    }
    const l = todayTracks();
    $('#reviewList').innerHTML = l.length ? l.map(x =>
      '<div class="review-item"><span class="ri-dot"></span><div><div class="ri-text">' + esc(x.text) + '</div><div class="ri-time">' + nowStr(x.ts) + '</div></div></div>'
    ).join('') : '<div class="empty-state">今天还没有使用记录</div>';
    $('#reviewText').value = store.get('tp2_review_note', '');
  }
  $('#reviewOff').addEventListener('change', e => {
    setSetting('track', !e.target.checked); renderReview(); renderMePage();
    toast(e.target.checked ? '已关闭回顾' : '已开启回顾');
  });
  $('#reviewSave').onclick = () => {
    const v = $('#reviewText').value.trim();
    if (!v) { toast('还没有写内容'); return; }
    store.set('tp2_review_note', v);
    track('review','保存了一句记录');
    toast('已保存，只有你自己能看到');
  };
  $('#reviewClear').onclick = () => {
    store.set('tp2_review_note',''); store.set('tp2_tracks',[]);
    $('#reviewText').value=''; renderReview(); toast('已删除记录');
  };
  renderReview();

  /* ============ 我的 ============ */
  function renderMePage() {
    const s = settings(), p = myProfile;
    $('#meBigAva').textContent = (p && p.name) ? p.name[0] : '我';
    $('#meBigName').textContent = (p && p.name) ? p.name : '还没填昵称';
    $('#meBigBio').textContent = (p && p.bio) ? p.bio : '写一句话介绍一下自己吧';
    const tags = [].concat(meSel ? Array.from(meSel) : [], meCustom ? Array.from(meCustom) : []);
    $('#meBigTags').innerHTML = tags.length ? tags.slice(0,12).map(t => '<span class="tag">' + esc(t) + '</span>').join('') : '';
    $('#setPublic').checked = s.publicInfo;
    $('#setAccept').checked = s.accept;
    $('#setTrack').checked = s.track;
    const f = store.get('tp2_focus', []).filter(x => x.done).length;
    const stats = [
      [store.get('tp2_favs',[]).length, '收藏地点'],
      [f, '完成专注'],
      [helps().filter(x => x.mine).length, '我的求助'],
      [(typeof ii !== 'undefined' && ii.seen) ? ii.seen.length : 0, '回答过题目']
    ];
    $('#meStats').innerHTML = stats.map(x => '<div class="stat"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('');
  }
  $('#meEdit2').addEventListener('click', () => { openMe(); });
  $('#setPublic').addEventListener('change', e => { setSetting('publicInfo', e.target.checked); toast(e.target.checked?'资料已公开':'资料已设为不公开'); });
  $('#setAccept').addEventListener('change', e => { setSetting('accept', e.target.checked); toast(e.target.checked?'已接受搭子请求':'已关闭搭子请求'); });
  $('#setTrack').addEventListener('change', e => { setSetting('track', e.target.checked); renderReview(); renderMePage(); toast(e.target.checked?'已开启足迹记录':'已关闭足迹记录'); });
  renderMePage();

  /* ============ 与原功能联动：足迹 ============ */
  // 重新绑定发送请求按钮，记录真实发出的请求
  const origSendReq = window.sendReq;
  if (typeof origSendReq === 'function') {
    $('#reqSend').onclick = function () {
      const before = Object.keys(requests || {}).length;
      origSendReq();
      const after = Object.keys(requests || {}).length;
      if (after > before) track('find', '发起了一个搭子请求');
    };
  }
  // 回答「我也一样」后记录（事件委托在点击时查全局 answerII）
  if (typeof window.answerII === 'function') {
    const origAnswerII = window.answerII;
    window.answerII = function (i) {
      const before = (ii && ii.cur) ? ii.cur.pick : null;
      origAnswerII(i);
      const after = (ii && ii.cur) ? ii.cur.pick : null;
      if (before == null && after != null) track('ii', '回答了「我也一样」的一道题');
    };
  }

  go('home');
  // 专属 Logo 启动动画 → 淡出 → 主界面进入动画 → 清理状态类（动画只播一次）
  if (document.body.classList.contains('splash-on')) {
    setTimeout(() => {
      document.body.classList.remove('splash-on');
      document.body.classList.add('splash-exit', 'booting');
      setTimeout(() => {
        const sp = $('#splash');
        if (sp) sp.remove();
        document.body.classList.remove('splash-exit');
      }, 500);
      setTimeout(() => {
        document.body.classList.remove('booting');
        document.body.classList.add('booted');
      }, 2000);
    }, 1700);
  }
  console.log('同频第二阶段功能已加载');
})();
