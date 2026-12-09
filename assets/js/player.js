/* ============================================================
   TRÌNH CHIẾU BÀI GIẢNG – THƯ QUÁN HÁN NGỮ COBI
   File này là "vỏ bọc" dùng chung. Mỗi bài học chỉ cần chứa các <section class="slide">.
   Tính năng: thanh slide bên trái, hiện đáp án (Next hoặc bấm từng câu), bật/tắt pinyin,
   vẽ trực tiếp lên slide (không lưu), bảng trắng (gõ Hán tự → tự có pinyin),
   chế độ 2 màn hình (máy GV thấy slide tiếp theo – TV chỉ có slide), đếm giờ, cánh hoa rơi.
   ============================================================ */
(function () {
  'use strict';
  var script = document.currentScript;
  var ASSETS = new URL('../', script.src).href;           // .../assets/
  var CFG = window.COBI_CONFIG || {};
  var W = 1280, H = 720;
  var DEBUG = /[?&]debug/.test(location.search);
  var AUDIENCE = /[?&]view=audience/.test(location.search);

  var POS = {
    '动': 'Động từ', '名': 'Danh từ', '量': 'Lượng từ', '形': 'Tính từ', '代': 'Đại từ', '副': 'Phó từ',
    '介': 'Giới từ', '连': 'Liên từ', '助': 'Trợ từ', '数': 'Số từ', '叹': 'Thán từ', '疑': 'Từ nghi vấn',
    '动宾': 'Động từ + tân ngữ', '能愿动词': 'Động từ năng nguyện', '短语': 'Cụm từ', '结构': 'Cấu trúc', '专名': 'Danh từ riêng'
  };
  var HAN = /[㐀-鿿豈-﫿]/;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function assetUrl(p) { return /^(https?:|\/|data:|blob:)/.test(p) ? p : ASSETS + p; }

  /* ---------- Từ điển pinyin lấy từ chính bài học (dùng cho bảng trắng) ---------- */
  var PYDICT = { w: {}, c: {} }, PYLIB = null, PYLOADING = false;
  function learn(chars, syl) {            // chars: mảng chữ Hán (đã khớp từng âm tiết)
    for (var i = 0; i < chars.length; i++) if (!PYDICT.c[chars[i]]) PYDICT.c[chars[i]] = syl[i];
    for (var a = 0; a < chars.length; a++) for (var L = 2; L <= 4 && a + L <= chars.length; L++) {
      var w = chars.slice(a, a + L).join(''); if (!PYDICT.w[w]) PYDICT.w[w] = syl.slice(a, a + L);
    }
  }
  function loadPinyinLib() {              // thư viện pinyin-pro (tải khi cần, cần Internet; không có vẫn dùng từ điển bài học)
    if (PYLIB || PYLOADING) return; PYLOADING = true;
    var urls = ['https://cdn.jsdelivr.net/npm/pinyin-pro@3.19.6/dist/index.js', 'https://unpkg.com/pinyin-pro@3.19.6/dist/index.js', 'https://cdn.jsdelivr.net/npm/pinyin-pro@3/dist/index.js'];
    (function next() {
      var u = urls.shift(); if (!u) { PYLOADING = false; return; }
      var s = document.createElement('script'); s.src = u;
      s.onload = function () { if (window.pinyinPro && window.pinyinPro.pinyin) { PYLIB = window.pinyinPro; PYLOADING = false; if (window.__bdRefresh) window.__bdRefresh(); } else next(); };
      s.onerror = next; document.head.appendChild(s);
    })();
  }
  function segPinyin(str) {               // trả về mảng pinyin cùng độ dài Array.from(str)
    var ch = Array.from(str), out = new Array(ch.length).fill(''), i = 0, L, k;
    function wordAt(p) { for (var l = Math.min(8, ch.length - p); l >= 2; l--) { if (PYDICT.w[ch.slice(p, p + l).join('')]) return l; } return 0; }
    while (i < ch.length) {
      if (!HAN.test(ch[i])) { i++; continue; }
      L = wordAt(i);
      if (L) { var sy = PYDICT.w[ch.slice(i, i + L).join('')]; for (k = 0; k < L; k++) out[i + k] = sy[k]; i += L; continue; }
      var j = i + 1; while (j < ch.length && HAN.test(ch[j]) && !wordAt(j)) j++;
      var run = ch.slice(i, j).join(''), arr = null;
      if (PYLIB) { try { arr = PYLIB.pinyin(run, { type: 'array', toneType: 'symbol' }); } catch (e) { arr = null; } }
      for (k = 0; k < j - i; k++) out[i + k] = (arr && arr.length === j - i && arr[k]) ? arr[k] : (PYDICT.c[ch[i + k]] || '');
      i = j;
    }
    return out;
  }
  function pinyinHtml(raw) {              // chữ Hán có pinyin trên đầu, chữ khác giữ nguyên
    return String(raw).split('\n').map(function (line) {
      var ch = Array.from(line), py = segPinyin(line), html = '', buf = '';
      function flush() { if (buf) { html += '<span class="c"><span class="py"></span><span class="hz">' + esc(buf) + '</span></span>'; buf = ''; } }
      ch.forEach(function (c, n) {
        if (HAN.test(c)) { flush(); html += '<span class="c"><span class="py">' + esc(py[n]) + '</span><span class="hz">' + esc(c) + '</span></span>'; }
        else if (c === ' ') { flush(); html += '<span class="sp"></span>'; }
        else buf += c;
      }); flush(); return html || '<span class="c"><span class="py"></span><span class="hz">&nbsp;</span></span>';
    }).join('<br>');
  }

  /* ---------- 1. <zh p="pin yin">汉字</zh>  →  chữ Hán có pinyin phía trên ---------- */
  function isErhua(s) {
    var n = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return n.length > 2 && /r$/.test(n);
  }
  function buildZh(e) {
    var text = e.textContent.replace(/\s+/g, ' ').trim();
    var py = (e.getAttribute('p') || '').trim();
    var syl = py ? py.split(/\s+/) : [];
    var chars = Array.from(text), items = [], k = 0, hl = false;
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      if (c === '[') { hl = true; continue; }
      if (c === ']') { hl = false; continue; }
      if (!HAN.test(c)) { items.push({ t: c, p: '', h: hl }); continue; }
      var s = syl[k++] || '';
      var j = i + 1; while (chars[j] === ']') j++;
      if (chars[j] === '儿' && isErhua(s)) { items.push({ t: c + '儿', p: s, h: hl }); i = j; }
      else items.push({ t: c, p: s, h: hl });
    }
    var span = h('span', 'zh' + (e.hasAttribute('keep') ? ' keep' : '') + (e.className ? ' ' + e.className : ''));
    if (e.getAttribute('style')) span.setAttribute('style', e.getAttribute('style'));
    if (!py) {
      span.textContent = chars.filter(function (c) { return c !== '[' && c !== ']'; }).join('');
    } else if (k !== syl.length) {
      console.warn('Pinyin không khớp số chữ Hán: "' + text + '" / "' + py + '"');
      span.innerHTML = '<span class="c"><span class="py">' + esc(py) + '</span><span class="hz">' + esc(items.map(function (x) { return x.t; }).join('')) + '</span></span>';
      if (DEBUG) span.style.outline = '3px solid red';
    } else {
      var run = [], rs = [];             // học từ điển: các đoạn Hán liên tục, không có 儿 gộp
      items.forEach(function (it) {
        if (HAN.test(it.t.charAt(0)) && it.t.length === 1) { run.push(it.t); rs.push(it.p); }
        else { if (run.length) learn(run, rs); run = []; rs = []; }
      }); if (run.length) learn(run, rs);
      var groups = [];
      items.forEach(function (it) {      // dấu câu dính liền chữ đứng trước (không xuống dòng lẻ loi)
        if (!it.p && groups.length) groups[groups.length - 1].push(it); else groups.push([it]);
      });
      span.innerHTML = groups.map(function (g) {
        return '<span class="g">' + g.map(function (it) {
          return '<span class="c' + (it.h ? ' hl' : '') + '"><span class="py">' + esc(it.p) + '</span><span class="hz">' + esc(it.t) + '</span></span>';
        }).join('') + '</span><wbr>';
      }).join('');
    }
    e.parentNode.replaceChild(span, e);
  }

  /* ---------- trạng thái chung ---------- */
  var slides = [], stage, app, cur = 0, drawing = false, revs = [];
  var wrap, toolbar, BD = null, side, zhList = [], vcList = [], timerChip, audWin = null;
  var CH = null, applying = false;

  /* ---------- đồng bộ giữa cửa sổ GV và cửa sổ TV ---------- */
  function send(m) { if (CH && !applying) { try { CH.postMessage(m); } catch (e) { } } }
  function sendNav() { send({ t: 'nav', i: cur, rev: revs[cur].slice(), py: document.body.classList.contains('py-on') }); }
  function fullState() {
    var inks = {}; slides.forEach(function (s, i) { if (s._ink && s._ink.strokes.length) inks[i] = s._ink.strokes; });
    return {
      t: 'state', i: cur, revs: revs, py: document.body.classList.contains('py-on'),
      petal: $('#stage .petals') ? $('#stage .petals').classList.contains('off') : false,
      flips: zhList.map(function (z) { return z.classList.contains('flip'); }),
      vcs: vcList.map(function (v) { return v.classList.contains('on'); }),
      inks: inks, board: BD ? BD.state() : null, timer: { text: timerChip.textContent, cls: timerChip.className }
    };
  }
  function receive(m) {
    applying = true;
    try {
      if (m.t === 'hello' && !AUDIENCE) { applying = false; send(fullState()); return; }
      if (m.t === 'state' && AUDIENCE) {
        setPy(m.py); setPetal(m.petal);
        zhList.forEach(function (z, n) { z.classList.toggle('flip', !!m.flips[n]); });
        vcList.forEach(function (v, n) { v.classList.toggle('on', !!m.vcs[n]); });
        Object.keys(m.inks).forEach(function (i) { var st = ensureInk(slides[i]); st.strokes = m.inks[i]; redraw(st); });
        revs = m.revs; show(m.i, 'keep');
        if (m.board) { ensureBoard(); BD.apply(m.board); }
        timerChip.className = m.timer.cls; timerChip.textContent = m.timer.text;
      } else if (m.t === 'nav') { setPy(m.py); revs[m.i] = m.rev.slice(); show(m.i, 'keep'); }
      else if (m.t === 'py') setPy(m.on);
      else if (m.t === 'flip') { if (zhList[m.n]) zhList[m.n].classList.toggle('flip', m.on); }
      else if (m.t === 'vc') { if (vcList[m.n]) vcList[m.n].classList.toggle('on', m.on); }
      else if (m.t === 'petal') setPetal(m.off);
      else if (m.t === 'ink' && AUDIENCE) { var st2 = ensureInk(slides[m.i]); st2.strokes = m.strokes; redraw(st2); }
      else if (m.t === 'board' && AUDIENCE) { ensureBoard(); BD.apply(m.s); }
      else if (m.t === 'timer') { timerChip.className = m.cls; timerChip.textContent = m.text; }
    } finally { applying = false; }
  }

  /* ---------- khởi tạo ---------- */
  function init() {
    var deck = $('#deck');
    slides = $$('.slide', deck);
    revs = slides.map(function () { return []; });
    document.body.classList.add('lesson', 'py-off');
    if (AUDIENCE) document.body.classList.add('audience');
    var lessonId = document.body.dataset.lesson || 'lesson';
    var IMGBASE = ASSETS + 'img/lessons/' + lessonId + '/';
    if (document.body.dataset.lessonTitle) document.title = document.body.dataset.lessonTitle + ' – ' + (CFG.siteName || '');
    try { if ('BroadcastChannel' in window) { CH = new BroadcastChannel('cobi-' + lessonId); CH.onmessage = function (ev) { receive(ev.data); }; } } catch (e) { }

    app = h('div'); app.id = 'app';
    side = h('aside'); side.id = 'side';
    var main = h('div'); main.id = 'main';
    wrap = h('div'); wrap.id = 'stageWrap';
    stage = h('div', 'st'); stage.id = 'stage';
    slides.forEach(function (s) { stage.appendChild(s); });
    deck.parentNode.removeChild(deck);
    if (CFG.petals !== false) window.cobiPetals(stage, 14);
    var logo = h('img'); logo.id = 'logo'; logo.alt = ''; logo.src = assetUrl(CFG.logo || 'img/logo.png');
    stage.style.setProperty('--logo-h', (CFG.logoHeight || 104) + 'px');
    stage.appendChild(logo);
    timerChip = h('div'); timerChip.id = 'timerChip'; stage.appendChild(timerChip);
    wrap.appendChild(stage); main.appendChild(wrap);
    app.appendChild(side); app.appendChild(main);
    document.body.appendChild(app);
    if (AUDIENCE) app.classList.add('noside');

    slides.forEach(function (s, i) {
      var tag = s.dataset.tag, hd = s.dataset.heading;
      if (tag || hd) {
        var sh = h('header', 'sh', (tag ? '<span class="tag">' + esc(tag) + '</span>' : '') + (hd ? '<h2>' + esc(hd) + '</h2>' : ''));
        s.insertBefore(sh, s.firstChild);
      }
      if (!s.classList.contains('cover') && !s.classList.contains('section')) s.appendChild(h('div', 'pg', (i + 1) + ' / ' + slides.length));
    });
    $$('zh', stage).forEach(buildZh);
    zhList = $$('.zh:not(.keep)', stage);
    $$('[data-pos]', stage).forEach(function (e) {
      var k = e.dataset.pos; if (e.textContent.trim()) return;
      e.innerHTML = '<b>' + esc(k.replace('能愿动词', '动')) + '</b>' + esc(POS[k] || '');
    });
    $$('.illus', stage).forEach(function (e) { setupIllus(e, IMGBASE); });
    $$('.stroke', stage).forEach(setupStroke);
    $$('.audio[data-src]', stage).forEach(function (e) {
      var a = h('audio'); a.controls = true; a.preload = 'none'; a.src = e.dataset.src;
      e.innerHTML = '🔊 Nghe'; e.appendChild(a);
    });
    $$('.vocab .main', stage).forEach(function (m) { m.classList.add('fitbox'); });
    vcList = $$('.vc', stage);
    /* hàng có đáp án → bấm vào hàng đó để hiện/ẩn đáp án của hàng */
    $$('.it,.qg,.m,.blank', stage).forEach(function (r) { if (r.querySelector('[data-step],[data-hl]') || r.hasAttribute('data-step')) r.classList.add('revealable'); });

    stage.addEventListener('click', function (ev) {
      if (drawing || AUDIENCE) return;
      var t = ev.target;
      if (t.closest && t.closest('.audio')) return;
      var vc = t.closest && t.closest('.vc');
      if (vc) { vc.classList.toggle('on'); send({ t: 'vc', n: vcList.indexOf(vc), on: vc.classList.contains('on') }); return; }
      var row = t.closest && t.closest('.revealable');
      if (row && slides[cur].contains(row)) { toggleRow(row); return; }
      var z = t.closest && t.closest('.zh:not(.keep)');
      if (z) { z.classList.toggle('flip'); send({ t: 'flip', n: zhList.indexOf(z), on: z.classList.contains('flip') }); }
    });

    buildSidebar();
    if (!AUDIENCE) buildToolbar(); else if (true) buildAudience();
    bindKeys();
    window.addEventListener('resize', fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
    document.addEventListener('fullscreenchange', function () { setTimeout(fit, 80); });
    

    var start = parseInt((location.hash || '').slice(1), 10);
    show(isNaN(start) ? 0 : start - 1, 0);
    fit();
    if (AUDIENCE) send({ t: 'hello' });
  }

  /* ---------- hình minh họa & nét bút ---------- */
  function setupIllus(e, base) {
    var emo = e.dataset.emoji || '🖼️';
    e.innerHTML = '<span class="em">' + emo + '</span>';
    if (Array.from(emo).filter(function (c) { return c.trim() && c !== '‍' && c !== '️'; }).length > 3) e.classList.add('many');
    var src = e.dataset.img;
    if (src) {
      var url = /\//.test(src) ? new URL(src, location.href).href : base + src;
      var im = new Image();
      im.onload = function () { e.innerHTML = ''; e.classList.remove('many'); e.appendChild(im); };
      im.onerror = function () { console.warn('Không thấy ảnh minh họa:', url); };
      im.src = url;
    }
    e.title = 'Nhấp đúp để đổi ảnh tạm thời (chỉ trong buổi học này)';
    e.addEventListener('dblclick', function () {
      var f = h('input'); f.type = 'file'; f.accept = 'image/*';
      f.onchange = function () {
        if (!f.files[0]) return; var im2 = new Image();
        im2.src = URL.createObjectURL(f.files[0]); e.innerHTML = ''; e.classList.remove('many'); e.appendChild(im2);
      }; f.click();
    });
  }
  /* Hình nét bút: ưu tiên file gif có sẵn (assets/img/strokes/<MÃ HEX>.gif); chưa có thì TỰ VIẾT bằng thư viện Hanzi Writer (cần Internet) */
  var HW = null, HWLOADING = false, HWQ = [];
  function loadHW(cb) {
    if (HW) return cb(); HWQ.push(cb); if (HWLOADING) return; HWLOADING = true;
    var urls = ['https://cdn.jsdelivr.net/npm/hanzi-writer@3.5.0/dist/hanzi-writer.min.js', 'https://unpkg.com/hanzi-writer@3.5.0/dist/hanzi-writer.min.js'];
    (function next() {
      var u = urls.shift(); if (!u) { HWLOADING = false; return; }
      var s = document.createElement('script'); s.src = u;
      s.onload = function () { if (window.HanziWriter) { HW = window.HanziWriter; HWQ.splice(0).forEach(function (f) { f(); }); } else next(); };
      s.onerror = next; document.head.appendChild(s);
    })();
  }
  function setupStroke(e) {
    var ch = e.dataset.char; if (!ch) return;
    var hex = ch.codePointAt(0).toString(16).toUpperCase();
    var img = new Image(); img.alt = ch; img.className = 'sg';
    e.title = 'Nhấp để xem lại nét bút';
    function viaWriter() {
      e.classList.add('hw'); e.innerHTML = '<span class="ch">' + esc(ch) + '</span>';
      loadHW(function () {
        e.innerHTML = '';
        var wr = HW.create(e, ch, { width: 124, height: 124, padding: 8, strokeColor: '#173056', radicalColor: '#c0392b', outlineColor: '#e3d9c0', strokeAnimationSpeed: 1.1, delayBetweenStrokes: 220, showCharacter: false, showOutline: true });
        e._play = function () { try { wr.animateCharacter(); } catch (x) { } };
        e._play();
      });
    }
    img.onerror = viaWriter;
    img.src = ASSETS + 'img/strokes/' + hex + '.gif';
    e.appendChild(img);
    e._play = function () { if (img.parentNode && !e.classList.contains('hw')) { var b = img.src.split('?')[0]; img.src = b + '?' + Date.now(); } };
    e.addEventListener('click', function (ev) { ev.stopPropagation(); if (e._play) e._play(); });
  }

  /* ---------- hiện đáp án: theo thứ tự (Next) hoặc bấm từng hàng ---------- */
  function unitsOf(root) {
    var u = [];
    $$('[data-step],[data-hl]', root).forEach(function (e) { var n = +(e.dataset.step || e.dataset.hl) || 0; if (n && u.indexOf(n) < 0) u.push(n); });
    if (root.dataset && (root.dataset.step || root.dataset.hl)) { var n0 = +(root.dataset.step || root.dataset.hl); if (u.indexOf(n0) < 0) u.push(n0); }
    return u.sort(function (a, b) { return a - b; });
  }
  function applyRev() {
    var s = slides[cur], r = revs[cur];
    $$('[data-step]', s).forEach(function (e) { e.classList.toggle('shown', r.indexOf(+e.dataset.step) >= 0); });
    $$('[data-hl]', s).forEach(function (e) { e.classList.toggle('hit', r.indexOf(+e.dataset.hl) >= 0); });
    var m = unitsOf(s).length, c = $('#cnt');
    if (c) c.textContent = (cur + 1) + ' / ' + slides.length + (m ? '  ·  ' + r.length + '/' + m : '');
  }
  function toggleRow(row) {
    var u = unitsOf(row), r = revs[cur];
    var all = u.every(function (n) { return r.indexOf(n) >= 0; });
    u.forEach(function (n) { var k = r.indexOf(n); if (all) { if (k >= 0) r.splice(k, 1); } else if (k < 0) r.push(n); });
    applyRev(); sendNav();
  }
  function show(i, mode) {                // mode: 0 = mới vào, 'end' = hiện hết, 'keep' = giữ nguyên revs[i]
    i = Math.max(0, Math.min(slides.length - 1, i || 0));
    $$('audio', stage).forEach(function (a) { a.pause(); });
    slides[cur].classList.remove('active');
    cur = i; slides[cur].classList.add('active');
    if (mode === 'end') revs[cur] = unitsOf(slides[cur]); else if (mode !== 'keep') revs[cur] = [];
    applyRev();
    try { history.replaceState(null, '', location.search + '#' + (cur + 1)); } catch (e) { }
    $$('.th', side).forEach(function (t, k) { t.classList.toggle('cur', k === cur); });
    var th = $$('.th', side)[cur];
    if (th) { var r = th.getBoundingClientRect(), sr = side.getBoundingClientRect(); if (r.top < sr.top + 40 || r.bottom > sr.bottom - 20) side.scrollTop += r.top - sr.top - 120; }
    if (drawing) ensureInk(slides[cur]);
    updateNext(); refit();
    $$('.stroke', slides[cur]).forEach(function (s) { if (s._play && s.classList.contains('hw')) setTimeout(s._play, 400); });
    if (!applying) sendNav();
  }
  function next() {
    var u = unitsOf(slides[cur]).filter(function (n) { return revs[cur].indexOf(n) < 0; });
    if (u.length) { revs[cur].push(u[0]); applyRev(); sendNav(); }
    else if (cur < slides.length - 1) show(cur + 1, 0);
  }
  function prev() {
    if (revs[cur].length) { revs[cur].pop(); applyRev(); sendNav(); }
    else if (cur > 0) show(cur - 1, 'end');
  }

  /* ---------- co giãn khung 1280x720 ---------- */
  function fit() {
    if (!wrap) return;
    var w = wrap.clientWidth, hh = wrap.clientHeight;
    var sc = Math.min(w / W, hh / H);
    stage.style.transform = 'translate(' + ((w - W * sc) / 2) + 'px,' + ((hh - H * sc) / 2) + 'px) scale(' + sc + ')';
  }
  function autoFit() {   // tự thu nhỏ khi nội dung slide dài hơn khung (tránh đè lên tiêu đề / tràn ra ngoài)
    var sl = slides[cur]; if (!sl) return;
    var ratio = (stage.getBoundingClientRect().width / stage.offsetWidth) || 1;
    $$('.vc', sl).forEach(function (c) {
      var z = $('.zh', c); if (!z) return; z.style.fontSize = '';
      var fs = parseFloat(getComputedStyle(z).fontSize), av = c.clientWidth - 26, n = 0;
      while (z.scrollWidth > av + 1 && fs > 36 && n++ < 20) { fs -= 4; z.style.fontSize = fs + 'px'; }
    });
    $$('.two > *, .matchw > *', sl).forEach(function (c) {
      if (c.classList.contains('fitbox')) return;
      if (c.scrollHeight > c.clientHeight + 3 && c.parentElement.clientHeight && c.scrollHeight > c.parentElement.clientHeight + 3) c.classList.add('fitbox');
    });
    $$('.vgrid', sl).forEach(function (g) {
      if (g.classList.contains('fitbox')) return;
      var top = 1e9, bot = -1e9;
      Array.prototype.forEach.call(g.children, function (c) { var r = c.getBoundingClientRect(); if (!r.height) return; top = Math.min(top, r.top); bot = Math.max(bot, r.bottom); });
      if (bot > top && (bot - top) / ratio > g.clientHeight + 3) g.classList.add('fitbox', 'af');
    });
    $$('.body', sl).forEach(function (b) {
      if (b.classList.contains('fitbox') || $('.fitbox', b)) return;
      var top = 1e9, bot = -1e9;
      Array.prototype.forEach.call(b.children, function (c) { var r = c.getBoundingClientRect(); if (!r.height) return; if (getComputedStyle(c).position === 'absolute') return; top = Math.min(top, r.top); bot = Math.max(bot, r.bottom); });
      if (bot < top) return;
      var bb = b.getBoundingClientRect();
      if ((bot - top) / ratio > b.clientHeight + 3 || (bb.top - top) / ratio > 3) b.classList.add('fitbox', 'af');
    });
  }
  function refit() {   // thu nhỏ vùng .fitbox cho vừa slide (bài khóa dài): tìm hệ số lớn nhất mà nội dung vẫn vừa khung
    autoFit();
    $$('.fitbox', slides[cur]).forEach(function (b) {
      var par = b.parentElement; b.style.transform = 'none'; b.style.marginBottom = '';
      b.style.width = ''; var after = 0, pcs = getComputedStyle(par), stacked = pcs.display === 'block' || (pcs.display === 'flex' && pcs.flexDirection.indexOf('column') === 0);
      if (stacked) for (var nx = b.nextElementSibling; nx; nx = nx.nextElementSibling) { if (getComputedStyle(nx).position !== 'absolute') after += (nx.offsetHeight || 64) + 16; }
      var avail = par.clientHeight - b.offsetTop - after, pw = b.offsetWidth;
      function fits(s) { b.style.width = (pw / s) + 'px'; return Math.max(b.offsetHeight, b.scrollHeight) * s <= avail + 1; }
      var lo = .4, hi = 1, s = 1;
      if (fits(1)) { s = 1; }
      else {
        for (var k = 0; k < 9; k++) { var mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
        s = lo; b.style.width = (pw / s) + 'px';
      }
      b.style.transform = s < 1 ? 'scale(' + s + ')' : 'none';
      b.style.marginBottom = (stacked && s < 1) ? (-(Math.max(b.offsetHeight, b.scrollHeight) * (1 - s))) + 'px' : '';
    });
  }

  /* ---------- thanh bên trái (danh sách slide + khung GV) ---------- */
  var nextBox, clockEl, elapsedEl, t0 = 0, elapsedBase = 0, elapsedRun = true, pvTimer = null;
  function cloneSlide(s) {
    var c = s.cloneNode(true); c.classList.add('active');
    $$('audio,canvas,.stroke img,.sg,.audio', c).forEach(function (x) { x.remove(); });
    return c;
  }
  function buildSidebar() {
    var back = document.body.dataset.back || '../../index.html';
    side.innerHTML = '<div class="sh0"><a href="' + back + '" title="Về danh sách bài">← Danh sách</a></div>';
    var np = h('aside'); np.id = 'nextPane';
    np.innerHTML = '<div class="lbl">Slide tiếp theo</div><div class="nxt"><div class="thi st" id="nextBox"></div></div>';
    app.appendChild(np); nextBox = $('#nextBox', np);
    slides.forEach(function (s, i) {
      var t = h('div', 'th'), f = h('div', 'thf'), inner = h('div', 'thi st');
      inner.appendChild(cloneSlide(s)); f.appendChild(inner); t.appendChild(f);
      var title = s.dataset.title || s.dataset.heading || s.dataset.tag || 'Slide';
      t.appendChild(h('div', 'thn', '<b>' + (i + 1) + '</b>' + esc(title)));
      t.addEventListener('click', function () { if (!AUDIENCE) show(i, 0); });
      side.appendChild(t);
    });
  }
  function fitNext() {
    var box = nextBox && nextBox.parentNode; if (!box || !box.clientWidth) return;
    nextBox.style.transform = 'scale(' + (box.clientWidth / W) + ')';
  }
  function updateNext() {
    if (!nextBox) return; nextBox.innerHTML = '';
    var n = slides[cur + 1];
    if (n) { var c = cloneSlide(n); nextBox.appendChild(c); } else nextBox.innerHTML = '<div class="endmsg">Hết bài 🌸</div>';
    fitNext();
  }
  /* Chế độ GV (giống PowerPoint Presenter View): slide đang chiếu to + khung nhỏ slide tiếp theo */
  function setPresenter(on) {
    app.classList.toggle('presenter', on);
    if (on) { updateNext(); }
    setTimeout(function () { fit(); fitNext(); }, 60);
  }
  /* Toàn màn hình (F / ⛶) – MỘT chế độ duy nhất:
     • Có màn hình thứ 2 (TV qua HDMI, chế độ Mở rộng/Extend): TV hiện toàn màn hình CHỈ slide đang chiếu,
       máy GV hiện 2 khung (slide đang chiếu to + slide tiếp theo nhỏ).
     • Chỉ có 1 màn hình: toàn màn hình bình thường. */
  function scrKey(s) { return [s.left, s.top, s.width, s.height].join('x'); }
  function enterFull() {
    /* 1) phần đồng bộ (trong lúc bấm chuột): mở cửa sổ chiếu TV, đặt thử sang bên phải màn hình hiện tại */
    var url = location.href.split('#')[0].split('?')[0] + '?view=audience#' + (cur + 1);
    var L = (screen.availLeft || 0) + (screen.availWidth || 1280), T = screen.availTop || 0;
    var w = null;
    try { w = window.open(url, 'cobi-tv', 'popup=yes,width=1280,height=720,left=' + (screen.isExtended ? L : 80) + ',top=' + T); } catch (e) { }
    if (!w) { toast('Chrome đang chặn cửa sổ phụ. Bấm biểu tượng cửa sổ bị chặn ở thanh địa chỉ → chọn "Luôn cho phép", rồi bấm toàn màn hình lại.'); return; }
    audWin = w; setPresenter(true);
    var iv = setInterval(function () { if (!audWin || audWin.closed) { clearInterval(iv); audWin = null; setPresenter(false); } }, 800);
    /* 2) tìm màn hình TV và đưa cửa sổ sang đó (tự làm lại khi cắm / bật "Mở rộng" sau) */
    var shown = false;
    async function place(auto) {
      if (!audWin || audWin.closed) return;
      var other = null, info = '', d = null;
      try {
        if (window.getScreenDetails) {
          d = await window.getScreenDetails();
          var ck = scrKey(d.currentScreen), others = d.screens.filter(function (s) { return scrKey(s) !== ck; });
          other = others.find(function (s) { return !s.isPrimary; }) || others[0] || null;
          info = 'Máy thấy ' + d.screens.length + ' màn hình. ';
          try { if (!d._cobi) { d._cobi = 1; d.addEventListener('screenschange', function () { place(true); }); } } catch (e2) { }
        }
      } catch (e) { toast('Chrome chưa được cấp quyền quản lý màn hình: bấm biểu tượng ổ khóa cạnh thanh địa chỉ → Cài đặt trang web → "Quản lý cửa sổ" = Cho phép. Hoặc kéo cửa sổ TV sang TV bằng tay.'); return; }
      if (!other) {
        if (!auto) toast((info || '') + 'Chỉ thấy 1 màn hình. Nếu đã cắm HDMI: nhấn Windows + P → chọn "Mở rộng" (Extend). Khi bật xong, cửa sổ TV sẽ tự chuyển sang TV, không cần bấm lại.');
        return;
      }
      try { audWin.moveTo(other.availLeft, other.availTop); audWin.resizeTo(other.availWidth, other.availHeight); } catch (e) { }
      try { await audWin.document.documentElement.requestFullscreen({ screen: other }); toast(info + 'Đã chiếu toàn màn hình lên TV.'); }
      catch (e) { toast(info + 'Đã đưa cửa sổ sang TV. Nếu muốn bỏ thanh tiêu đề: bấm chuột vào cửa sổ TV 1 lần (hoặc nhấn F11 trên TV).'); }
    }
    place(false);
    try { screen.addEventListener('change', function () { place(true); }); } catch (e) { }
  }
  window.addEventListener('beforeunload', function () { try { if (audWin && !audWin.closed) audWin.close(); } catch (e) { } });
  function exitFull() { try { if (audWin && !audWin.closed) audWin.close(); } catch (e) { } audWin = null; setPresenter(false); }
  function toast(t) {
    var d = h('div', 'toast', esc(t)); wrap.appendChild(d); setTimeout(function () { d.classList.add('out'); }, 6000); setTimeout(function () { d.remove(); }, 6800);
  }
  function buildAudience() {
    var hint = h('div', 'audhint', 'Bấm 1 lần để toàn màn hình (hoặc F11)');
    wrap.appendChild(hint);
    function rm() { hint.remove(); }
    function go() { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () { }); rm(); }
    document.addEventListener('click', go, { once: true });
    document.addEventListener('keydown', go, { once: true });
    setTimeout(rm, 5000);
    document.addEventListener('fullscreenchange', function () { if (document.fullscreenElement) rm(); });
  }

  /* ---------- thanh công cụ ---------- */
  var ink = { tool: 'pen', color: '#c0392b', size: 5 };
  function buildToolbar() {
    toolbar = h('div'); toolbar.id = 'toolbar';
    toolbar.innerHTML =
      '<button class="tb" id="bSide" title="Ẩn/hiện danh sách slide (S)">☰</button><span class="tsep"></span>' +
      '<button class="tb" id="bPrev" title="Lùi (←)">◀</button><span class="cnt" id="cnt"></span><button class="tb" id="bNext" title="Tiếp (→ / Space)">▶</button><span class="tsep"></span>' +
      '<button class="tb" id="bPy" title="Bật/tắt pinyin (P)">拼音 Pinyin<span class="k">P</span></button>' +
      '<button class="tb" id="bDraw" title="Vẽ lên slide (D)">✎ Vẽ<span class="k">D</span></button>' +
      '<button class="tb" id="bBoard" title="Bảng trắng (B)">▭ Bảng<span class="k">B</span></button>' +
      '<button class="tb" id="bTimer" title="Đếm giờ">⏱</button>' +
      '<button class="tb" id="bPetal" title="Cánh hoa rơi (E)">✿</button>' +
      '<button class="tb" id="bFull" title="Toàn màn hình (F)">⛶</button>' +
      '<button class="tb" id="bHelp" title="Phím tắt">?</button>';
    wrap.appendChild(toolbar);

    var pd = h('div', 'pop'); pd.id = 'popDraw';
    pd.innerHTML =
      '<div class="row"><label>Bút</label><button class="chip on" data-t="pen">Bút</button><button class="chip" data-t="hl">Dạ quang</button><button class="chip" data-t="er">Tẩy</button></div>' +
      '<div class="row"><label>Màu</label>' + ['#c0392b', '#173056', '#1d7a3a', '#6b4630', '#111111', '#f4c20d'].map(function (c, i) { return '<button class="sw' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>'; }).join('') + '</div>' +
      '<div class="row"><label>Nét</label><input type="range" id="inkSize" min="2" max="16" value="5" style="flex:1"></div>' +
      '<div class="row"><button class="chip" id="inkUndo">↶ Hoàn tác</button><button class="chip" id="inkClear">Xóa slide này</button><button class="chip" id="inkClearAll">Xóa tất cả</button></div>' +
      '<div style="opacity:.65;font-weight:500;margin-top:4px">Nét vẽ chỉ nằm tạm trên màn hình, tải lại trang là sạch.</div>';
    wrap.appendChild(pd); pd.style.left = '50%'; pd.style.transform = 'translateX(-50%)';

    var pt = h('div', 'pop'); pt.id = 'popTimer';
    pt.innerHTML = '<div class="row"><label>Đếm giờ</label>' + [3, 5, 10, 15].map(function (m) { return '<button class="chip" data-m="' + m + '">' + m + ' phút</button>'; }).join('') + '</div><div class="row"><button class="chip" id="tStop">Dừng / ẩn</button></div>';
    wrap.appendChild(pt); pt.style.left = '50%'; pt.style.transform = 'translateX(-50%)';

    var help = h('div', 'pop'); help.id = 'popHelp';
    help.style.cssText = 'left:50%;transform:translateX(-50%);width:460px;line-height:1.8';
    help.innerHTML = '<b style="color:var(--gold)">Phím tắt</b><br>→ / Space / Enter: hiện đáp án kế tiếp, hết thì sang slide<br>Bấm vào 1 câu có đáp án: câu đó hiện/ẩn đáp án<br>←: lùi · Home/End: đầu/cuối<br>P: pinyin · D: vẽ · B: bảng trắng · S: danh sách slide<br>E: cánh hoa · F: toàn màn hình · Esc: thoát chế độ vẽ<br>Nhấp vào câu ví dụ: hiện/ẩn pinyin riêng câu đó<br>Nhấp đúp ảnh minh họa: đổi ảnh tạm thời<br>F (toàn màn hình): nếu cắm HDMI/TV, TV chỉ thấy slide, máy bạn thấy thêm slide tiếp theo';
    wrap.appendChild(help);

    $('#bSide').onclick = toggleSide;
    $('#bPrev').onclick = prev; $('#bNext').onclick = next;
    $('#bPy').onclick = function () { togglePy(); };
    $('#bDraw').onclick = function () { toggleDraw(); };
    $('#bBoard').onclick = toggleBoard;
    $('#bPetal').onclick = function () { togglePetal(); };
    $('#bFull').onclick = toggleFull;
    $('#bTimer').onclick = function () { popToggle('popTimer'); };
    $('#bHelp').onclick = function () { popToggle('popHelp'); };

    $$('#popDraw [data-t]').forEach(function (b) { b.onclick = function () { ink.tool = b.dataset.t; $$('#popDraw [data-t]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $$('#popDraw .sw').forEach(function (b) { b.onclick = function () { ink.color = b.dataset.c; if (ink.tool === 'er') { ink.tool = 'pen'; $$('#popDraw [data-t]').forEach(function (x) { x.classList.toggle('on', x.dataset.t === 'pen'); }); } $$('#popDraw .sw').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $('#inkSize').oninput = function () { ink.size = +this.value; };
    $('#inkUndo').onclick = function () { var s = slides[cur]._ink; if (s) { s.strokes.pop(); redraw(s); sendInk(cur); } };
    $('#inkClear').onclick = function () { var s = slides[cur]._ink; if (s) { s.strokes = []; redraw(s); sendInk(cur); } };
    $('#inkClearAll').onclick = function () { slides.forEach(function (sl, i) { if (sl._ink) { sl._ink.strokes = []; redraw(sl._ink); sendInk(i); } }); };

    var tm = null;
    function pushTimer() { send({ t: 'timer', text: timerChip.textContent, cls: timerChip.className }); }
    $$('#popTimer [data-m]').forEach(function (b) {
      b.onclick = function () {
        clearInterval(tm); var end = Date.now() + (+b.dataset.m) * 60000;
        timerChip.className = 'show'; popToggle();
        function tick() {
          var left = Math.max(0, Math.round((end - Date.now()) / 1000));
          timerChip.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
          if (!left) { clearInterval(tm); timerChip.className = 'show end'; beep(); }
          pushTimer();
        } tick(); tm = setInterval(tick, 500);
      };
    });
    $('#tStop').onclick = function () { clearInterval(tm); timerChip.className = ''; popToggle(); pushTimer(); };

    var idle; function wake() { toolbar.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(function () { toolbar.classList.add('idle'); }, 4500); }
    document.addEventListener('mousemove', wake); document.addEventListener('pointerdown', wake); wake();
    $('#bPetal').classList.toggle('on', CFG.petals !== false);
  }
  function beep() {
    try { var ac = new (window.AudioContext || window.webkitAudioContext)(); [0, .3, .6].forEach(function (t) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .18); }); } catch (e) { }
  }
  function popToggle(id) { $$('.pop').forEach(function (p) { p.classList.toggle('show', p.id === id && !p.classList.contains('show')); }); }
  function toggleSide() { app.classList.toggle('noside'); setTimeout(fitNext, 40); setTimeout(fit, 30); }
  function setPy(on) {
    document.body.classList.toggle('py-on', !!on); document.body.classList.toggle('py-off', !on);
    zhList.forEach(function (z) { z.classList.remove('flip'); });
    var b = $('#bPy'); if (b) b.classList.toggle('on', !!on); refit();
  }
  function togglePy() { setPy(!document.body.classList.contains('py-on')); send({ t: 'py', on: document.body.classList.contains('py-on') }); }
  function setPetal(off) { var p = $('#stage .petals'); if (p) p.classList.toggle('off', !!off); var b = $('#bPetal'); if (b) b.classList.toggle('on', p && !off); }
  function togglePetal() { var p = $('#stage .petals'); if (!p) return; setPetal(!p.classList.contains('off')); send({ t: 'petal', off: p.classList.contains('off') }); }
  function toggleFull() { if (AUDIENCE) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () { }); return; } if (audWin && !audWin.closed) exitFull(); else enterFull(); }

  /* ---------- vẽ trực tiếp lên slide ---------- */
  var inkT = 0;
  function sendInk(i, force) {
    if (!CH) return; var now = Date.now();
    if (!force && now - inkT < 40) return; inkT = now;
    var st = slides[i]._ink; send({ t: 'ink', i: i, strokes: st ? st.strokes : [] });
  }
  function toggleDraw(force) {
    drawing = typeof force === 'boolean' ? force : !drawing;
    app.classList.toggle('drawing', drawing);
    $('#bDraw').classList.toggle('on', drawing);
    $('#popDraw').classList.toggle('show', drawing);
    if (drawing) ensureInk(slides[cur]);
  }
  function ensureInk(s) {
    if (s._ink) return s._ink;
    var c = h('canvas', 'ink'); c.width = W * 2; c.height = H * 2; s.appendChild(c);
    var st = { c: c, ctx: c.getContext('2d'), strokes: [], live: null };
    s._ink = st;
    function pt(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
    c.addEventListener('pointerdown', function (e) {
      if (!drawing) return; e.preventDefault(); c.setPointerCapture(e.pointerId);
      st.live = { tool: ink.tool, color: ink.color, size: ink.size, pts: [pt(e)] };
      st.strokes.push(st.live); drawDot(st.ctx, st.live); sendInk(slides.indexOf(s));
    });
    c.addEventListener('pointermove', function (e) {
      if (!st.live) return; var L = st.live, p = pt(e); L.pts.push(p);
      if (L.tool === 'hl') redraw(st); else drawSeg(st.ctx, L, L.pts.length - 2);
      sendInk(slides.indexOf(s));
    });
    function end() { if (st.live) { st.live = null; sendInk(slides.indexOf(s), true); } }
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    return st;
  }
  function style(ctx, L) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = L.tool === 'er' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = L.tool === 'hl' ? .35 : 1;
    ctx.strokeStyle = ctx.fillStyle = L.color;
    ctx.lineWidth = L.size * (L.tool === 'hl' ? 4.5 : L.tool === 'er' ? 5 : 1);
  }
  function drawDot(ctx, L) {
    ctx.save(); ctx.scale(2, 2); style(ctx, L); var p = L.pts[0];
    ctx.beginPath(); ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, 6.3); ctx.fill(); ctx.restore();
  }
  function drawSeg(ctx, L, i) {
    if (i < 0) return; ctx.save(); ctx.scale(2, 2); style(ctx, L);
    ctx.beginPath(); ctx.moveTo(L.pts[i][0], L.pts[i][1]); ctx.lineTo(L.pts[i + 1][0], L.pts[i + 1][1]); ctx.stroke(); ctx.restore();
  }
  function redraw(st) {
    st.ctx.clearRect(0, 0, W * 2, H * 2);
    st.strokes.forEach(function (L) {
      if (L.pts.length < 2) { drawDot(st.ctx, L); return; }
      st.ctx.save(); st.ctx.scale(2, 2); style(st.ctx, L); st.ctx.beginPath(); st.ctx.moveTo(L.pts[0][0], L.pts[0][1]);
      for (var i = 1; i < L.pts.length - 1; i++) { var m = [(L.pts[i][0] + L.pts[i + 1][0]) / 2, (L.pts[i][1] + L.pts[i + 1][1]) / 2]; st.ctx.quadraticCurveTo(L.pts[i][0], L.pts[i][1], m[0], m[1]); }
      var q = L.pts[L.pts.length - 1]; st.ctx.lineTo(q[0], q[1]); st.ctx.stroke(); st.ctx.restore();
    });
  }

  /* ---------- bảng trắng bên cạnh (GV vẽ/gõ, TV chỉ xem) ---------- */
  function ensureBoard() { if (!BD) BD = buildBoard(AUDIENCE); return BD; }
  function toggleBoard() {
    ensureBoard(); loadPinyinLib();
    app.classList.toggle('board-on');
    $('#bBoard').classList.toggle('on', app.classList.contains('board-on'));
    setTimeout(function () { BD.fit(); BD.resize(); BD.emit(true); }, 30);
  }
  function buildBoard(ro) {
    var el = h('aside'); el.id = 'board';
    el.innerHTML =
      (ro ? '' : '<div id="bhead"><div class="r1"><span id="bmove" title="Kéo để di chuyển tờ giấy">✥ Giấy A4</span>' +
        '<button class="chip" data-t="pen">Bút</button><button class="chip on" data-t="text">Gõ chữ</button><button class="chip" data-t="er">Tẩy</button>' +
        ['#173056', '#c0392b', '#1d7a3a', '#6b4630', '#111111'].map(function (c, i) { return '<button class="sw' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>'; }).join('') +
        '<button class="chip" id="bClose" title="Đóng">✕</button></div>' +
        '<div class="r2"><label>Cỡ chữ <input type="range" id="bFs" min="3" max="20" step="0.5" value="6" style="width:96px"></label>' +
        '<label>Nét <input type="range" id="bSize" min="2" max="14" value="4" style="width:56px"></label>' +
        '<button class="chip on" id="bPyT" title="Tự thêm pinyin cho chữ Hán gõ vào">Pinyin</button>' +
        '<button class="chip" id="bMode" title="Đổi giữa giấy toàn khung và tờ A4 nhỏ kéo thả">Giấy: Toàn khung</button><button class="chip" id="bGrid">Ô điền: Trắng</button><button class="chip" id="bUndo">↶</button><button class="chip" id="bClear">Xóa hết</button></div></div>') +
      '<div class="bsurf" id="bsurf"><canvas></canvas><div class="tl"></div>' + (ro ? '' : '<span id="bresize" title="Kéo để đổi cỡ tờ giấy"></span>') + '</div>';
    $('#main').appendChild(el); el.style.left = '58%'; el.style.top = '9%'; el.style.width = '29%';
    var surf = $('#bsurf', el), cv = $('canvas', surf), ctx = cv.getContext('2d'), tl = $('.tl', surf);
    var B = { tool: 'text', color: '#173056', size: 4, strokes: [], texts: [], stack: [], live: null, grid: 2, py: true, nid: 1, fs: .06, sel: null, mode: 'full' };
    var grids = [['g-tian', 'Ô điền: 田字格'], ['g-lines', 'Ô điền: Dòng kẻ'], ['', 'Ô điền: Trắng']];
    var eT = 0, eTimer = null;

    function rs() {
      var dpr = window.devicePixelRatio || 1, w = surf.clientWidth, hh = surf.clientHeight;
      cv.width = Math.max(1, w * dpr); cv.height = Math.max(1, hh * dpr); B.dpr = dpr; B.w = w;
      surf.style.setProperty('--bu', w + 'px'); paint(); placeTexts();
    }
    function paint() { ctx.clearRect(0, 0, cv.width, cv.height); B.strokes.forEach(function (L) { seg(L, 0); }); }
    function seg(L, from) {
      ctx.save(); ctx.scale(B.dpr, B.dpr); ctx.lineCap = ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = L.tool === 'er' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = ctx.fillStyle = L.color; ctx.lineWidth = L.size * (L.tool === 'er' ? 5 : 1);
      var s = B.w, p = L.pts;
      if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0] * s, p[0][1] * s, ctx.lineWidth / 2, 0, 6.3); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(p[from][0] * s, p[from][1] * s); for (var i = from + 1; i < p.length; i++) ctx.lineTo(p[i][0] * s, p[i][1] * s); ctx.stroke(); }
      ctx.restore();
    }
    function fitFull() {
      if (B.mode !== 'full') return;
      var m = $('#main'), top = ro ? 8 : 58;
      el.classList.add('full'); el.style.top = top + 'px';
      for (var i = 0; i < 2; i++) {
        var hh = ro ? 0 : $('#bhead', el).offsetHeight, availH = m.clientHeight - top - hh - 8;
        var w = Math.max(300, Math.min(m.clientWidth - 12, availH * 16 / 9));
        el.style.width = w + 'px'; el.style.left = ((m.clientWidth - w) / 2) + 'px';
      }
      rs();
    }
    function setMode(md) {
      B.mode = md; el.classList.toggle('full', md === 'full');
      var b = $('#bMode', el); if (b) b.textContent = md === 'full' ? 'Giấy: Toàn khung' : 'Giấy: A4 nhỏ';
      if (md === 'full') fitFull(); else { setGeo({ x: .58, y: .09, w: .29 }); rs(); }
    }
    function geo() { var m = $('#main'); return { x: el.offsetLeft / m.clientWidth, y: el.offsetTop / m.clientHeight, w: el.offsetWidth / m.clientWidth }; }
    function setGeo(g) { el.style.left = (g.x * 100) + '%'; el.style.top = (g.y * 100) + '%'; el.style.width = (g.w * 100) + '%'; }
    function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / B.w, (e.clientY - r.top) / B.w]; }
    function state() {
      return {
        open: app.classList.contains('board-on'), mode: B.mode, geo: geo(), grid: B.grid, py: B.py,
        strokes: B.strokes, texts: B.texts.map(function (t) { return { id: t.id, x: t.x, y: t.y, html: t.html, color: t.color, fs: t.fs }; })
      };
    }
    function emit(force) {
      if (ro) return; var now = Date.now();
      if (!force && now - eT < 60) { clearTimeout(eTimer); eTimer = setTimeout(function () { emit(true); }, 70); return; }
      eT = now; send({ t: 'board', s: state() });
    }
    function placeTexts() { B.texts.forEach(function (t) { if (t.node) { t.node.style.setProperty('--fs', t.fs || .06); t.node.style.left = (t.x * B.w) + 'px'; t.node.style.top = (t.y * B.w) + 'px'; } }); }
    function applyGrid() {
      surf.classList.remove('g-tian', 'g-lines'); if (grids[B.grid][0]) surf.classList.add(grids[B.grid][0]);
      var g = $('#bGrid', el); if (g) g.textContent = grids[B.grid][1];
    }
    function applyPy() { surf.classList.toggle('bpy-off', !B.py); var b = $('#bPyT', el); if (b) b.classList.toggle('on', B.py); }

    if (!ro) {
      cv.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (B.tool === 'text') { var p0 = pos(e); addText(Math.max(0, p0[0] - .01), Math.max(.015, p0[1] - B.fs * .9), true); return; }
        cv.setPointerCapture(e.pointerId);
        B.live = { tool: B.tool, color: B.color, size: B.size, pts: [pos(e)] }; B.strokes.push(B.live); B.stack.push({ s: B.live }); seg(B.live, 0); emit();
      });
      cv.addEventListener('pointermove', function (e) { if (!B.live) return; B.live.pts.push(pos(e)); seg(B.live, B.live.pts.length - 2); emit(); });
      cv.addEventListener('pointerup', function () { B.live = null; emit(true); });
    }
    /* hộp chữ: gõ Hán tự → hiện pinyin tự động phía trên */
    function render(t) {
      t.html = t.raw.trim() ? pinyinHtml(t.raw) : ''; t.node.querySelector('.pv').innerHTML = t.html;
    }
    function mkNode(t) {
      var b = h('div', 'tbx'); b.style.color = t.color || ''; 
      b.innerHTML = (ro ? '' : '<span class="gr" title="Kéo để di chuyển">✥</span><span class="fsb"><b data-d="-1" title="Chữ nhỏ lại">A−</b><b data-d="1" title="Chữ to lên">A+</b></span>') + '<div class="pv"></div>' + (ro ? '' : '<div class="tx" contenteditable="true" spellcheck="false" title="Gõ chữ Hán / Việt / pinyin tại đây"></div>');
      t.node = b; tl.appendChild(b); return b;
    }
    function addText(x, y, focus) {
      var t = { id: B.nid++, x: x, y: y, raw: '', html: '', color: B.color, fs: B.fs }; B.texts.push(t); B.stack.push({ t: t });
      var b = mkNode(t), tx = $('.tx', b); b.classList.add('editing'); placeTexts();
      function upd() { t.raw = tx.innerText.replace(/\n$/, ''); render(t); emit(); }
      tx.addEventListener('input', upd);
      tx.addEventListener('compositionend', upd);
      function sel() { B.sel = t; var f = $('#bFs', el); if (f) f.value = Math.round(t.fs * 1000) / 10; }
      $$('.fsb b', b).forEach(function (q) {
        q.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); t.fs = Math.max(.03, Math.min(.2, t.fs * (q.dataset.d > 0 ? 1.12 : 1 / 1.12))); B.fs = t.fs; sel(); placeTexts(); emit(true); });
      });
      tx.addEventListener('focus', function () { b.classList.add('editing'); tx.textContent = t.raw; sel(); });
      tx.addEventListener('blur', function () {
        t.raw = tx.innerText.replace(/\n$/, ''); b.classList.remove('editing');
        if (!t.raw.trim()) { b.remove(); B.texts.splice(B.texts.indexOf(t), 1); } else render(t); emit(true);
      });
      $('.pv', b).addEventListener('pointerdown', function (e) { if (B.tool === 'text' || true) { e.stopPropagation(); b.classList.add('editing'); tx.textContent = t.raw; tx.focus(); } });
      $('.gr', b).addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation(); var sx = e.clientX, sy = e.clientY, ox = t.x, oy = t.y;
        function mv(ev) { t.x = ox + (ev.clientX - sx) / B.w; t.y = oy + (ev.clientY - sy) / B.w; placeTexts(); emit(); }
        function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); emit(true); }
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
      });
      if (focus) tx.focus();
    }
    window.__bdRefresh = function () { B.texts.forEach(function (t) { if (t.raw) render(t); }); emit(true); };   // khi thư viện pinyin tải xong

    if (!ro) {
      $$('#bhead [data-t]', el).forEach(function (b) { b.onclick = function () { B.tool = b.dataset.t; $$('#bhead [data-t]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); surf.classList.toggle('t-text', B.tool === 'text'); surf.classList.toggle('t-erase', B.tool === 'er'); }; });
      $$('#bhead .sw', el).forEach(function (b) { b.onclick = function () { B.color = b.dataset.c; if (B.tool === 'er') $('#bhead [data-t=pen]', el).click(); $$('#bhead .sw', el).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      $('#bSize', el).oninput = function () { B.size = +this.value; };
      $('#bPyT', el).onclick = function () { B.py = !B.py; applyPy(); emit(true); };
      $('#bGrid', el).onclick = function () { B.grid = (B.grid + 1) % grids.length; applyGrid(); emit(true); };
      $('#bUndo', el).onclick = function () {
        var a = B.stack.pop(); if (!a) return;
        if (a.s) { var k = B.strokes.indexOf(a.s); if (k >= 0) B.strokes.splice(k, 1); paint(); }
        else if (a.t) { if (a.t.node) a.t.node.remove(); var k2 = B.texts.indexOf(a.t); if (k2 >= 0) B.texts.splice(k2, 1); }
        emit(true);
      };
      $('#bClear', el).onclick = function () { B.strokes = []; B.texts = []; B.stack = []; tl.innerHTML = ''; paint(); emit(true); };
      $('#bClose', el).onclick = toggleBoard;
      $('#bMode', el).onclick = function () { setMode(B.mode === 'full' ? 'a4' : 'full'); emit(true); };
      $('#bFs', el).oninput = function () { var v = +this.value / 100; B.fs = v; if (B.sel && B.texts.indexOf(B.sel) >= 0) { B.sel.fs = v; placeTexts(); } emit(); };
      function dragBoard(e) {
        if (B.mode === 'full' || e.target.closest('button,input,label')) return; e.preventDefault();
        var m = $('#main'), sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
        function mv(ev) {
          var nx = Math.max(-el.offsetWidth * .8, Math.min(m.clientWidth - 80, ox + ev.clientX - sx)), ny = Math.max(56, Math.min(m.clientHeight - 40, oy + ev.clientY - sy));
          el.style.left = (nx / m.clientWidth * 100) + '%'; el.style.top = (ny / m.clientHeight * 100) + '%'; emit();
        }
        function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); emit(true); }
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
      }
      $('#bhead', el).addEventListener('pointerdown', dragBoard);
      $('#bresize', el).addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        var m = $('#main'), sx = e.clientX, ow = el.offsetWidth;
        function mv(ev) { var w = Math.max(300, Math.min(m.clientWidth * .95, ow + ev.clientX - sx)); el.style.width = (w / m.clientWidth * 100) + '%'; emit(); }
        function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); emit(true); }
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
      });
      surf.classList.add('t-text'); applyPy(); applyGrid();
    } else { el.classList.add('ro'); }
    if (window.ResizeObserver) { new ResizeObserver(rs).observe(surf); new ResizeObserver(function () { if (app.classList.contains('board-on')) fitFull(); }).observe($('#main')); }
    if (!ro) el.classList.add('full');

    return {
      resize: rs, fit: fitFull, emit: emit, state: state,
      apply: function (s) {            // cửa sổ TV nhận trạng thái bảng từ máy GV
        app.classList.toggle('board-on', !!s.open);
        B.mode = s.mode || 'a4'; el.classList.toggle('full', B.mode === 'full');
        if (B.mode === 'full') fitFull(); else setGeo(s.geo || { x: .58, y: .09, w: .29 });
        B.grid = s.grid; applyGrid(); B.py = s.py; applyPy();
        B.strokes = s.strokes; tl.innerHTML = ''; B.texts = [];
        s.texts.forEach(function (d) { var t = { id: d.id, x: d.x, y: d.y, html: d.html, raw: '', color: d.color, fs: d.fs || .06 }; B.texts.push(t); var n = mkNode(t); $('.pv', n).innerHTML = d.html; });
        setTimeout(function () { fit(); rs(); }, 20);
      }
    };
  }

  /* ---------- phím tắt ---------- */
  function bindKeys() {
    document.addEventListener('keydown', function (e) {
      var t = e.target; if (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) { if (e.key === 'Escape') t.blur(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key;
      if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); next(); }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
      else if (k === 'Home') show(0, 0); else if (k === 'End') show(slides.length - 1, 0);
      else if (k === 'f' || k === 'F') toggleFull();
      else if (AUDIENCE) return;
      else if (k === 'p' || k === 'P') togglePy();
      else if (k === 'd' || k === 'D') toggleDraw();
      else if (k === 'b' || k === 'B') toggleBoard();
      else if (k === 's' || k === 'S') toggleSide();
      else if (k === 'e' || k === 'E') togglePetal();
      else if (k === 'Escape') { if (drawing) toggleDraw(false); popToggle(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
