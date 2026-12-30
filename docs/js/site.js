(function () {
  'use strict';
  const $ = id => document.getElementById(id), C = window.SITE, F = window.FEED, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, o, ...kids) => { const e = document.createElement(t); for (const k in o || {}) if (k === 'text') e.textContent = o[k]; else if (k === 'class') e.className = o[k]; else e.setAttribute(k, o[k]); e.append(...kids.filter(x => x !== null && x !== undefined && x !== false)); return e; };
  const day = t => { const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; }, mb = n => Math.round(n / 1048576).toLocaleString('ko-KR') + 'MB', hm = t => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });

  /* ---------- 소식: 관리자 프로그램이 올린 글. 글자로만 넣으므로 태그는 실행되지 않음 ---------- */
  function rich(text) {
    const out = [], bold = s => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => /^\*\*.+\*\*$/.test(x) ? el('b', { text: x.slice(2, -2) }) : document.createTextNode(x)); let ul = null, p = null;
    for (const raw of String(text || '').split('\n')) { const l = raw.trimEnd(), li = /^\s*[-*•]\s+(.*)/.exec(l), h = /^#{1,4}\s+(.*)/.exec(l); if (li) { p = null; if (!ul) out.push(ul = el('ul')); ul.append(el('li', {}, ...bold(li[1]))); continue; } ul = null; if (h) { p = null; out.push(el('h4', { text: h[1] })); } else if (!l.trim()) p = null; else if (p) p.append(el('br'), ...bold(l)); else out.push(p = el('p', {}, ...bold(l))); }
    return out;
  }
  const feed = new F.Feed(C); let painted = '', all = false, last = 0;
  function paint() {
    const v = feed.view(), key = JSON.stringify([v, all, feed.live]); if (key === painted) return; painted = key;
    if (v.game) { const n = $('ver-line'); n.hidden = false; n.replaceChildren('지금 버전 ', el('b', { text: v.game.version }), `, ${day(v.game.at)} 업데이트`); if (v.game.package && v.game.unpacked) $('size-line').textContent = `${mb(v.game.package.size)}를 받아 ${mb(v.game.unpacked)}를 씁니다. 다음부터는 런처가 알아서 업데이트하고, 세이브는 그대로 이어집니다.`; }
    if (v.launcher) { $('dl-info').textContent = `설치 파일 ${mb(v.launcher.size)}`; $('hash').textContent = v.launcher.sha256; }
    const band = $('band'), hot = v.notices.find(n => n.urgent); band.hidden = !hot; if (hot) band.replaceChildren('긴급 공지: ', el('a', { href: '#news', text: hot.title }));
    $('notices').replaceChildren(...(v.notices.length ? v.notices.map(n => el('article', { class: 'item' }, el('time', { datetime: new Date(n.start || n.createdAt || 0).toISOString(), text: day(n.start || n.createdAt || 0) }), el('h3', {}, n.urgent ? el('span', { class: 'flag u', text: '긴급' }) : n.pinned ? el('span', { class: 'flag', text: '고정' }) : null, n.title), el('div', { class: 'body' }, ...rich(n.body)), ...(n.images || []).map(g => { const src = F.image(C, g); if (!src) return null; const im = el('img', { src, alt: n.title + ' 그림', loading: 'lazy', decoding: 'async' }); im.onerror = () => im.remove(); return im; }))) : [el('p', { class: 'none', text: '지금은 공지가 없습니다.' })]));
    const L = all ? v.history : v.history.slice(0, 5); $('history').replaceChildren(...(L.length ? L.map(h => el('article', { class: 'item' }, el('time', { datetime: new Date(h.at).toISOString(), text: day(h.at) }), el('h3', {}, el('span', { class: 'ver', text: h.version }), h.urgent ? el('span', { class: 'flag u', text: '긴급' }) : null, String(h.title || '').replace(`버전 ${h.version}`, '').trim()), el('div', { class: 'body' }, ...rich(h.notes)))) : [el('p', { class: 'none', text: '업데이트 기록을 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.' })])); $('more').hidden = all || v.history.length <= 5;
    const s = $('soon'); s.hidden = !v.upcoming; if (v.upcoming) s.textContent = `${day(v.upcoming.at)} ${hm(v.upcoming.at)}에 ${v.upcoming.version} 업데이트가 열립니다. ${v.upcoming.title || ''}`;
    $('fresh').textContent = feed.live.channel && feed.live.notices ? `소식을 마지막으로 확인한 때: ${hm(Date.now())}` : '지금은 새 소식을 확인하지 못해, 저장해 둔 소식을 보여 드립니다.';
  }
  const refresh = async () => { last = Date.now(); await feed.refresh(); painted = ''; paint(); };
  $('more').onclick = () => { all = true; const n = $('history').children.length; paint(); const e = $('history').children[n]; if (e) { e.tabIndex = -1; e.focus({ preventScroll: true }); } };
  refresh(); setInterval(() => { if (document.visibilityState !== 'visible') return; if (Date.now() - last >= C.every) refresh(); else paint(); }, 30000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000) refresh(); });

  $('copy').onclick = async () => { const b = $('copy'), t = $('hash').textContent; try { await navigator.clipboard.writeText(t); b.textContent = '복사했습니다'; } catch (e) { const r = document.createRange(); r.selectNodeContents($('hash')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = '값을 골랐습니다. Ctrl+C를 누르세요'; } setTimeout(() => { b.textContent = '값 복사하기'; }, 2400); };

  /* ---------- 플레이 영상 ---------- */
  { const v = $('video'), b = $('play'); b.onclick = () => { b.hidden = true; v.controls = true; v.play().catch(() => { }); v.focus(); }; v.onended = () => { v.controls = false; b.hidden = false; v.load(); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); }; }

  /* ---------- 게임의 흐름: 왼쪽을 고르면 오른쪽 화면이 바뀜 ---------- */
  { const T = [...document.querySelectorAll('#tour [role=tab]')], img = $('shot'), ALT = ['모루 위에서 망치를 들어 올린 화면', '전시장에 검이 늘어선 화면', '광산에서 곡괭이로 광석을 캐는 화면', '토벌장에서 던진 검이 날아가는 화면', '프레스기로 방패를 압축하는 화면', '여관 카운터에서 손님을 맞는 화면']; let want = 0;
    const pick = async (i, focus) => { want = i; T.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); if (focus) T[i].focus(); const n = new Image(); n.src = T[i].dataset.img; try { await n.decode(); } catch (e) { /* 그림이 없어도 글은 보임 */ } if (want !== i) return; img.src = n.src; img.alt = ALT[i]; $('view').setAttribute('aria-labelledby', T[i].id); };
    T.forEach((t, i) => { t.tabIndex = i ? -1 : 0; t.onclick = () => pick(i); t.onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((i + d + T.length) % T.length, true); } }; }); }

  /* ---------- 불티: 게임처럼 네모난 점으로 ---------- */
  function fire(cv, src, n) {
    const x = cv.getContext('2d'), S = 4, L = [], COL = ['#ffd76a', '#ffb03a', '#ff7a1c', '#ff5210']; let w = 0, h = 0, on = false, t0 = 0, acc = 0;
    const size = () => { w = Math.ceil(cv.clientWidth / S); h = Math.ceil(cv.clientHeight / S); cv.width = w; cv.height = h; }; size(); addEventListener('resize', size);
    const spawn = (o = {}) => { const [a, b, c] = src(); L.push(Object.assign({ x: (a + (Math.random() - .5) * c) / S, y: b / S, vx: (Math.random() - .5) * 5, vy: -9 - Math.random() * 16, g: -1, t: 0, d: 2 + Math.random() * 3.4, s: Math.random() < .22 ? 2 : 1, p: Math.random() * 6, c: COL[Math.random() * COL.length | 0] }, o)); };
    const step = now => { if (!on) return; requestAnimationFrame(step); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; acc += dt * n; while (acc > 1) { acc--; spawn(); } x.clearRect(0, 0, w, h); for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t > q.d) { L.splice(i, 1); continue; } q.vy += q.g * dt; q.x += (q.vx + Math.sin(q.t * 2.3 + q.p) * 2.4 * (q.g < 0)) * dt; q.y += q.vy * dt; const k = 1 - q.t / q.d; x.globalAlpha = Math.min(1, k * 1.8) * (q.g < 0 ? .85 : 1); x.fillStyle = q.c; x.fillRect(q.x | 0, q.y | 0, q.s, q.s); } x.globalAlpha = 1; };
    new IntersectionObserver(E => { const v = E[0].isIntersecting && !calm.matches; if (v && !on) { on = true; t0 = performance.now(); requestAnimationFrame(step); } else if (!v) on = false; }).observe(cv);
    return { burst: (px, py, col, m) => { if (calm.matches) return; for (let i = 0; i < m; i++) { const a = -Math.PI * Math.random(), v = 22 + Math.random() * 62; L.push({ x: px / S, y: py / S, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .9, g: 92, t: 0, d: .5 + Math.random() * .7, s: Math.random() < .3 ? 2 : 1, p: 0, c: Math.random() < .4 && col ? col : COL[Math.random() * 3 | 0] }); } } };
  }
  // 배경 그림의 한 점이 화면 어디에 있는지 (background: cover)
  const spot = (box, iw, ih, ax, ay, px = .5, py = .5) => { const W = box.clientWidth, H = box.clientHeight, k = Math.max(W / iw, H / ih); return [(W - iw * k) * px + ax * k, (H - ih * k) * py + ay * k, k]; };
  { const hero = $('home'); fire($('embers'), () => { const [x, y, k] = spot(hero, 2560, 1440, HERO[0], HERO[1], .5, 1); return [x, y, HERO[2] * k]; }, 16); }

  /* ---------- 모루: 게임과 같은 확률 계산 ---------- */
  const LUCK = 100, W = window.SWORDS, ALLN = W.flatMap(g => g.list.map(s => s[1])), over = (N, L) => N <= 2 ? 1 : -Math.expm1(L * Math.log1p(-1 / N)), GN = W.map(g => g.list[0][1]);
  const rand = () => { const b = new Uint32Array(2); crypto.getRandomValues(b); return ((b[0] >>> 5) * 67108864 + (b[1] >>> 6) + 1) / 9007199254740992; };
  // i번째 검이 나올 몫: (i 이상일 확률) - (다음 검 이상일 확률)
  const slice = i => { const a = LUCK * Math.log1p(-1 / ALLN[i]), b = i < ALLN.length - 1 ? LUCK * Math.log1p(-1 / ALLN[i + 1]) : 0; return a > -700 && b - a > 0 ? Math.exp(a) * Math.expm1(b - a) : 0; };
  function roll() { const u = rand(); let g = 0; for (let k = W.length - 1; k > 0; k--) if (u <= over(GN[k], LUCK)) { g = k; break; } const p = [0, 1, 2, 3, 4, 5].map(k => slice(g * 6 + k)), t = p.reduce((a, b) => a + b, 0); let r = rand() * t, k = 0; for (; k < 5; k++) { r -= p[k]; if (r <= 0) break; } return t > 0 ? [g, k] : [g, 5]; }
  let ac = null; function clang(g) { try { ac = ac || new AudioContext(); const t = ac.currentTime, out = ac.createGain(); out.gain.value = .32; out.connect(ac.destination); for (const [f, v, d] of [[430, .5, 1.1], [647, .3, .8], [1186, .24, .6], [2320, .16, .4], [3870, .1, .25]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * (1 + g * .012); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d); } const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .08, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const q = ac.createGain(); q.gain.value = .7; n.buffer = b; n.connect(q).connect(out); n.start(t); } catch (e) { /* 소리를 못 내는 환경 */ } }
  { const sec = $('anvil'), hit = $('hit'), ham = $('ham'), A = ANVIL, sparks = fire($('sparks'), () => { const [x, y, k] = spot(sec, 2560, 1440, A.fire[0], A.fire[1]); return [x, y, A.fire[2] * k]; }, 9); let busy = false, n = 0, best = null;
    const place = () => { const [x, y, k] = spot(sec, 2560, 1440, A.x, A.y), r = sec.getBoundingClientRect(), inn = hit.parentElement.getBoundingClientRect(), L = x - A.w * k - (inn.left - r.left), T = y - A.h * k; Object.assign(hit.style, { left: L + 'px', top: T + 'px', width: A.w * 1.72 * k + 'px', height: A.h * 1.75 * k + 'px', right: 'auto', bottom: 'auto' }); Object.assign(ham.style, { width: A.ham.w * k + 'px', left: A.w * k - A.ham.cx * k + 'px', top: A.h * k - A.ham.cy * k + 'px', right: 'auto', transformOrigin: `${A.ham.px * 100}% ${A.ham.py * 100}%` }); Object.assign($('cue').style, { right: 'auto', left: A.w * k + 'px', bottom: '3%', transform: 'translateX(-50%)', whiteSpace: 'nowrap' }); }; place(); addEventListener('resize', place);
    const sheet = g => `img/swords/g${String(g + 1).padStart(2, '0')}.webp`; new IntersectionObserver((E, o) => { if (E[0].isIntersecting) { o.disconnect(); for (let g = 0; g < 10; g++) new Image().src = sheet(g); } }, { rootMargin: '400px' }).observe(sec);
    hit.onclick = async () => {
      if (busy) return; busy = true; const [g, k] = roll(), q = W[g], [name, N] = q.list[k], im = new Image(); im.src = sheet(g); $('cue').hidden = true; hit.classList.add('down'); await new Promise(r => setTimeout(r, calm.matches ? 0 : 90)); const [x, y] = spot(sec, 2560, 1440, A.x, A.y); clang(g); sparks.burst(x, y, q.color, 46 + g * 9); try { await im.decode(); } catch (e) { /* 그림 없이 이름만 */ }
      n++; if (!best || N > best[1]) best = [name, N]; const got = $('got'), sw = el('div', { class: 'sw', role: 'img', 'aria-label': name }); sw.style.backgroundImage = `url(${im.src})`; sw.style.backgroundSize = '600% 100%'; sw.style.backgroundPosition = `${k * 20}% 0`; got.style.setProperty('--c', q.color); got.classList.remove('hit1'); void got.offsetWidth; got.classList.add('hit1'); got.replaceChildren(sw, el('div', {}, el('p', { class: 'gr', text: q.name + ' 등급' }), el('p', { class: 'nm', text: name }), el('p', { class: 'od', text: `1/${N.toLocaleString('ko-KR')}` })));
      const t = $('tally'); t.hidden = false; t.replaceChildren(`${n.toLocaleString('ko-KR')}번 내려쳤고, 가장 귀한 검은 `, el('b', { text: `${best[0]} (1/${best[1].toLocaleString('ko-KR')})` }), '입니다.'); setTimeout(() => { hit.classList.remove('down'); setTimeout(() => { busy = false; }, 160); }, 170);
    }; }
})();
