/* Lady Tesla Diana — persistent site shell.
   Loaded first in every page's <head>.
   - Opened directly (top window): this document becomes a thin "shell" that owns ONE <audio>
     element and the mini-player bar, and shows the real page in a full-screen same-origin iframe.
     Moving between Home / Music / Games / Photos only changes the iframe, so music never stops.
   - Inside the shell's iframe: marks <html class="in-shell"> and routes site links through the shell
     (so the address bar and Back/Forward stay in sync). Pages work exactly as before.
   - Anywhere else (embedded by another site, or ?noshell): does nothing; the page runs stand-alone. */
(function(){
  var me = document.currentScript;
  var ROOT = me ? me.src.replace(/assets\/js\/shell\.js(\?.*)?$/, '') : location.origin + '/';
  function shellOf(w){ try { return w && w !== window && w.LTD && w.LTD.isShell ? w.LTD : null; } catch(e){ return null; } }

  // ---------- page inside the shell ----------
  var parentShell = shellOf(window.parent);
  if(parentShell){
    document.documentElement.classList.add('in-shell');
    window.LTD_SHELL = parentShell;
    document.addEventListener('click', function(e){
      if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if(!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      var u; try { u = new URL(a.href, location.href); } catch(err){ return; }
      if(u.origin !== location.origin || u.href.indexOf(ROOT) !== 0) return;
      if(u.pathname === location.pathname && u.search === location.search && u.hash) return; // same-page anchor
      e.preventDefault();
      parentShell.nav(u.href);
    });
    window.addEventListener('hashchange', function(){ parentShell.sync(); });
    return;
  }
  if(window.top !== window || /[?&]noshell\b/.test(location.search)) return;

  // ---------- this document becomes the shell ----------
  var LTD = window.LTD = {isShell: true};
  var startURL = location.href;
  // Everything after this script in the HTML becomes inert text, so the page's own scripts,
  // images and audio never load in the shell; the page loads once, inside the iframe.
  document.write('<plaintext id="ltd-inert" style="display:none">');

  function clean(href){
    var u = new URL(href, location.href);
    u.pathname = u.pathname.replace(/\/index\.html$/, '/');
    return u.pathname + u.search + u.hash;
  }
  var frame, bar, audio, subs = [], list = [], cur = -1, lastSrcList = null;

  function build(){
    var inert = document.getElementById('ltd-inert'); if(inert) inert.parentNode.removeChild(inert);
    var head = document.head;
    var fav = document.createElement('link'); fav.rel = 'icon'; fav.type = 'image/png'; fav.href = ROOT + 'assets/media/4762afa1d3.png'; head.appendChild(fav);
    var st = document.createElement('style');
    st.textContent =
      '@font-face{font-family:"Title Wave";src:url(' + ROOT + 'assets/fonts/3456b4c2ab.ttf) format("truetype");font-display:swap;}' +
      'html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#000;}' +
      ':root{--ltd-bar:0px;}' +
      'body.ltd-playing{--ltd-bar:calc(46px + env(safe-area-inset-bottom,0px));}' +
      '#ltd-frame{position:fixed;left:0;top:0;width:100%;height:calc(100% - var(--ltd-bar));border:0;margin:0;padding:0;display:block;background:#000;}' +
      '#ltd-bar{position:fixed;left:0;right:0;bottom:0;height:var(--ltd-bar);box-sizing:border-box;padding:0 8px env(safe-area-inset-bottom,0px);display:none;align-items:center;gap:6px;' +
        'background:#000;border-top:1px solid rgba(201,168,76,.55);font-family:"Title Wave",Georgia,serif;color:#C9A84C;z-index:2147483000;}' +
      'body.ltd-playing #ltd-bar{display:flex;}' +
      '#ltd-prog{position:absolute;left:0;top:-1px;height:2px;width:0;background:#FFD700;pointer-events:none;}' +
      '#ltd-title{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;' +
        'background:none;border:0;color:#C9A84C;text-align:left;cursor:pointer;padding:0 4px;font-family:inherit;height:100%;}' +
      '#ltd-title b{color:#FFD700;font-weight:900;margin-right:.5em;}' +
      '.ltd-b{flex:0 0 auto;width:36px;height:34px;display:flex;align-items:center;justify-content:center;background:transparent;color:#C9A84C;border:1px solid rgba(201,168,76,.35);' +
        'font-size:15px;line-height:1;cursor:pointer;padding:0;border-radius:0;font-family:Arial,sans-serif;-webkit-tap-highlight-color:transparent;}' +
      '.ltd-b.main{background:#C9A84C;color:#000;border-color:#C9A84C;}' +
      '@media (hover:hover){.ltd-b:hover{border-color:#FFD700;color:#FFD700;}.ltd-b.main:hover{background:#FFD700;color:#000;}}';
    head.appendChild(st);

    frame = document.createElement('iframe');
    frame.id = 'ltd-frame'; frame.title = 'Lady Tesla Diana';
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.src = clean(startURL);
    document.body.appendChild(frame);

    audio = document.createElement('audio');
    audio.id = 'ltd-audio'; audio.preload = 'auto'; audio.loop = true;
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);

    bar = document.createElement('div'); bar.id = 'ltd-bar';
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Now playing');
    bar.innerHTML = '<div id="ltd-prog"></div>' +
      '<button type="button" id="ltd-title" title="Open Melodies"><b>&#9835;</b><span></span></button>' +
      '<button type="button" class="ltd-b" id="ltd-prev" aria-label="Previous song">&#9664;&#9664;</button>' +
      '<button type="button" class="ltd-b main" id="ltd-play" aria-label="Pause">&#10074;&#10074;</button>' +
      '<button type="button" class="ltd-b" id="ltd-next" aria-label="Next song">&#9654;&#9654;</button>' +
      '<button type="button" class="ltd-b" id="ltd-close" aria-label="Stop and close">&#10005;</button>';
    document.body.appendChild(bar);
    [].forEach.call(bar.querySelectorAll('.ltd-b'), function(b){ b.style.fontSize = '11px'; });
    document.getElementById('ltd-close').style.fontSize = '14px';
    document.getElementById('ltd-play').style.fontSize = '12px';
    document.getElementById('ltd-title').onclick = function(){ LTD.nav(ROOT + 'music/'); };
    document.getElementById('ltd-prev').onclick = function(){ P.prev(); };
    document.getElementById('ltd-next').onclick = function(){ P.next(); };
    document.getElementById('ltd-play').onclick = function(){ P.toggle(); };
    document.getElementById('ltd-close').onclick = function(){ P.stop(); };

    ['play','playing','pause','timeupdate','loadedmetadata','durationchange','emptied','ended'].forEach(function(ev){
      audio.addEventListener(ev, function(){ emit(ev); });
    });
    frame.addEventListener('load', function(){
      LTD.sync();
      try { frame.contentWindow.focus(); } catch(e){}
    });
    history.replaceState({ltd: clean(startURL)}, '', clean(startURL));
    window.addEventListener('popstate', function(e){
      var u = (e.state && e.state.ltd) || clean(location.href);
      try { frame.contentWindow.location.replace(u); } catch(err){ frame.src = u; }
    });
    setupMediaSession();
  }

  // ---------- navigation ----------
  LTD.nav = function(href){
    var u = clean(href);
    if(u !== clean(location.href)) history.pushState({ltd: u}, '', u);
    try { frame.contentWindow.location.replace(u); } catch(e){ frame.src = u; }
  };
  LTD.sync = function(){            // keep the address bar and title in step with the iframe
    try {
      var w = frame.contentWindow, u = clean(w.location.href);
      if(u !== clean(location.href)) history.replaceState({ltd: u}, '', u);
      if(w.document.title) document.title = w.document.title;
    } catch(e){}
  };

  // ---------- the one audio element ----------
  function state(){
    var t = list[cur] || null;
    return {id: t ? t.id : null, name: t ? t.name : '', playing: !!t && !audio.paused,
            active: !!t, time: audio.currentTime || 0, duration: audio.duration || 0};
  }
  function emit(ev){
    var s = state();
    document.body.classList.toggle('ltd-playing', s.active);
    var span = bar.querySelector('#ltd-title span'); if(span.textContent !== s.name) span.textContent = s.name;
    var pb = document.getElementById('ltd-play');
    pb.innerHTML = s.playing ? '&#10074;&#10074;' : '&#9654;';
    pb.setAttribute('aria-label', s.playing ? 'Pause' : 'Play');
    document.getElementById('ltd-prog').style.width = (s.duration ? (s.time / s.duration * 100) : 0) + '%';
    if('mediaSession' in navigator){ try { navigator.mediaSession.playbackState = s.active ? (s.playing ? 'playing' : 'paused') : 'none'; } catch(e){} }
    var fdoc = null; try { fdoc = frame.contentDocument; } catch(e){}
    subs = subs.filter(function(x){ return x.doc === fdoc; });   // drop listeners left by pages already gone
    subs.slice().forEach(function(x){ try { x.fn(s, ev); } catch(e){} });
  }
  function load(i){
    cur = i; var t = list[i];
    if(audio.getAttribute('src') !== t.src) audio.src = t.src;
    if('mediaSession' in navigator && window.MediaMetadata){
      try { navigator.mediaSession.metadata = new MediaMetadata({title: t.name, artist: 'Lady Tesla Diana', album: 'Melodies',
        artwork: [{src: ROOT + 'assets/media/4762afa1d3.png', sizes: '512x512', type: 'image/png'}]}); } catch(e){}
    }
  }
  function doPlay(){ var p = audio.play(); if(p && p.catch) p.catch(function(){ emit('pause'); }); emit('play'); }
  function setList(l){
    if(!l || !l.length) return;
    var key = l.map(function(t){ return t.id + '|' + t.src; }).join(',');
    if(key === lastSrcList) return;
    var curId = list[cur] && list[cur].id;
    list = l.map(function(t){ return {id: t.id, name: t.name, src: t.src}; }); lastSrcList = key;
    cur = -1; for(var i = 0; i < list.length; i++) if(list[i].id === curId) cur = i;
  }
  function indexOf(id){ for(var i = 0; i < list.length; i++) if(list[i].id === id) return i; return -1; }
  var P = LTD.player = {
    setList: setList,
    state: state,
    playTrack: function(id, l){ setList(l); var i = indexOf(id); if(i < 0) return; if(i !== cur) load(i); doPlay(); },
    toggleTrack: function(id, l){ setList(l); var i = indexOf(id); if(i < 0) return;
      if(i === cur && !audio.paused){ audio.pause(); return; }
      if(i !== cur) load(i);
      doPlay(); },
    toggle: function(){ if(cur < 0) return; if(audio.paused) doPlay(); else audio.pause(); },
    pause: function(){ if(!audio.paused) audio.pause(); },
    stop: function(){ audio.pause(); try { audio.currentTime = 0; } catch(e){} cur = -1; emit('stop'); },
    next: function(){ if(!list.length) return; load(((cur < 0 ? -1 : cur) + 1) % list.length); try { audio.currentTime = 0; } catch(e){} doPlay(); },
    prev: function(){ if(!list.length) return;
      if(cur >= 0 && audio.currentTime > 3){ audio.currentTime = 0; return; }
      load(((cur < 0 ? 0 : cur) - 1 + list.length) % list.length); try { audio.currentTime = 0; } catch(e){} doPlay(); },
    subscribe: function(fn, doc){ var x = {fn: fn, doc: doc}; subs.push(x); try { fn(state(), 'subscribe'); } catch(e){}
      return function(){ subs = subs.filter(function(y){ return y !== x; }); }; },
    audio: function(){ return audio; }
  };
  function setupMediaSession(){
    if(!('mediaSession' in navigator)) return;
    var ms = navigator.mediaSession, h = function(a, f){ try { ms.setActionHandler(a, f); } catch(e){} };
    h('play', function(){ if(cur >= 0) doPlay(); });
    h('pause', function(){ audio.pause(); });
    h('nexttrack', function(){ P.next(); });
    h('previoustrack', function(){ P.prev(); });
    h('stop', function(){ P.stop(); });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
