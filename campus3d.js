/* 校园 3D 地图：纯 SVG 等轴测 + 自由旋转/缩放/平移，无外部依赖 */
(function () {
  const D = window.CAMPUS3D_DATA;
  const svg = document.querySelector('#view-map #campus3dMap');
  if (!D || !svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const VW = 900, VH = 620;
  let yaw = -0.55, squash = 0.6;
  let view = { x: 0, y: 0, w: VW, h: VH };
  let highlight = '';

  const C = {
    ground: '#E9E2D3', groundEdge: '#D3C7B3',
    green: '#B9CFAF', greenEdge: '#A6BE9B',
    track: '#C3D8B7', court: '#DED7C8',
    road: '#FBF7EF', roadEdge: '#E3D9C6',
    wallA: '#9C7C64', wallB: '#8B6B55',
    roof: '#B9B2A5', roofEdge: '#F6F0E3'
  };
  const POI_MATCH = [
    ['明德楼群', /明德/], ['宜园楼群', /宜园/], ['北区食堂', /北区食堂/],
    ['知行楼群', /知行/], ['信息楼', /信息楼/], ['教学四楼', /教学四楼/],
    ['图书馆', /图书馆/], ['档案馆', /藏书馆|档案/], ['学生活动中心', /学生活动中心/],
    ['中区食堂', /中区食堂/], ['西区食堂', /西区食堂/], ['田径场', /田径场/],
    ['篮球场', /篮球场/], ['校医院', /校医院/], ['教学一楼', /教学一楼/],
    ['教学二楼', /教学二楼/], ['教学三楼', /教学三楼/], ['友谊餐厅', /友谊餐厅/],
    ['是饭餐厅', /是饭餐厅/], ['品园楼群', /品园\d楼|品园楼群/],
    ['立德公寓', /立德公寓/], ['教二草坪', /教二草坪/], ['百家园', /百家林|百家园/]
  ];
  const POI_COLOR = {
    '教学楼': '#C08D6B', '食堂': '#D2A85F', '图书馆': '#7E9FB3',
    '宿舍': '#B3877A', '运动': '#8FB08A', '休闲': '#A8C39E', '生活服务': '#A9A69E'
  };

  function n(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function poiName(name) { const h = POI_MATCH.find(m => m[1].test(name)); return h ? h[0] : ''; }
  function poiGroup(name) {
    if (/食堂|餐厅/.test(name)) return '食堂';
    if (/图书馆|藏书/.test(name)) return '图书馆';
    if (/宿舍|公寓|品园/.test(name)) return '宿舍';
    if (/田径|篮球|运动/.test(name)) return '运动';
    if (/草坪|百家/.test(name)) return '休闲';
    if (/教学|明德|宜园|知行|信息/.test(name)) return '教学楼';
    return '生活服务';
  }
  function rot(x, y) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [x * c - y * s, x * s + y * c];
  }
  function projRaw(x, y, z) {
    const r = rot(x, y);
    return [r[0], r[1] * squash - (z || 0) * 1.35];
  }
  let base = { tx: 0, ty: 0, sc: 1 };
  function computeFit() {
    const c = [[0, 0], [1000, 0], [1000, 750], [0, 750]].map(p => projRaw(p[0], p[1], 0));
    const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    base.sc = Math.min(860 / (x1 - x0), 575 / (y1 - y0));
    base.tx = VW / 2 - (x0 + x1) / 2 * base.sc;
    base.ty = VH / 2 - (y0 + y1) / 2 * base.sc;
  }
  function P(x, y, z) {
    computeFit();
    const p = projRaw(x, y, z);
    return [base.tx + p[0] * base.sc, base.ty + p[1] * base.sc];
  }
  function pts(a) { return a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '); }
  function poly(parent, points, fill, extra) {
    const e = n('polygon', Object.assign({ points: pts(points), fill: fill }, extra || {}));
    parent.appendChild(e); return e;
  }
  function line(parent, points, stroke, width) {
    return parent.appendChild(n('polyline', {
      points: pts(points), fill: 'none', stroke: stroke, 'stroke-width': width,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    }));
  }
  function areaOf(points) {
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(s) / 2;
  }
  function label(parent, x, y, text, size, fill, weight) {
    const t = n('text', {
      x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'middle',
      'font-size': size, 'font-weight': weight || 600, fill: fill,
      stroke: '#FFF9EC', 'stroke-width': size > 11 ? 3 : 2, 'paint-order': 'stroke',
      'pointer-events': 'none', 'font-family': '"Microsoft YaHei","PingFang SC",sans-serif'
    });
    t.textContent = text; parent.appendChild(t); return t;
  }

  function render() {
    svg.replaceChildren();
    computeFit();
    svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h);

    const defs = n('defs');
    const f = n('filter', { id: 'groundShadow', x: '-30%', y: '-30%', width: '160%', height: '160%' });
    f.appendChild(n('feDropShadow', { dx: 0, dy: 9, stdDeviation: 11, 'flood-color': '#5b4b38', 'flood-opacity': .2 }));
    defs.appendChild(f); svg.appendChild(defs);

    const ground = n('g'), areas = n('g'), roads = n('g'), buildings = n('g'), labels = n('g');
    svg.append(ground, areas, roads, buildings, labels);

    poly(ground, [P(0,0,0), P(1000,0,0), P(1000,750,0), P(0,750,0)], C.ground,
      { stroke: C.groundEdge, 'stroke-width': 1.2, filter: 'url(#groundShadow)' });

    D.elements.forEach(e => {
      if (e.type === 'bld') return;
      const g = e.grid;
      if (e.type === 'track') {
        const p = [];
        for (let i = 0; i < 30; i++) {
          const t = i / 30 * Math.PI * 2;
          p.push(P((g[0]+g[2])/2 + (g[2]-g[0])/2*Math.cos(t), (g[1]+g[3])/2 + (g[3]-g[1])/2*Math.sin(t), .2));
        }
        poly(areas, p, C.track, { stroke: C.greenEdge, 'stroke-width': .8 });
      } else {
        poly(areas, [P(g[0],g[1],.2),P(g[2],g[1],.2),P(g[2],g[3],.2),P(g[0],g[3],.2)],
          e.type === 'court' ? C.court : C.green, { stroke: C.greenEdge, 'stroke-width': .7 });
      }
    });

    D.roads.forEach(r => {
      const g = r.grid, w = Math.max(2.6, (r.width || 14) * 0.46);
      if (r.type === 'diag') line(roads, [P(g[0],g[1],.6), P(g[2],g[3],.6)], C.road, w);
      else if (r.type === 'poly') line(roads, [P(g[0],g[1],.6), P(870,199,.6), P(g[2],g[3],.6)], C.road, w);
      else if (r.type === 'ring') {
        const p = [];
        for (let i = 0; i <= 30; i++) {
          const t = i / 30 * Math.PI * 2;
          p.push(P((g[0]+g[2])/2+(g[2]-g[0])/2*Math.cos(t), (g[1]+g[3])/2+(g[3]-g[1])/2*Math.sin(t), .6));
        }
        line(roads, p, C.road, w);
      } else {
        poly(roads, [P(g[0],g[1],.6),P(g[2],g[1],.6),P(g[2],g[3],.6),P(g[0],g[3],.6)], C.road,
          { stroke: C.roadEdge, 'stroke-width': .7 });
      }
    });

    const bs = D.elements.filter(e => e.type === 'bld').map(e => {
      const g = e.grid, r = rot((g[0]+g[2])/2, (g[1]+g[3])/2);
      return { e: e, depth: r[1] };
    }).sort((a, b) => a.depth - b.depth);

    const poiTop = {};
    bs.forEach(o => {
      const e = o.e, g = e.grid, z = e.height || 9;
      const corners = [[g[0],g[1]], [g[2],g[1]], [g[2],g[3]], [g[0],g[3]]];
      const bot = corners.map(p => P(p[0], p[1], 0));
      const top = corners.map(p => P(p[0], p[1], z));
      const faces = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const d = (rot(corners[i][0], corners[i][1])[1] + rot(corners[j][0], corners[j][1])[1]) / 2;
        faces.push({ d: d, pts: [bot[i], bot[j], top[j], top[i]] });
      }
      faces.sort((a, b) => a.d - b.d);
      faces.forEach((f, k) => poly(buildings, f.pts, k % 2 ? C.wallB : C.wallA));
      const poi = poiName(e.name);
      const roofFill = poi ? POI_COLOR[poiGroup(poi)] : C.roof;
      const isHi = poi && highlight === poi;
      const tp = poly(buildings, top, roofFill, {
        stroke: isHi ? '#E4572E' : C.roofEdge,
        'stroke-width': isHi ? 2.4 : 1,
        'stroke-opacity': isHi ? 1 : .75
      });
      tp.setAttribute('data-building', e.name);
      tp.setAttribute('class', 'c3d-building');
      if (poi) {
        tp.setAttribute('data-poi', poi);
        if (!poiTop[poi]) poiTop[poi] = { pts: top, name: poi, area: areaOf(top) };
      }
    });

    const placed = [];
    Object.keys(poiTop).map(k => poiTop[k]).sort((a, b) => b.area - a.area).forEach(o => {
      const name = o.name, g = n('g'), isHi = highlight === name;
      const cx = o.pts.reduce((a, p) => a + p[0], 0) / 4;
      const cy = o.pts.reduce((a, p) => a + p[1], 0) / 4;
      // 默认视图做简单避让，放大后全部显示
      if (view.w > 620 && !isHi) {
        const w = name.length * 11 + 6, h = 17;
        if (placed.some(p => Math.abs(p.cx - cx) < (p.w + w) / 2 + 3 && Math.abs(p.cy - cy) < (p.h + h) / 2 + 2)) return;
        placed.push({ cx: cx, cy: cy, w: w, h: h });
      }
      const hit = poly(g, o.pts, POI_COLOR[poiGroup(name)] || '#C08D6B', {
        opacity: isHi ? 1 : .9,
        stroke: isHi ? '#E4572E' : '#FFF9EC',
        'stroke-width': isHi ? 2.4 : 1,
        class: 'map-svg-hit c3d-poi',
        'data-poi': name
      });
      const t = n('text', {
        x: cx.toFixed(1), y: cy.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-size': isHi ? 15 : 12.5, 'font-weight': 700, fill: '#3A3026',
        stroke: '#FFF9EC', 'stroke-width': 3, 'paint-order': 'stroke',
        class: 'map-svg-hit c3d-poi' + (isHi ? ' map-svg-focus text-keep' : ''),
        'pointer-events': 'none', 'data-poi': name,
        'font-family': '"Microsoft YaHei","PingFang SC",sans-serif'
      });
      t.textContent = name;
      g.append(hit, t); labels.appendChild(g);
    });

    if (view.w < 640) {
      D.road_texts.forEach(rt => rt.chars.forEach(c => {
        const p = P(c.grid[0], c.grid[1], 1.2);
        label(labels, p[0], p[1], c.char, 9, '#6A6052', 600);
      }));
    }
  }

  // 左键拖动旋转（内容跟手），右键/中键/Shift 拖动平移，滚轮缩放
  let drag = null;
  function basePoint(e) {
    const r = svg.getBoundingClientRect();
    return [
      view.x + (e.clientX - r.left) / r.width * view.w,
      view.y + (e.clientY - r.top) / r.height * view.h
    ];
  }
  svg.addEventListener('pointerdown', e => {
    const pan = e.button === 1 || e.button === 2 || e.shiftKey;
    const hit = e.target.closest ? e.target.closest('[data-poi]') : null;
    const bHit = e.target.closest ? e.target.closest('[data-building]') : null;
    drag = { mode: pan ? 'pan' : 'rotate', x: e.clientX, y: e.clientY, yaw: yaw, squash: squash,
             vx: view.x, vy: view.y, moved: false,
             poi: hit ? hit.getAttribute('data-poi') : '',
             building: bHit ? bHit.getAttribute('data-building') : '' };
    svg.setPointerCapture(e.pointerId);
    if (pan) e.preventDefault();
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    drag.moved = true;
    if (drag.mode === 'pan') {
      const r = svg.getBoundingClientRect();
      view.x = drag.vx - dx / r.width * view.w;
      view.y = drag.vy - dy / r.height * view.h;
    } else {
      yaw = drag.yaw - dx * 0.009;
      squash = Math.max(0.28, Math.min(0.92, drag.squash - dy * 0.003));
    }
    render();
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) return;
    if (d.poi && window.openCampusPoi) window.openCampusPoi(d.poi);
    else if (d.building && window.openCampusBuilding) window.openCampusBuilding(d.building);
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('contextmenu', e => e.preventDefault());
  svg.addEventListener('selectstart', e => e.preventDefault());
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const p = basePoint(e);
    const nw = Math.max(150, Math.min(VW, view.w * (e.deltaY < 0 ? 0.82 : 1.22)));
    const nh = nw * VH / VW;
    const rx = (p[0] - view.x) / view.w, ry = (p[1] - view.y) / view.h;
    view = { x: p[0] - rx * nw, y: p[1] - ry * nh, w: nw, h: nh };
    render();
  }, { passive: false });

  const bar = document.createElement('div');
  bar.className = 'c3d-controls';
  bar.innerHTML = '<span class="c3d-hint">拖动旋转 · 右键/Shift 拖动平移 · 滚轮缩放</span>' +
    '<button type="button" id="c3dZoomOut" title="缩小">−</button>' +
    '<button type="button" id="c3dReset">重置</button>' +
    '<button type="button" id="c3dZoomIn" title="放大">+</button>';
  svg.parentElement.appendChild(bar);
  bar.querySelector('#c3dReset').onclick = () => {
    yaw = -0.55; squash = 0.6; view = { x: 0, y: 0, w: VW, h: VH }; highlight = ''; render();
  };
  function zoomAtCenter(f) {
    const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    const nw = Math.max(150, Math.min(VW, view.w * f)), nh = nw * VH / VW;
    const rx = (cx - view.x) / view.w, ry = (cy - view.y) / view.h;
    view = { x: cx - rx * nw, y: cy - ry * nh, w: nw, h: nh };
    render();
  }
  bar.querySelector('#c3dZoomIn').onclick = () => zoomAtCenter(0.8);
  bar.querySelector('#c3dZoomOut').onclick = () => zoomAtCenter(1.25);

  window.campus3d = {
    reset: function () { yaw = -0.55; squash = 0.6; view = { x: 0, y: 0, w: VW, h: VH }; highlight = ''; render(); },
    focus: function (name) { highlight = name || ''; render(); }
  };
  render();
})();
