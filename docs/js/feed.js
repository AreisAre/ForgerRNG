/* 관리자 프로그램이 올린 버전 정보(meta/channel.json)와 공지(meta/notices.json)를 읽습니다.
   런처와 같은 규칙을 씁니다: 서명이 맞는 것만 쓰고, 이미 본 것보다 오래된 것은 버리고, 예약과 게시 기간을 지킵니다. */
(function (root) {
  'use strict';
  const PATHS = { channel: 'meta/channel.json', notices: 'meta/notices.json' }, enc = s => new TextEncoder().encode(s);
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

  /* ---------- 서명 확인 (Ed25519). 브라우저에 없으면 아래 계산으로 대신함 ---------- */
  const P = 2n ** 255n - 19n, L = 2n ** 252n + 27742317777372353535851937790883648493n, mod = (a, m = P) => { const r = a % m; return r < 0n ? r + m : r; };
  const pow = (b, e) => { let r = 1n; b = mod(b); while (e > 0n) { if (e & 1n) r = mod(r * b); b = mod(b * b); e >>= 1n; } return r; }, inv = a => pow(a, P - 2n), D = mod(-121665n * inv(121666n)), I = pow(2n, (P - 1n) / 4n);
  const add = ([x, y, z, t], [a, b, c, d]) => { const A = mod((y - x) * (b - a)), B = mod((y + x) * (b + a)), C = mod(2n * t * d * D), E = mod(2n * z * c), e = B - A, f = E - C, g = E + C, h = B + A; return [mod(e * f), mod(g * h), mod(f * g), mod(e * h)]; };
  const mul = (p, n) => { let r = [0n, 1n, 1n, 0n]; while (n > 0n) { if (n & 1n) r = add(r, p); p = add(p, p); n >>= 1n; } return r; }, same = (p, q) => mod(p[0] * q[2] - q[0] * p[2]) === 0n && mod(p[1] * q[2] - q[1] * p[2]) === 0n;
  const num = u => { let n = 0n; for (let i = u.length - 1; i >= 0; i--) n = n << 8n | BigInt(u[i]); return n; };
  const point = u => { const n = num(u), sign = n >> 255n, y = n & (1n << 255n) - 1n; if (y >= P) return null; const y2 = mod(y * y), a = mod(y2 - 1n), b = mod(D * y2 + 1n); let x = mod(a * pow(b, 3n) * pow(a * pow(b, 7n), (P - 5n) / 8n)); const v = mod(b * x * x); if (v !== a) { if (v !== mod(-a)) return null; x = mod(x * I); } if (x === 0n && sign) return null; if ((x & 1n) !== sign) x = P - x; return [x, y, 1n, mod(x * y)]; };
  const slow = async (pub, sig, msg) => { const A = point(pub), R = point(sig.subarray(0, 32)), s = num(sig.subarray(32)); if (!A || !R || s >= L) return false; const all = new Uint8Array(64 + msg.length); all.set(sig.subarray(0, 32)); all.set(pub, 32); all.set(msg, 64); const k = mod(num(new Uint8Array(await crypto.subtle.digest('SHA-512', all))), L), y = mod(4n * inv(5n)), yb = new Uint8Array(32); for (let i = 0, t = y; i < 32; i++, t >>= 8n) yb[i] = Number(t & 255n); return same(mul(point(yb), s), add(R, mul(A, k))); };
  const check = async (pub, sig, msg) => { try { const k = await crypto.subtle.importKey('raw', pub, { name: 'Ed25519' }, false, ['verify']); return await crypto.subtle.verify({ name: 'Ed25519' }, k, sig, msg); } catch (e) { return slow(pub, sig, msg); } };

  async function open(kind, env, C) {
    if (!env || env.alg !== 'ed25519' || typeof env.data !== 'string' || typeof env.sig !== 'string') throw new Error('형식이 다름'); const key = C.keys.find(k => k.id === env.key); if (!key) throw new Error('모르는 서명 키');
    const data = bytes(env.data), head = enc(`GreatswordRNG/1\n${kind}\n`), msg = new Uint8Array(head.length + data.length); msg.set(head); msg.set(data, head.length); if (!await check(bytes(key.pub), bytes(env.sig), msg)) throw new Error('서명이 맞지 않음');
    const o = JSON.parse(new TextDecoder().decode(data)); if (o.type !== kind || o.repo !== `${C.owner}/${C.repo}` || !Number.isSafeInteger(o.serial)) throw new Error('다른 저장소의 정보'); return o;
  }

  /* ---------- 지금 보여 줄 것 고르기 (런처의 shared/channel.js와 같은 규칙) ---------- */
  const current = (ch, now) => { let best = ch && ch.stable ? { at: ch.stable.at || 0, entry: ch.stable } : null; for (const s of (ch && ch.scheduled) || []) if (s.channel === 'stable' && s.at <= now && (!best || s.at >= best.at)) best = { at: s.at, entry: Object.assign({}, s.entry, { at: s.at }) }; return best && best.entry; };
  const history = (ch, now) => ((ch && ch.history) || []).filter(h => (h.at || 0) <= now && !h.test).sort((a, b) => (b.at || 0) - (a.at || 0));
  const notices = (n, now) => ((n && n.items) || []).filter(x => (!x.start || x.start <= now) && (!x.end || now < x.end)).sort((a, b) => !!b.pinned - !!a.pinned || !!b.urgent - !!a.urgent || (b.start || b.createdAt || 0) - (a.start || a.createdAt || 0));
  const upcoming = (ch, now) => { const cur = current(ch, now), s = ((ch && ch.scheduled) || []).filter(x => x.announce === true && x.at > now && x.channel === 'stable' && (!cur || x.entry.version !== cur.version)).sort((a, b) => a.at - b.at)[0]; return s ? { version: s.entry.version, title: s.entry.title, at: s.at } : null; };
  const image = (C, g) => g && /^[0-9a-f]{64}$/.test(g.sha256) && /^(png|jpg|webp|gif)$/.test(g.ext) ? `${C.raw}/${C.owner}/${C.repo}/${C.branch}/meta/images/${g.sha256}.${g.ext}` : '';

  /* ---------- 읽기: 저장소 → 안 되면 GitHub API → 그래도 안 되면 홈페이지에 함께 둔 사본 ---------- */
  class Feed {
    constructor(C, get) { this.C = C; this.get = get || (u => fetch(u.url, { headers: u.headers || {}, cache: u.cache || 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' })); this.meta = { channel: null, notices: null }; this.live = { channel: false, notices: false }; }
    async take(kind, u) { const r = await this.get(u); if (!r.ok) throw new Error('응답 ' + r.status); const o = await open(kind, await r.json(), this.C), had = this.meta[kind]; if (!had || o.serial >= had.serial) this.meta[kind] = o; }
    async refresh() {
      const C = this.C; await Promise.all(Object.keys(PATHS).map(async k => { const src = [{ url: `${C.raw}/${C.owner}/${C.repo}/${C.branch}/${PATHS[k]}` }, { url: `${C.api}/repos/${C.owner}/${C.repo}/contents/${PATHS[k]}?ref=${C.branch}`, headers: { accept: 'application/vnd.github.raw+json' } }]; this.live[k] = false; for (const u of src) try { await this.take(k, u); this.live[k] = true; return; } catch (e) { this.error = e; } if (!this.meta[k]) try { await this.take(k, { url: `data/${k}.json`, cache: 'default' }); } catch (e) { this.error = e; } })); return this.live.channel || this.live.notices;
    }
    view(now = Date.now()) { const ch = this.meta.channel; return { game: current(ch, now), launcher: (ch && ch.launcher) || null, history: history(ch, now), upcoming: upcoming(ch, now), notices: notices(this.meta.notices, now) }; }
  }
  root.FEED = { Feed, open, current, history, notices, upcoming, image, slow };
})(typeof window !== 'undefined' ? window : globalThis);
