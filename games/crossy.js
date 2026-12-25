// ===== CROSSY CAT — The Royal Crossing =====
// Run from the palace garden toward the water: hop over garden paths full of
// carriages, horses, corgis and guards, then across the pond on lily pads and flower rafts.
(function(){
  const R = document.getElementById('rv-host').shadowRoot;
  const $ = id => R.getElementById(id);
  const CATS = {
    Tesla:    {name:'Lady Tesla Diana', title:'The Lady',    img:'media/cat-tesla.png',    lives:3, power:'decree',
               ability:'Royal Decree: freezes every hazard for 3 seconds', cd:15},
    Berlioz:  {name:'Berlioz', title:'The Knight',   img:'media/cat-berlioz.png',  lives:3, power:'pounce',
               ability:'Pounce: next hop leaps two lanes at once', cd:6},
    OMalley:  {name:"O'Malley", title:'The Jester', img:'media/cat-omalley.png',  lives:4, power:'ninelives',
               ability:'Nine Lives: starts with 4 lives, +1 life every 30 lanes', cd:0},
    Kableton: {name:'Kableton', title:'The Lord',img:'media/cat-kableton.png', lives:3, power:'shield',
               ability:'Royal Shield: 4 seconds untouchable, even on water', cd:15}
  };
  const ORDER = ['Tesla','Berlioz','OMalley','Kableton'];
  // Drawn size of each cat on the board, so all four look the same size: Berlioz's art is a long
  // side view with a tall tail (small body for its height); Tesla's is an upright front view.
  const DRAW = {Tesla:0.92, Berlioz:1.2, OMalley:1, Kableton:1};
  const imgs = {}; ORDER.forEach(k => { const i = new Image(); i.src = CATS[k].img; imgs[k] = i; });
  const W = 480, H = 640, GOAL = 1000;
  // Everything on the board is drawn SC times bigger than the original layout (COLS = 9, RH = 53).
  // Fewer, wider columns and taller lanes keep the bigger sprites inside their lanes.
  const SC = 1.3, COLS = 7, CW = W/COLS, RH = 53*SC;
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const cv = $('c-canvas'); cv.width = W*DPR; cv.height = H*DPR;
  const g = cv.getContext('2d'); g.setTransform(DPR,0,0,DPR,0,0);
  let chosen = null, S = null, raf = 0;
  let best = +(localStorage.getItem('crossyBest') || 0);

  // ---------- lanes ----------
  const HAZ = {             // w in cells, speed range
    carriage:{w:218*SC/CW, sp:[55,95]}, horse:{w:1.5, sp:[90,140]}, dog:{w:0.8, sp:[130,190]}, guard:{w:0.7, sp:[30,50]}
  };
  function makeLane(row){
    if(row < 3) return {type:'garden', items:[]};
    const diff = Math.min(1, row/150), r = Math.random();
    const type = r < 0.22 ? 'garden' : r < 0.70 ? 'path' : 'pond';
    const dir = Math.random() < 0.5 ? -1 : 1, L = {type, dir, items:[]};
    if(type === 'path'){
      const kinds = ['carriage','horse','dog','guard'].filter(k => k !== 'dog' || row > 8);
      L.kind = kinds[Math.floor(Math.random()*kinds.length)];
      const h = HAZ[L.kind];
      L.speed = (h.sp[0] + Math.random()*(h.sp[1]-h.sp[0])) * (1 + diff*0.8);
      // carriage rigs are long now, so at most two per lane (three would overlap)
      const n = L.kind === 'guard' ? 3 : L.kind === 'carriage' ? 1 + Math.floor(Math.random()*1.6) : 1 + Math.floor(Math.random()*(2 + diff*1.5));
      for(let i=0;i<n;i++) L.items.push({x: i*(W+CW*3)/n + Math.random()*30, w: CW*h.w, ph: Math.random()*6});
    } else if(type === 'pond'){
      L.speed = 35 + Math.random()*40 + diff*35;
      L.kind = Math.random() < 0.5 ? 'lily' : 'raft';
      const n = L.kind === 'lily' ? 4 + Math.floor(Math.random()*2) : 2 + Math.floor(Math.random()*2);
      const wcells = L.kind === 'lily' ? 1 : 2 + Math.floor(Math.random()*2);
      for(let i=0;i<n;i++) L.items.push({x: i*(W+CW*2)/n + Math.random()*20, w: CW*wcells, seed: Math.random()});
    } else {
      for(let c=0;c<COLS;c++) if(c !== START && Math.random() < 0.13) L.items.push({col:c, kind: Math.random()<0.5 ? 'topiary' : 'roses', scale: 0.7 + Math.random()*0.6});
    }
    return L;
  }
  const lane = row => S.lanes[row] || (S.lanes[row] = makeLane(row));
  const START = Math.floor(COLS/2);   // centre column: 3 of 7
  const blocked = (row,col) => { const L = lane(row); return L.type === 'garden' && L.items.some(b => b.col === col); };

  // ---------- screens ----------
  function stop(){ if(S) S.running = false; if(raf) cancelAnimationFrame(raf); raf = 0; }
  function show(id){ ['c-story','c-select','c-play','c-end'].forEach(k => $(k).classList.toggle('hidden', k !== id)); }
  const startBtn = () => R.querySelector('#c-select button[onclick="crossyStart()"]');
  function renderPicker(){
    const box = $('c-cats'); box.innerHTML = '';
    ORDER.forEach(id => {
      const d = document.createElement('div');
      d.className = 'catpick' + (id === chosen ? ' sel' : '');
      d.onclick = () => { chosen = id; renderPicker(); };
      const im = document.createElement('img'); im.src = CATS[id].img; im.alt = CATS[id].name + ', ' + CATS[id].title; im.dataset.cat = id;
      im.style.cssText = 'height:120px;width:auto;max-width:100%;object-fit:contain;margin:0 auto;';
      const n = document.createElement('div'); n.className = 'n'; n.textContent = CATS[id].name;
      const t = document.createElement('div'); t.className = 't'; t.textContent = CATS[id].title;
      t.style.cssText = 'font-style:italic;font-weight:700;color:#FFD700;font-size:.8rem;letter-spacing:.04em;margin-top:1px;';
      const a = document.createElement('div'); a.className = 'a'; a.textContent = CATS[id].ability;
      d.append(im, n, t, a); box.appendChild(d);
    });
    const b = startBtn(); b.disabled = !chosen;
    R.querySelector('#c-select .sub').textContent = chosen ? CATS[chosen].name + ', ' + CATS[chosen].title + ', is ready. Begin the Royal Crossing!' : 'Choose your cat for the Royal Crossing';
  }
  function showCrossy(){
    stop(); _back();
    $('menu').classList.add('hidden'); $('crossy-view').classList.remove('hidden');
    chosen = null; show('c-story'); renderPicker();
  }
  function showCrossySelect(){
    stop(); $('menu').classList.add('hidden'); $('crossy-view').classList.remove('hidden');
    show('c-select'); renderPicker();
  }
  function crossyQuit(){ window.backToMenu(); }

  function crossyStart(){
    if(!chosen) return;
    stop();
    const c = CATS[chosen];
    S = {c, lanes:{}, row:0, col:START, x:START*CW, fromX:START*CW, fromRow:0, hopT:1, lives:c.lives, maxRow:0, cam:0,
         inv:0, flash:0, freeze:0, shield:0, pounce:false, cool:0, running:true, last:performance.now(), t:0};
    for(let r=0;r<20;r++) lane(r);
    show('c-play');
    hud('Run for the water! Dodge the carriages, horses and hounds.');
    if(!(window.Pager && Pager.isPhone())) $('c-play').scrollIntoView({block:'start'});
    raf = requestAnimationFrame(loop);
  }
  function hud(msg){
    $('c-jumps').textContent = S.maxRow;
    $('c-msg').textContent = msg !== undefined ? msg : 'Lives ' + '\u2665'.repeat(Math.max(0,S.lives)) + '  \u00b7  Best ' + best;
    const b = $('c-power'), c = S.c;
    if(c.power === 'ninelives'){ b.disabled = true; b.textContent = 'Nine Lives (passive)'; }
    else { b.disabled = S.cool > 0; b.textContent = S.cool > 0 ? 'Power ' + Math.ceil(S.cool) + 's'
      : {decree:'Royal Decree', pounce:'Pounce', shield:'Royal Shield'}[c.power]; }
  }
  function crossyPower(){
    if(!S || !S.running || S.cool > 0 || S.c.power === 'ninelives') return;
    const p = S.c.power;
    if(p === 'decree'){ S.freeze = 3; hud('By royal decree, the realm stands still!'); }
    if(p === 'shield'){ S.shield = 4; hud('The Royal Shield glows!'); }
    if(p === 'pounce'){ S.pounce = true; hud('Pounce ready: your next hop leaps two lanes.'); }
    S.cool = S.c.cd; hud($('c-msg').textContent);
  }
  function crossyMove(d){            // -1 left, 0 forward, 1 right, 2 back
    if(!S || !S.running || S.hopT < 1) return;
    let row = S.row, col = Math.round(S.x / CW);
    if(d === 0){ row += (S.pounce ? 2 : 1); }
    else if(d === 2) row = Math.max(0, row-1); else col += d;
    if(col < 0 || col >= COLS || blocked(row,col)) return;
    if(d === 0 && S.pounce) S.pounce = false;
    S.fromX = S.x; S.fromRow = S.row; S.row = row; S.col = col; S.hopT = 0;
    if(row > S.maxRow){
      const before = S.maxRow; S.maxRow = row;
      if(S.c.power === 'ninelives' && Math.floor(row/30) > Math.floor(before/30)){ S.lives++; hud('Nine Lives! A life is restored.'); }
      if(S.maxRow > best){ best = S.maxRow; try{ localStorage.setItem('crossyBest', best); }catch(e){} }
      $('c-jumps').textContent = S.maxRow;
    }
  }
  function hit(why){
    if(S.inv > 0 || S.shield > 0) return;
    S.lives--; S.flash = 1; S.inv = 1.5;
    if(S.lives <= 0) return end(false, why);
    let r = S.row; while(r > 0 && lane(r).type !== 'garden') r--;
    S.row = S.fromRow = r; S.col = START; S.x = S.fromX = START*CW; S.hopT = 1;
    hud(why + ' Lives left: ' + S.lives + '.');
  }
  function end(won, why){
    stop(); show('c-end');
    $('c-result').textContent = won ? 'A thousand lanes!' : (why || 'The crossing has claimed you.');
    $('c-summary').textContent = (won ? S.c.name + ', ' + S.c.title + ', reaches the royal water in triumph. ' : '') + 'Lanes crossed: ' + S.maxRow + '.  Best: ' + best + '.';
  }

  // ---------- loop ----------
  function loop(now){
    if(!S || !S.running) return;
    const dt = Math.min(0.05, (now - S.last)/1000); S.last = now; S.t += dt;
    const frozen = S.freeze > 0, md = frozen ? 0 : dt;
    const top = Math.floor(S.cam/RH) + Math.ceil(H/RH) + 2;
    for(let r = Math.max(0, Math.floor(S.cam/RH)-2); r <= top; r++){
      const L = lane(r); if(L.type === 'garden') continue;
      L.items.forEach(it => {
        it.x += L.dir * L.speed * md;
        if(L.dir > 0 && it.x > W + CW) it.x -= W + CW*2 + it.w;
        if(L.dir < 0 && it.x + it.w < -CW) it.x += W + CW*2 + it.w;
      });
    }
    if(S.hopT < 1){ S.hopT = Math.min(1, S.hopT + dt*7); S.x = S.fromX + (S.col*CW - S.fromX)*S.hopT; }
    const L = lane(S.row), cx = S.x + CW/2;
    if(S.hopT >= 1 && L.type === 'pond'){
      const pad = L.items.find(it => cx > it.x + 2 && cx < it.x + it.w - 2);
      if(!pad && S.shield <= 0) hit('Splash! Into the royal pond.');
      else if(pad){
        S.x += L.dir * L.speed * md; S.fromX = S.x; S.col = Math.round(S.x/CW);
        if(S.x < -CW/2 || S.x > W - CW/2) hit('Swept off by the current.');
      }
    }
    if(S.shield > 0 && (S.x < 0 || S.x > W-CW)){ S.x = Math.max(0, Math.min(W-CW, S.x)); S.fromX = S.x; }
    if(L.type === 'path' && L.items.some(it => cx + CW*0.3 > it.x && cx - CW*0.3 < it.x + it.w))
      hit({carriage:'Run down by a royal carriage!', horse:'Trampled by a galloping horse!', dog:'Caught by the palace corgis!', guard:'Arrested by the royal guard!'}[L.kind]);
    if(!S.running) return;
    if(S.maxRow >= GOAL) return end(true);
    const prevCool = Math.ceil(S.cool);
    S.inv = Math.max(0,S.inv-dt); S.flash = Math.max(0,S.flash-dt*2);
    S.freeze = Math.max(0,S.freeze-dt); S.shield = Math.max(0,S.shield-dt); S.cool = Math.max(0,S.cool-dt);
    if(Math.ceil(S.cool) !== prevCool) hud(S.cool === 0 ? undefined : $('c-msg').textContent);
    const target = Math.max(0, (S.row - 3)*RH); S.cam += (target - S.cam)*Math.min(1, dt*6);
    draw();
    raf = requestAnimationFrame(loop);
  }

  // ---------- drawing ----------
  const yOf = row => H - (row+1)*RH + S.cam;
  const GOLD = '#C9A84C';
  const rnd = n => { const v = Math.sin(n*127.1 + 311.7)*43758.5453; return v - Math.floor(v); };
  function shadow(x, y, rx, ry, a){ g.fillStyle = 'rgba(20,12,4,' + (a === undefined ? .24 : a) + ')'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI*2); g.fill(); }
  function drawGardenLane(r, y){
    const base = g.createLinearGradient(0, y, 0, y + RH);
    base.addColorStop(0, r % 2 ? '#1b4722' : '#1f5028'); base.addColorStop(1, r % 2 ? '#235a2b' : '#276230');
    g.fillStyle = base; g.fillRect(0, y, W, RH);
    // mown stripes
    g.fillStyle = 'rgba(255,255,255,.045)'; for(let c=0;c<COLS;c+=2) g.fillRect(c*CW, y, CW, RH);
    g.fillStyle = 'rgba(0,0,0,.06)'; for(let c=1;c<COLS;c+=2) g.fillRect(c*CW, y, CW, RH);
    // grass blades
    g.strokeStyle = 'rgba(150,210,120,.28)'; g.lineWidth = 1; g.lineCap = 'round';
    for(let k=0;k<34;k++){
      const bx = rnd(r*71 + k*3.3)*W, by = y + 6 + rnd(r*37 + k*5.1)*(RH - 10), h = 3 + rnd(k + r)*3;
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - 1.5, by - h*0.6, bx - 2.5, by - h);
      g.moveTo(bx, by); g.quadraticCurveTo(bx + 1.2, by - h*0.6, bx + 2.2, by - h*0.9); g.stroke();
    }
    // tiny wildflowers
    for(let k=0;k<5;k++){
      const fx = rnd(r*13 + k*9.7)*W, fy = y + 8 + rnd(r*29 + k*4.4)*(RH - 16);
      g.fillStyle = ['rgba(255,220,120,.75)','rgba(255,255,255,.7)','rgba(243,166,192,.75)'][k % 3];
      g.beginPath(); g.arc(fx, fy, 1.5, 0, Math.PI*2); g.fill();
    }
    // soft shading where the lane meets the one above
    const sh = g.createLinearGradient(0, y, 0, y + 7); sh.addColorStop(0, 'rgba(0,0,0,.18)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, y, W, 7);
  }
  const STONE = ['#c2ad82','#b9a378','#cbb78d','#b29c70','#c6b186'];
  function drawPathLane(r, y){
    g.fillStyle = '#7d6a48'; g.fillRect(0, y, W, RH);          // mortar between the cobbles
    const rows = 4, sh = (RH - 4) / rows, sw = 24;
    for(let j=0;j<rows;j++){
      const off = (j % 2) * sw/2 + (r % 3) * 5;
      for(let i=-1; i*sw + off < W + sw; i++){
        const x = i*sw + off, yy = y + 2 + j*sh, k = rnd(r*101 + j*17 + i*7.3);
        g.fillStyle = STONE[Math.floor(k*STONE.length)];
        rr(x + 1.2, yy + 1, sw - 2.4, sh - 2, 3.2); g.fill();
        g.fillStyle = 'rgba(255,245,215,.22)'; rr(x + 2.4, yy + 1.8, sw - 5, (sh - 2)*0.38, 2); g.fill();   // worn top highlight
        g.fillStyle = 'rgba(70,50,25,.16)'; g.fillRect(x + 2.4, yy + sh - 2.6, sw - 5, 1.2);                // lower edge shade
      }
    }
    // kerb stones along both edges, gold trim outside them
    g.fillStyle = '#a08c64'; g.fillRect(0, y + 2, W, 3); g.fillRect(0, y + RH - 5, W, 3);
    g.fillStyle = 'rgba(60,42,20,.35)'; for(let x = (r*11) % 20; x < W; x += 20){ g.fillRect(x, y + 2, 1, 3); g.fillRect(x + 10, y + RH - 5, 1, 3); }
    g.fillStyle = GOLD; g.fillRect(0, y, W, 2); g.fillRect(0, y + RH - 2, W, 2);
  }
  function drawPondLane(r, y, dir){
    const water = g.createLinearGradient(0, y, 0, y + RH);
    water.addColorStop(0, '#0e3152'); water.addColorStop(0.5, '#164a72'); water.addColorStop(1, '#0f3557');
    g.fillStyle = water; g.fillRect(0, y, W, RH);
    // deeper patches
    g.fillStyle = 'rgba(4,18,36,.18)';
    for(let k=0;k<4;k++){ const px = rnd(r*19 + k*6.1)*W, py = y + 10 + rnd(r*23 + k)*(RH - 20); g.beginPath(); g.ellipse(px, py, 26, 6, 0, 0, Math.PI*2); g.fill(); }
    // drifting ripple lines and sparkles
    const drift = S.t * 14 * dir;
    for(let i=0;i<7;i++){
      const yy = y + 8 + (i % 4) * (RH - 16) / 3.2 + Math.sin(S.t*1.6 + i + r)*1.2;
      const xx = ((i*83 + r*37) + drift + W*2) % (W + 40) - 20, len = 18 + (i % 3) * 8;
      g.strokeStyle = 'rgba(190,225,255,' + (0.16 + (i % 2) * 0.08) + ')'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + len/2, yy - 2.2, xx + len, yy); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.35)';
    for(let k=0;k<5;k++){ const sx = ((rnd(r*7 + k*3.9)*W) + drift*0.6 + W) % W, sy = y + 6 + rnd(r*3 + k*8.2)*(RH - 12);
      if(Math.sin(S.t*3 + k*2 + r) > 0.3){ g.fillRect(sx - 2, sy - 0.5, 4, 1); g.fillRect(sx - 0.5, sy - 2, 1, 4); } }
    // stone edging
    g.fillStyle = '#8d7a55'; g.fillRect(0, y, W, 2.5); g.fillRect(0, y + RH - 2.5, W, 2.5);
    g.fillStyle = 'rgba(40,28,12,.35)'; for(let x = (r*9) % 18; x < W; x += 18){ g.fillRect(x, y, 1, 2.5); g.fillRect(x + 9, y + RH - 2.5, 1, 2.5); }
  }
  function rr(x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
  function crown(x,y,s,col){ g.fillStyle = col || GOLD; g.beginPath(); g.moveTo(x-s,y); g.lineTo(x-s,y-s*0.8); g.lineTo(x-s*0.5,y-s*0.35); g.lineTo(x,y-s); g.lineTo(x+s*0.5,y-s*0.35); g.lineTo(x+s,y-s*0.8); g.lineTo(x+s,y); g.closePath(); g.fill(); }
  // Carriage + harness horse + coachman, laid out in a local frame that faces right:
  // u runs 0..it.w across the whole rig, v is the height above the lane's ground line.
  // The rig is CARR_W wide in art units and is scaled by K = SC so it matches the bigger board.
  const CARR = {body:124, gap:14, horse:80};
  const CARR_W = CARR.body + CARR.gap + CARR.horse;
  function drawCarriage(it,y,dir){
    const w = it.w, gy = y + RH - 5, k = w / CARR_W;        // k follows the hitbox width
    const ox = dir > 0 ? it.x : it.x + w;
    const P = (u,v) => [ox + dir*u*k, gy + v*k];
    g.save(); g.translate(ox, gy); g.scale(dir * k, k);
    const B = CARR.body, top = -58, bot = -19;
    // wheels
    [20, B-20].forEach(wx => {
      g.fillStyle = '#111'; g.beginPath(); g.arc(wx, -11, 11, 0, Math.PI*2); g.fill();
      g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
      g.strokeStyle = 'rgba(201,168,76,.75)'; g.lineWidth = 1;
      for(let a=0;a<4;a++){ const t = a*Math.PI/4 + 0.4; g.beginPath(); g.moveTo(wx - Math.cos(t)*9, -11 - Math.sin(t)*9); g.lineTo(wx + Math.cos(t)*9, -11 + Math.sin(t)*9); g.stroke(); }
      g.fillStyle = GOLD; g.beginPath(); g.arc(wx, -11, 2.4, 0, Math.PI*2); g.fill();
    });
    // carriage body
    g.fillStyle = '#5a0f1c'; rr(4, top, B-8, bot-top, 8); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 2.2; rr(4, top, B-8, bot-top, 8); g.stroke();
    g.strokeStyle = 'rgba(201,168,76,.8)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(9, bot-6); g.lineTo(B-9, bot-6); g.stroke();
    // window
    g.fillStyle = 'rgba(255,230,160,.38)'; rr(B/2-22, top+8, 32, 17, 3); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 1.1; rr(B/2-22, top+8, 32, 17, 3); g.stroke();
    crown(B/2-6, top, 9);
    // coachman on the front bench: legs, coat, arm, head, top hat
    const sx = B - 24;
    g.fillStyle = '#2a0710'; rr(sx-3, top-5, 24, 5, 2); g.fill();                 // bench
    g.fillStyle = '#15111c'; rr(sx+2, top-10, 14, 5, 2); g.fill();                // seated legs
    g.fillStyle = '#0b0907'; rr(sx+13, top-10, 6, 5, 1.5); g.fill();              // boot
    g.fillStyle = '#1f3d6e'; poly([[sx-1,top-9],[sx+2,top-27],[sx+12,top-27],[sx+15,top-9]]); g.fill();   // coat
    g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(sx+7, top-26); g.lineTo(sx+7, top-10); g.stroke();
    g.fillStyle = GOLD; [-23,-19,-15].forEach(yy => { g.beginPath(); g.arc(sx+7, top+yy, 0.9, 0, Math.PI*2); g.fill(); });
    g.strokeStyle = '#1f3d6e'; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx+11, top-24); g.lineTo(sx+20, top-18); g.stroke();  // arm
    g.fillStyle = '#f0c9a0'; g.beginPath(); g.arc(sx+20.5, top-17.5, 1.9, 0, Math.PI*2); g.fill();   // hand
    g.fillStyle = '#f0c9a0'; g.beginPath(); g.arc(sx+7, top-32, 5, 0, Math.PI*2); g.fill();          // head
    g.fillStyle = '#1a0e06'; g.beginPath(); g.arc(sx+9.2, top-32.5, 0.8, 0, Math.PI*2); g.fill();    // eye
    g.fillStyle = '#111'; rr(sx-1, top-38, 16, 2.6, 1); g.fill(); g.fillRect(sx+1.5, top-51, 11, 14);  // top hat
    g.fillStyle = GOLD; g.fillRect(sx+1.5, top-40.5, 11, 2.2);
    g.restore();
    // harness horse in front, same horse art
    const hs = 1.0, hcx = B + CARR.gap + CARR.horse/2;
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.4;
    let a = P(B-6, -30), b2 = P(hcx - 10*hs, -27*hs); g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b2[0],b2[1]); g.stroke();
    // reins from the coachman's hand to the horse's bit
    g.strokeStyle = '#3a2412'; g.lineWidth = 1;
    a = P(sx+20.5, top-17.5); b2 = P(hcx + 35.4*hs, -39.2*hs);
    g.beginPath(); g.moveTo(a[0],a[1]); g.quadraticCurveTo((a[0]+b2[0])/2, Math.max(a[1],b2[1]) + 6*k, b2[0], b2[1]); g.stroke();
    const hc = P(hcx, 0)[0];
    drawHorse({x: hc - CW*1.5/2, w: CW*1.5, ph: (it.ph||0) + 1.3, artScale: hs*k*80/(CW*1.5)}, y, dir);
  }

  function poly(pts){ g.beginPath(); pts.forEach((p,i)=> i ? g.lineTo(p[0],p[1]) : g.moveTo(p[0],p[1])); g.closePath(); }
  function bez(m, segs){ g.beginPath(); g.moveTo(m[0],m[1]); segs.forEach(s => g.bezierCurveTo(s[0],s[1],s[2],s[3],s[4],s[5])); g.closePath(); }
  // tapered two-segment limb from p0 (top) through joint p1 to foot p2
  function limb(pts, ws, col){
    g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
    for(let i=0;i<pts.length-1;i++){ g.lineWidth = (ws[i]+ws[i+1])/2; g.beginPath(); g.moveTo(pts[i][0],pts[i][1]); g.lineTo(pts[i+1][0],pts[i+1][1]); g.stroke(); }
  }
  function hoof(x, col){ g.fillStyle = col; g.beginPath(); g.moveTo(x-2.6,-3.4); g.lineTo(x+2.2,-3.4); g.lineTo(x+3,-0.4); g.lineTo(x-3,-0.4); g.closePath(); g.fill(); }
  function drawHorse(it,y,dir){
    const cx = it.x + it.w/2, gy = y + RH - 5, ph = S.t*13 + it.ph;
    const sw = Math.sin(ph), bob = Math.abs(Math.cos(ph))*1.1;
    const s = it.w/80 * (it.artScale === undefined ? 1 : it.artScale);   // standalone horses grow with the wider cells (~SC)
    g.save(); g.translate(cx, gy); g.scale(dir*s, s);
    g.fillStyle = 'rgba(40,25,10,.22)'; g.beginPath(); g.ellipse(-1, 1.5, 33, 3, 0, 0, Math.PI*2); g.fill();
    g.translate(0, -bob);
    const COAT = '#8a4b24', COATD = '#5e2f14', COATL = '#ab6736', BLACK = '#1c110b', HOOF = '#17110c';
    const FARC = '#4d2710', FARH = '#0e0a07';
    // ---- far legs ----
    const ff = sw*6, fh = -sw*6;
    limb([[-14,-25],[-14.5+ff*0.3,-13],[-15+ff,-3]], [5,3.4,2.8], FARC); hoof(-15+ff, FARH);
    limb([[15,-25],[19+fh*0.2,-17],[16.5+fh*0.6,-10],[16+fh,-3]], [7.5,4.6,3.4,2.8], FARC); hoof(16+fh, FARH);
    // ---- tail ----
    const tw = Math.sin(ph*0.5)*1.4;
    g.fillStyle = BLACK;
    bez([-26,-31], [[-31,-33,-35,-30,-35.5,-22+tw],[-36,-14+tw,-35,-6+tw,-33.5,-3+tw],[-31.5,-3+tw,-31,-6+tw,-31.5,-12+tw],[-32,-20,-31,-26,-27,-27],[-26.5,-28.5,-26,-30,-26,-31]]); g.fill();
    // ---- body ----
    const body = g.createLinearGradient(0, -40, 0, -14);
    body.addColorStop(0, COATL); body.addColorStop(0.5, COAT); body.addColorStop(1, COATD);
    g.fillStyle = body;
    bez([-27,-30], [[-29,-36.5,-24,-38.5,-18,-37.5],[-9,-37.2,3,-37,11,-36.8],   // back
                    [17,-36.8,21,-34,21.5,-28.5],                              // breast
                    [21.5,-22,17,-19,9,-18.3],                                 // chest to belly
                    [-2,-17.6,-15,-17.8,-23,-20],                              // belly
                    [-28,-22,-29,-26,-27,-30]]); g.fill();
    // muscle shading: haunch highlight, shoulder crease
    g.fillStyle = 'rgba(255,205,150,.20)'; g.beginPath(); g.ellipse(-18,-30.5,6.5,4.8,-0.25,0,Math.PI*2); g.fill();
    g.strokeStyle = 'rgba(45,18,6,.30)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(12.5,-34); g.quadraticCurveTo(10.5,-27,12,-20.5); g.stroke();
    g.strokeStyle = 'rgba(45,18,6,.22)'; g.beginPath(); g.moveTo(-11,-33); g.quadraticCurveTo(-13,-28,-12,-22); g.stroke();
    // ---- near hind leg (stifle -> gaskin -> hock -> cannon) ----
    const nh = sw*6;
    limb([[16,-25],[21.5-nh*0.2,-17.5],[17.5-nh*0.6,-10.5],[17-nh,-3]], [8.5,5,3.6,3], COATD);
    hoof(17-nh, HOOF);
    // ---- near foreleg ----
    const nf = -sw*6;
    limb([[-14,-25],[-14.5+nf*0.35,-13.5],[-15+nf,-3]], [6,3.8,3], COATD);
    hoof(-15+nf, HOOF);
    // ---- neck (arched crest) ----
    g.fillStyle = COAT;
    bez([9,-35.5], [[12,-40,17,-45,21.5,-48.5],[25,-49.5,27.5,-47.5,27,-45],[24.5,-41,22.5,-34,21,-27],[17.5,-27.5,14,-30,9,-35.5]]); g.fill();
    g.fillStyle = 'rgba(255,205,150,.14)'; g.beginPath(); g.ellipse(19,-38,2.2,6,-0.5,0,Math.PI*2); g.fill();
    // ---- mane along the crest ----
    g.fillStyle = BLACK;
    bez([8.5,-36.8], [[11.5,-41.5,16,-46.5,20.5,-50],[23,-51,25.5,-50.5,27,-49],[24.5,-48.2,22,-47.5,20,-45.5],[16.5,-42,13.5,-37.5,12,-34.5],[10.5,-34.8,9.3,-35.6,8.5,-36.8]]); g.fill();
    // forelock
    poly([[22.5,-49.5],[25,-52.5],[27.5,-48.5],[25.5,-47.5]]); g.fill();
    // ---- head: poll, forehead, nose, muzzle, chin, jaw ----
    g.fillStyle = COAT;
    bez([21.5,-48.5], [[24,-51,28,-50.8,30.5,-48.5],[33,-46,36,-43.5,38.3,-41.3],[39.6,-40.2,39.6,-38.4,38.2,-37.8],[36.4,-37.1,34.6,-37.6,33.4,-38.6],[31.5,-40,29.5,-41.3,27.8,-42.3],[25.5,-43.6,23.2,-44.8,21.8,-45.6],[21,-46.5,21,-47.6,21.5,-48.5]]); g.fill();
    // dark muzzle
    g.fillStyle = '#3d1f0d'; g.beginPath(); g.ellipse(37.2,-39.4,2.6,2,-0.6,0,Math.PI*2); g.fill();
    g.fillStyle = '#0a0604'; g.beginPath(); g.ellipse(37.9,-39.9,0.7,0.5,-0.6,0,Math.PI*2); g.fill();   // nostril
    g.strokeStyle = '#2a1408'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(36.6,-38.1); g.lineTo(34.4,-38.3); g.stroke(); // mouth
    // blaze
    g.strokeStyle = 'rgba(246,240,228,.9)'; g.lineWidth = 1.4; g.lineCap='round'; g.beginPath(); g.moveTo(27.6,-49.3); g.quadraticCurveTo(31,-45.5,34.6,-42.2); g.stroke();
    // ears
    g.fillStyle = COATD;
    bez([23,-49.8], [[22.4,-52.5,22.2,-54.5,22.6,-55.3],[23.8,-54.3,25.2,-52.3,25.8,-50.2]]); g.fill();
    bez([26,-49.6], [[26.3,-52.4,26.8,-54.4,27.5,-55.2],[28.4,-53.8,29.1,-51.8,29.2,-49.6]]); g.fill();
    g.fillStyle = '#8a5646'; poly([[26.8,-50.4],[27.4,-53.4],[28.4,-50.2]]); g.fill();
    // eye with brow
    g.fillStyle = '#0c0704'; g.beginPath(); g.ellipse(28.2,-46.4,1.25,1.45,-0.3,0,Math.PI*2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(28.6,-46.9,0.42,0,Math.PI*2); g.fill();
    // bridle: cheekpiece from ear to bit, noseband
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(25.8,-49.6); g.lineTo(35.4,-39.2); g.stroke();
    g.strokeStyle = GOLD; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(33.6,-43.6); g.lineTo(35.2,-40.6); g.stroke();
    g.fillStyle = GOLD; g.beginPath(); g.arc(35.4,-39.2,0.9,0,Math.PI*2); g.fill();
    // ---- royal saddle cloth & saddle ----
    g.fillStyle = '#4a2c6a';
    bez([-9.5,-37.4], [[-3,-37.5,3,-37.4,8.5,-37.3],[9.3,-33,9,-30,8.6,-26.8],[-3,-26.2,-6,-26.3,-10.2,-26.8],[-10.4,-30,-10.2,-33.5,-9.5,-37.4]]); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-10,-27.8); g.quadraticCurveTo(-1,-27.2,8.6,-27.8); g.stroke();
    g.fillStyle = GOLD; g.beginPath(); g.arc(-0.8,-32,1.5,0,Math.PI*2); g.fill();
    g.fillStyle = '#2b1738'; rr(-6.5,-38.6,12,2.8,1.2); g.fill();
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-7,-36.5); g.lineTo(-8,-19); g.stroke();  // girth hint
    g.restore();
  }

  function drawDog(it,y,dir){       // Pembroke Welsh corgi
    const cx = it.x + it.w/2, gy = y + RH - 6, ph = S.t*20 + it.ph;
    const sw = Math.sin(ph), bob = Math.abs(Math.sin(ph))*1.2;
    const s = it.w/42.7;   // corgis grow with the wider cells (~SC)
    g.save(); g.translate(cx, gy); g.scale(dir*s, s);
    g.fillStyle = 'rgba(40,25,10,.22)'; g.beginPath(); g.ellipse(-1, 1.2, 19, 2.4, 0, 0, Math.PI*2); g.fill();
    g.translate(0, -bob);
    const RED = '#d9822f', REDD = '#a85a1c', REDL = '#eea458', WHITE = '#f7f1e6', WHITED = '#cfc4b2';
    // far legs (short), slightly darker
    g.fillStyle = '#b3661f';
    rr(-13.5 + sw*2.2, -9.5, 3.4, 9.5, 1.5); g.fill(); rr(8.5 - sw*2.2, -9.5, 3.4, 9.5, 1.5); g.fill();
    // tail nub
    g.fillStyle = REDD; g.beginPath(); g.ellipse(-17.8, -16.5, 2.2, 1.8, -0.5, 0, Math.PI*2); g.fill();
    // body: long, low, level topline, deep chest
    const body = g.createLinearGradient(0, -22, 0, -6);
    body.addColorStop(0, REDL); body.addColorStop(0.55, RED); body.addColorStop(1, REDD);
    g.fillStyle = body;
    bez([-17.5,-14.5], [[-18.5,-19.5,-15,-21.3,-10,-21],[-3,-21,4,-21,8.5,-20.3],[11.5,-19.8,12.8,-17.5,12.6,-14],[12.6,-9.5,10,-7.3,5,-7],[-3,-6.8,-11,-6.8,-15,-8.3],[-17.5,-9.5,-18,-12,-17.5,-14.5]]); g.fill();
    // white underside (kept inside the body outline)
    g.fillStyle = WHITE;
    g.beginPath(); g.moveTo(-12,-8.2); g.bezierCurveTo(-6,-6.9,2,-6.9,7,-7.6); g.bezierCurveTo(10.5,-8.2,12.2,-9.6,12.4,-11.5);
    g.bezierCurveTo(10,-9.8,6,-9.2,1,-9.3); g.bezierCurveTo(-4,-9.4,-9,-9.2,-12,-8.2); g.closePath(); g.fill();
    // near legs: short, white socks with toes
    [[-11.5, -sw*2.2],[10.3, sw*2.2]].forEach(([lx, d]) => {
      g.fillStyle = RED; rr(lx + d*0.3, -10.5, 3.8, 6.5, 1.5); g.fill();
      g.fillStyle = WHITE; rr(lx + d, -5.6, 4, 5.6, 1.6); g.fill();
      g.strokeStyle = WHITED; g.lineWidth = 0.45; g.beginPath(); g.moveTo(lx+d+1.3,-2.6); g.lineTo(lx+d+1.3,-0.5); g.moveTo(lx+d+2.6,-2.6); g.lineTo(lx+d+2.6,-0.5); g.stroke();
    });
    // white neck & chest ruff
    g.fillStyle = WHITE;
    bez([7.5,-19.8], [[10,-20.4,12.5,-19,13,-16.5],[13.4,-13.5,12.6,-10.5,11,-8.4],[9.6,-8.2,8.4,-9,8,-10.5],[7.2,-13.5,6.8,-17,7.5,-19.8]]); g.fill();
    // head
    g.fillStyle = RED;
    bez([8.5,-21.5], [[8.5,-26,12,-28.2,16,-26.8],[18.6,-25.9,19.8,-24,20.2,-22.4],[22.5,-21.6,25.2,-20.2,25.9,-18.6],[26.2,-17.3,25,-16.3,23.2,-16.4],[20.5,-16.5,18.2,-17,16,-17.6],[12.8,-17.8,9.5,-19,8.5,-21.5]]); g.fill();
    // white muzzle
    g.fillStyle = WHITE; bez([20.4,-21.6], [[22.4,-21,24.9,-19.9,25.8,-18.6],[26.1,-17.4,24.9,-16.4,23.2,-16.5],[21.6,-16.6,20.4,-17.4,20,-18.8],[19.9,-19.8,20,-20.8,20.4,-21.6]]); g.fill();
    // blaze
    g.strokeStyle = WHITE; g.lineWidth = 1.7; g.lineCap='round'; g.beginPath(); g.moveTo(14.6,-26.9); g.quadraticCurveTo(16.6,-24,18.6,-21.6); g.stroke();
    // nose & mouth
    g.fillStyle = '#14100c'; g.beginPath(); g.ellipse(25.3,-18.4,1.15,0.95,0.2,0,Math.PI*2); g.fill();
    g.strokeStyle = '#5a2e10'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(24.9,-17.1); g.quadraticCurveTo(23.6,-16.6,22.2,-16.9); g.stroke();
    // eye
    g.fillStyle = '#1a0e06'; g.beginPath(); g.ellipse(17.8,-23.1,1.15,1.25,0,0,Math.PI*2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(18.2,-23.5,0.4,0,Math.PI*2); g.fill();
    // big upright ears
    g.fillStyle = REDD;
    bez([10.8,-26.2], [[10.2,-29.5,10,-32.5,10.6,-34],[12.6,-32.4,14.6,-29.8,15.6,-27.4]]); g.fill();
    bez([15,-27.4], [[15.8,-30.4,16.6,-33.2,17.6,-34.4],[19,-32.4,19.8,-28.8,19.8,-25.9]]); g.fill();
    g.fillStyle = '#f0b9a0';
    poly([[11.6,-27.4],[11.3,-32],[14.4,-27.9]]); g.fill();
    poly([[16.1,-27.8],[17.5,-32.4],[18.8,-26.6]]); g.fill();
    // gold collar with tag
    g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(7.6,-19.6); g.quadraticCurveTo(9.6,-15.5,12.6,-13.2); g.stroke();
    g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(11.4,-12.6,1.1,0,Math.PI*2); g.fill();
    g.restore();
  }
  // Royal guard in profile, marching in direction dir, drawn in art units with the feet at (0,0).
  // Tall bearskin with gold chinstrap and plume, a real face, red tunic with collar, epaulets,
  // gold buttons and a white cross-belt, white gloves, navy trousers with a gold stripe, boots,
  // and a halberd carried upright. Legs and free arm swing in a marching cadence.
  function drawGuard(it,y,dir){
    dir = dir || 1;
    const cx = it.x + it.w/2, gy = y + RH - 4;
    const ph = S.t*7 + (it.ph||0), sw = Math.sin(ph), bob = Math.abs(Math.cos(ph))*0.9;
    const s = SC*1.12;
    g.save(); g.translate(cx, gy);
    g.fillStyle = 'rgba(40,25,10,.26)'; g.beginPath(); g.ellipse(0, 1.2, 12*s, 2.6*s, 0, 0, Math.PI*2); g.fill();
    g.scale(dir*s, s); g.translate(0, -bob);
    const RED = '#c8102e', REDD = '#8a0a1f', REDL = '#e0324c', NAVY = '#141a3a', NAVYD = '#0b0e24';
    const FUR = '#17130f', FURL = '#3a3129', SKIN = '#f1c9a0', SKIND = '#d9a67c', BOOT = '#0c0a09', WHITE = '#f4efe4';
    const GOLDH = '#f3dc86';
    const legA = sw*4.2, legB = -sw*4.2;
    // ---- far leg & boot ----
    limb([[-1.2,-19],[-1.2+legB*0.5,-10],[ -1.2+legB,-2.6]], [5.2,4.4,4], NAVYD);
    g.fillStyle = '#050404'; rr(-1.2+legB-3.2, -4.2, 7.4, 4.2, 1.4); g.fill();
    g.fillRect(-1.2+legB+1.6, -3.2, 3.2, 3.2);
    // ---- near leg & boot ----
    limb([[1.2,-19],[1.2+legA*0.5,-10],[1.2+legA,-2.6]], [5.6,4.6,4.2], NAVY);
    g.strokeStyle = GOLD; g.lineWidth = 0.9; g.beginPath(); g.moveTo(3.2,-18.5); g.lineTo(3.2+legA*0.5,-10); g.lineTo(3.2+legA,-4); g.stroke();
    g.fillStyle = BOOT; rr(1.2+legA-3.2, -4.4, 7.8, 4.4, 1.4); g.fill();
    g.fillRect(1.2+legA+1.8, -3.4, 3.4, 3.4);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(1.2+legA-2.4, -4, 2.2, 0.8);
    // ---- free (far) arm swinging behind ----
    const armB = sw*3;
    limb([[-3.5,-31.5],[-5-armB*0.4,-26],[-4.5-armB,-21.5]], [3.6,3,2.6], REDD);
    g.fillStyle = '#d8d2c4'; g.beginPath(); g.arc(-4.5-armB, -20.6, 1.9, 0, Math.PI*2); g.fill();   // glove
    // ---- tunic ----
    const tun = g.createLinearGradient(-7, 0, 7, 0);
    tun.addColorStop(0, REDD); tun.addColorStop(0.45, RED); tun.addColorStop(1, REDL);
    g.fillStyle = tun;
    bez([-6.2,-33.5], [[-7.4,-30,-7.6,-24,-7.2,-18.5],[-4,-17.8,4,-17.8,7.2,-18.5],[7.8,-24,7.6,-30,6.2,-33.5],[3,-34.6,-3,-34.6,-6.2,-33.5]]); g.fill();
    // tunic skirt hem gold trim
    g.strokeStyle = GOLD; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-7.1,-19); g.quadraticCurveTo(0,-18.2,7.1,-19); g.stroke();
    // collar
    g.fillStyle = NAVY; poly([[-3.6,-34.4],[3.8,-34.4],[3.2,-31.6],[-3.2,-31.6]]); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 0.6; g.stroke();
    // cross-belt (white) from shoulder to hip, with gold buckle plate
    g.strokeStyle = WHITE; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-4.6,-33.2); g.lineTo(5.6,-20.2); g.stroke();
    g.fillStyle = GOLD; rr(-0.6,-27.8,2.6,2.4,0.4); g.fill();
    // waist belt
    g.fillStyle = WHITE; g.fillRect(-7.2,-21.4,14.4,1.8);
    g.fillStyle = GOLD; g.fillRect(-1.2,-21.7,2.6,2.4);
    // gold buttons down the front
    g.fillStyle = GOLDH;
    [-30.4,-28.2,-26,-23.8].forEach(yy => { g.beginPath(); g.arc(3.4, yy, 0.75, 0, Math.PI*2); g.fill(); });
    // epaulet on the near shoulder
    g.fillStyle = GOLD; rr(-4.8,-34.2,5.2,2.2,1); g.fill();
    g.strokeStyle = GOLDH; g.lineWidth = 0.5;
    for(let k=0;k<3;k++){ g.beginPath(); g.moveTo(-4.4+k*1.6,-32.2); g.lineTo(-4.6+k*1.6,-30.8); g.stroke(); }
    // ---- neck & head ----
    g.fillStyle = SKIND; g.fillRect(-1.8,-37,3.8,3.2);
    g.fillStyle = SKIN;
    bez([-4.2,-41.5], [[-4.4,-44.5,-2.5,-46,0.2,-46],[3.2,-46,4.6,-44,4.5,-41.5],[4.5,-40.2,5.9,-39.4,5.6,-38.6],[5.2,-38,4.4,-38.1,4.1,-37.6],[3.8,-36.2,2.6,-35.4,1,-35.4],[-1.5,-35.3,-3.6,-36.6,-4.2,-41.5]]); g.fill();
    // ear
    g.fillStyle = SKIND; g.beginPath(); g.ellipse(-1.2,-40.2,1,1.4,0,0,Math.PI*2); g.fill();
    // eye, brow
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(2.4,-41.6,1.15,0.8,0,0,Math.PI*2); g.fill();
    g.fillStyle = '#1b120c'; g.beginPath(); g.arc(2.7,-41.6,0.55,0,Math.PI*2); g.fill();
    g.strokeStyle = '#3a2414'; g.lineWidth = 0.6; g.lineCap='round'; g.beginPath(); g.moveTo(1.2,-42.9); g.lineTo(3.6,-42.7); g.stroke();
    // mustache
    g.fillStyle = '#3a2414';
    bez([2.6,-38.9], [[3.8,-39.2,5,-38.9,5.3,-38.3],[4.4,-38.1,3.2,-38,2.2,-38.3],[1.8,-38.5,2.1,-38.8,2.6,-38.9]]); g.fill();
    // mouth
    g.strokeStyle = '#8a4a3a'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(2.6,-37.3); g.lineTo(4,-37.3); g.stroke();
    // ---- bearskin ----
    const fur = g.createLinearGradient(-6, 0, 6, 0);
    fur.addColorStop(0, '#070605'); fur.addColorStop(0.5, FUR); fur.addColorStop(1, FURL);
    g.fillStyle = fur;
    bez([-5.6,-44.2], [[-6.4,-48,-6.2,-53,-5,-55.5],[-3.8,-57.4,3.4,-57.6,4.8,-55.6],[6,-53.4,6,-48,5.4,-44.6],[3,-43.6,-3.2,-43.4,-5.6,-44.2]]); g.fill();
    // fur texture strokes
    g.strokeStyle = 'rgba(120,105,90,.45)'; g.lineWidth = 0.45;
    for(let k=0;k<9;k++){ const fx = -4.8 + k*1.15, fy = -55.6 + (k%3)*0.8; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 0.5, fy + 3.2 + (k%2)); g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,.55)';
    for(let k=0;k<6;k++){ const fx = -4.2 + k*1.7; g.beginPath(); g.moveTo(fx, -50.5); g.lineTo(fx - 0.4, -46.2); g.stroke(); }
    // red plume on the side
    g.fillStyle = '#d81e3f';
    bez([-5.8,-52.5], [[-8.6,-53.5,-9.4,-50.5,-8.2,-47.8],[-7.2,-48.6,-6.4,-49.8,-5.6,-50.2],[-5.4,-51,-5.5,-51.8,-5.8,-52.5]]); g.fill();
    g.fillStyle = '#f4f0e6'; g.beginPath(); g.ellipse(-6.2,-52.9,1.1,1.6,-0.4,0,Math.PI*2); g.fill();
    // gold front plate / badge
    g.fillStyle = GOLD; poly([[1.2,-52.6],[4.6,-52.6],[4.9,-48.6],[2.9,-47.2],[0.9,-48.6]]); g.fill();
    g.fillStyle = '#7a5a14'; g.beginPath(); g.arc(2.9,-50.2,0.8,0,Math.PI*2); g.fill();
    // gold chinstrap from the sides down under the chin
    g.strokeStyle = GOLD; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-4.6,-45.2); g.quadraticCurveTo(-3.2,-37.2,1.4,-36.2); g.quadraticCurveTo(3.6,-36.2,4.4,-38.2); g.stroke();
    g.fillStyle = GOLDH; g.beginPath(); g.arc(1.6,-36.3,0.7,0,Math.PI*2); g.fill();
    // ---- near arm holding the halberd upright in front ----
    const hx = 9.2;
    limb([[3.2,-32.2],[6.2,-28.6],[hx-0.4,-25.6]], [3.8,3.2,2.8], RED);
    g.fillStyle = GOLD; g.fillRect(5.2,-28.2,2.2,1.2);   // cuff braid
    // halberd shaft
    g.strokeStyle = '#5a3416'; g.lineWidth = 1.5; g.lineCap='round'; g.beginPath(); g.moveTo(hx, 0.4); g.lineTo(hx, -50); g.stroke();
    g.strokeStyle = 'rgba(255,210,150,.35)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(hx-0.35, -1); g.lineTo(hx-0.35, -49); g.stroke();
    g.fillStyle = WHITE; g.beginPath(); g.arc(hx, -25.4, 2, 0, Math.PI*2); g.fill();   // glove over shaft
    // halberd head: steel spike, axe blade, rear hook
    g.fillStyle = '#c9ced6';
    poly([[hx-0.9,-49.5],[hx,-56.5],[hx+0.9,-49.5]]); g.fill();
    bez([hx+0.6,-52.2], [[hx+3.4,-52.6,hx+5.6,-51.2,hx+6,-48.6],[hx+5.2,-47.4,hx+3,-47.2,hx+0.6,-48.4]]); g.fill();
    bez([hx-0.6,-51.6], [[hx-2.6,-51.8,hx-3.6,-50.6,hx-3.2,-49.2],[hx-2.4,-49.8,hx-1.6,-50,hx-0.6,-49.8]]); g.fill();
    g.fillStyle = '#eef1f5'; poly([[hx-0.3,-50.5],[hx,-55.4],[hx+0.3,-50.5]]); g.fill();
    g.fillStyle = GOLD; g.fillRect(hx-1.3,-49.6,2.6,1.4);
    // small red tassel under the head
    g.fillStyle = RED; poly([[hx-1.2,-48.2],[hx+1.2,-48.2],[hx+0.6,-45.4],[hx-0.6,-45.4]]); g.fill();
    g.restore();
  }
  function drawLily(it,y){
    const cx = it.x + it.w/2, cy = y + RH/2 + Math.sin(S.t*1.8 + it.seed*6)*1.2, R0 = it.w*0.46;
    shadow(cx + 2, cy + 4, R0*1.02, R0*0.62, .28);
    const pad = g.createRadialGradient(cx - R0*0.3, cy - R0*0.35, R0*0.1, cx, cy, R0);
    pad.addColorStop(0, '#4aa84e'); pad.addColorStop(0.7, '#2f8a3a'); pad.addColorStop(1, '#236e2e');
    g.fillStyle = pad; g.beginPath(); g.arc(cx, cy, R0, 0.35, Math.PI*2 - 0.1); g.lineTo(cx,cy); g.fill();
    g.strokeStyle = '#1b5524'; g.lineWidth = 2; g.stroke();
    // veins radiating from the notch
    g.strokeStyle = 'rgba(170,225,140,.32)'; g.lineWidth = 1;
    for(let k=0;k<7;k++){ const a = 0.55 + k*(Math.PI*2 - 0.9)/6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a)*R0*0.86, cy + Math.sin(a)*R0*0.86); g.stroke(); }
    g.strokeStyle = 'rgba(210,245,180,.35)'; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, R0 - 2.5, Math.PI*1.05, Math.PI*1.75); g.stroke();
    const pink = ['#f3a6c0','#ffffff','#ffd166'][Math.floor(it.seed*3)];
    const ls = it.w/53.33;
    for(let k=0;k<6;k++){ g.fillStyle = pink; g.beginPath(); g.ellipse(cx + Math.cos(k)*6*ls, cy-4*ls + Math.sin(k)*6*ls, 6*ls, 3*ls, k, 0, Math.PI*2); g.fill();
      g.fillStyle = 'rgba(160,60,90,.18)'; g.beginPath(); g.ellipse(cx + Math.cos(k)*7.2*ls, cy-4*ls + Math.sin(k)*7.2*ls, 2.6*ls, 1.6*ls, k, 0, Math.PI*2); g.fill(); }
    g.fillStyle = '#ffd700'; g.beginPath(); g.arc(cx, cy-4*ls, 3*ls, 0, Math.PI*2); g.fill();
    g.fillStyle = '#fff1a0'; g.beginPath(); g.arc(cx - 0.9*ls, cy - 5*ls, 1.1*ls, 0, Math.PI*2); g.fill();
  }
  function drawRaft(it,y){
    const bobR = Math.sin(S.t*1.6 + it.seed*6)*1.0;
    shadow(it.x + it.w/2 + 2, y + RH - 6*SC, (it.w-6*SC)/2, 4.5*SC, .28);
    g.save(); g.translate(0, bobR);
    const rg = g.createLinearGradient(0, y+7*SC, 0, y + RH - 7*SC);
    rg.addColorStop(0, '#3a7d38'); rg.addColorStop(1, '#275c28');
    g.fillStyle = rg; rr(it.x+3*SC, y+7*SC, it.w-6*SC, RH-14*SC, 14*SC); g.fill();
    g.strokeStyle = 'rgba(170,220,130,.25)'; g.lineWidth = 1;
    for(let lx = it.x + 12*SC; lx < it.x + it.w - 10*SC; lx += 11*SC){ g.beginPath(); g.moveTo(lx, y + 9*SC); g.lineTo(lx + 4*SC, y + RH - 9*SC); g.stroke(); }
    g.strokeStyle = GOLD; g.lineWidth = 1.5; rr(it.x+3*SC, y+7*SC, it.w-6*SC, RH-14*SC, 14*SC); g.stroke();
    g.strokeStyle = 'rgba(201,168,76,.45)'; g.lineWidth = 0.8; rr(it.x+5.5*SC, y+9.5*SC, it.w-11*SC, RH-19*SC, 12*SC); g.stroke();
    const cols = ['#B3123A','#f3a6c0','#ffd166','#ffffff','#9b59b6'];
    for(let fx = it.x + 12*SC, k = 0; fx < it.x + it.w - 8*SC; fx += 16*SC, k++){
      g.fillStyle = cols[(k + Math.floor(it.seed*5)) % 5];
      for(let p=0;p<5;p++){ g.beginPath(); g.arc(fx + Math.cos(p*1.256)*4*SC, y+RH/2 + Math.sin(p*1.256)*4*SC + (k%2?-5:5)*SC, 3.2*SC, 0, Math.PI*2); g.fill(); }
      g.fillStyle = '#ffd700'; g.beginPath(); g.arc(fx, y+RH/2 + (k%2?-5:5)*SC, 2*SC, 0, Math.PI*2); g.fill();
    }
    g.restore();
  }
  function draw(){
    g.clearRect(0,0,W,H);
    const r0 = Math.max(0, Math.floor(S.cam/RH) - 1), r1 = r0 + Math.ceil(H/RH) + 2;
    for(let r=r0;r<=r1;r++){
      const L = lane(r), y = yOf(r);
      if(L.type === 'garden') drawGardenLane(r, y);
      else if(L.type === 'path') drawPathLane(r, y);
      else drawPondLane(r, y, L.dir);
      if(r > 0 && r % 25 === 0){ g.fillStyle = GOLD; g.font = "700 " + Math.round(11*SC) + "px 'Title Wave',serif"; g.fillText(String(r), 4, y+13*SC); }
    }
    // hazards and pond floats in their own pass, from the top lane downward, so tall sprites
    // (horse ears, the coachman's hat) are never painted over by the lane above them.
    for(let r=r1;r>=r0;r--){
      const L = lane(r), y = yOf(r);
      if(L.type === 'path') L.items.forEach(it => ({carriage:drawCarriage, horse:drawHorse, dog:drawDog, guard:drawGuard})[L.kind](it, y, L.dir));
      else if(L.type === 'pond') L.items.forEach(it => (L.kind === 'lily' ? drawLily : drawRaft)(it, y));
    }
    // garden plants in a second pass so varied tree tops aren't clipped by the next lane,
    // but still sit under the cat and under any hazards drawn with their own lanes.
    function drawGardenItem(b, y){
      const s = (b.scale || 1) * SC, bx = b.col*CW + CW/2, plantY = y + RH - 4;
      // clip mostly to this column plus a little side room, and allow a short peek upward
      g.save();
      g.beginPath();
      g.rect(b.col*CW - 6, y - RH*0.3, CW + 12, RH + RH*0.3);
      g.clip();
      shadow(bx + 2*s, plantY + 1, 15*s, 3.2*s, .26);
      if(b.kind === 'topiary'){
        g.fillStyle = '#7a5a14'; g.fillRect(bx-6*s, plantY-8*s, 12*s, 8*s);
        g.fillStyle = '#9a7420'; g.fillRect(bx-6*s, plantY-8*s, 12*s, 1.6*s); g.fillStyle = GOLD; g.fillRect(bx-6.5*s, plantY-2*s, 13*s, 1.4*s);
        g.fillStyle = '#0e3a17';
        g.beginPath(); g.arc(bx, plantY-13*s, 9*s, 0, Math.PI*2); g.fill();
        g.beginPath(); g.arc(bx, plantY-28*s, 13*s, 0, Math.PI*2); g.fill();
        g.fillStyle = 'rgba(90,160,80,.35)';
        g.beginPath(); g.arc(bx - 4*s, plantY - 32*s, 6*s, 0, Math.PI*2); g.fill();
        g.beginPath(); g.arc(bx - 3*s, plantY - 15.5*s, 4*s, 0, Math.PI*2); g.fill();
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(bx + 5*s, plantY - 24*s, 7*s, 0, Math.PI*2); g.fill();
        crown(bx, plantY-39*s, 6*s);
      } else {
        const by = plantY - CW*0.38*s, R1 = CW*0.38*s;
        const bg = g.createRadialGradient(bx - R1*0.35, by - R1*0.4, R1*0.1, bx, by, R1);
        bg.addColorStop(0, '#1a7a32'); bg.addColorStop(1, '#084a1b');
        g.fillStyle = bg; g.beginPath(); g.arc(bx, by, R1, 0, Math.PI*2); g.fill();
        g.fillStyle = 'rgba(120,190,90,.25)';
        for(let k=0;k<5;k++){ const a = k*1.3 + 0.4; g.beginPath(); g.ellipse(bx + Math.cos(a)*R1*0.62, by + Math.sin(a)*R1*0.62, 3.2*s, 1.6*s, a, 0, Math.PI*2); g.fill(); }
        [[-8,-6],[7,-4],[0,7],[-2,-1]].forEach(([dx,dy]) => {
          g.fillStyle = '#B3123A'; g.beginPath(); g.arc(bx+dx*s, by+dy*s, 5*s, 0, Math.PI*2); g.fill();
          g.fillStyle = '#e0355c'; g.beginPath(); g.arc(bx+dx*s - 1.2*s, by+dy*s - 1.2*s, 2.6*s, 0, Math.PI*2); g.fill();
          g.fillStyle = '#ffd166'; g.beginPath(); g.arc(bx+dx*s, by+dy*s, 1.3*s, 0, Math.PI*2); g.fill();
        });
      }
      g.restore();
    }
    for(let r=r0;r<=r1;r++){
      const L = lane(r);
      if(L.type === 'garden') L.items.forEach(b => drawGardenItem(b, yOf(r)));
    }
    // cat
    const lift = S.hopT < 1 ? Math.sin(S.hopT*Math.PI)*10 : 0;
    const rowY = S.hopT < 1 ? yOf(S.fromRow) + (yOf(S.row) - yOf(S.fromRow))*S.hopT : yOf(S.row);
    const im = imgs[chosen];
    const ccx = S.x + CW/2, ccy = rowY + RH/2 - lift;
    { const k = 1 - lift/14; shadow(ccx + 2, rowY + RH - 6, CW*0.34*k, CW*0.09*k, .3*k + .05); }
    if(S.shield > 0){ g.strokeStyle = 'rgba(255,215,0,' + (0.5 + 0.4*Math.sin(S.t*10)) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(ccx, ccy, RH*0.55, 0, Math.PI*2); g.stroke();
      g.fillStyle = 'rgba(201,168,76,.15)'; g.fill(); }
    g.save();
    if(S.inv > 0 && Math.floor(performance.now()/90) % 2 === 0) g.globalAlpha = 0.35;
    if(im.complete && im.naturalWidth){ const s = RH*1.05*(DRAW[chosen] || 1), w = s*im.naturalWidth/im.naturalHeight, foot = ccy + RH*1.05/2 - 4; g.drawImage(im, ccx - w/2, foot - s, w, s); }
    g.restore();
    if(S.pounce){ g.fillStyle = '#FFD700'; g.font = "900 12px 'Title Wave',serif"; g.textAlign = 'center'; g.fillText('POUNCE', ccx, rowY - 4 - lift); g.textAlign = 'left'; }
    if(S.freeze > 0){ g.fillStyle = 'rgba(120,170,255,.12)'; g.fillRect(0,0,W,H); g.fillStyle = '#FFD700'; g.font = "900 16px 'Title Wave',serif"; g.textAlign='center'; g.fillText('ROYAL DECREE  ' + S.freeze.toFixed(1), W/2, 26); g.textAlign='left'; }
    if(S.flash > 0){ g.fillStyle = 'rgba(139,0,0,' + (S.flash*0.5) + ')'; g.fillRect(0,0,W,H); }
    g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(1,1,W-2,H-2);
  }

  // ---------- input ----------
  window.addEventListener('keydown', e => {
    if(!S || !S.running) return;
    if(e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyP'){ e.preventDefault(); return crossyPower(); }
    const m = {ArrowUp:0, KeyW:0, Space:0, ArrowLeft:-1, KeyA:-1, ArrowRight:1, KeyD:1, ArrowDown:2, KeyS:2}[e.code];
    if(m === undefined) return; e.preventDefault(); crossyMove(m);
  });
  let t0 = null;
  cv.addEventListener('pointerdown', e => { t0 = {x:e.clientX, y:e.clientY}; });
  cv.addEventListener('pointerup', e => {
    if(!t0) return; const dx = e.clientX - t0.x, dy = e.clientY - t0.y; t0 = null;
    if(Math.max(Math.abs(dx),Math.abs(dy)) < 20) return crossyMove(0);
    if(Math.abs(dx) > Math.abs(dy)) crossyMove(dx > 0 ? 1 : -1); else crossyMove(dy < 0 ? 0 : 2);
  });

  // ---------- wiring ----------
  const _back = window.backToMenu;
  window.backToMenu = function(){ stop(); _back(); };
  const _rv = window.rvStop; window.rvStop = function(){ stop(); if(_rv) _rv(); };
  Object.assign(window, {showCrossy, showCrossySelect, crossyStart, crossyMove, crossyPower, crossyQuit});
  window._crossyState = () => S;   // test hook
})();
