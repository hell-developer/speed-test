'use strict';
// Speed Test — ping / download / upload via Cloudflare's public speed endpoints
// (CORS-enabled: Access-Control-Allow-Origin: *).
const DOWN = 'https://speed.cloudflare.com/__down?bytes=';
const UP = 'https://speed.cloudflare.com/__up';

const $ = id => document.getElementById(id);
let lang = 'fa';
const T = {
  fa: {ready:'آماده', ping:'در حال اندازه‌گیری پینگ…', down:'در حال تست دانلود…', up:'در حال تست آپلود…', done:'تمام شد ✅', running:'در حال تست…', start:'شروع تست', err:'اتصال به سرور تست برقرار نشد؛ اینترنت یا فیلترشکن را بررسی کن و دوباره تلاش کن.'},
  en: {ready:'Ready', ping:'Measuring ping…', down:'Testing download…', up:'Testing upload…', done:'Done ✅', running:'Testing…', start:'Start Test', err:'Could not reach the test server; check your connection or VPN and try again.'}
};

function setLang(l){
  lang = l;
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-fa]').forEach(el => { el.textContent = el.dataset[l]; });
  $('langBtn').textContent = l === 'fa' ? 'EN' : 'فا';
}
$('langBtn').addEventListener('click', () => setLang(lang === 'fa' ? 'en' : 'fa'));

// --- gauge (log scale so both slow and fast links read well) ---
const ARC = 409;
function setGauge(mbps){
  $('speedValue').textContent = mbps >= 100 ? Math.round(mbps) : mbps.toFixed(1);
  const frac = Math.min(1, Math.log10(1 + mbps) / Math.log10(1 + 1000));
  $('gaugeArc').style.strokeDashoffset = String(ARC * (1 - frac));
}

// --- live chart ---
const samples = [];
function drawChart(){
  const c = $('chart'), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#22304f'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++){ ctx.beginPath(); ctx.moveTo(0, c.height*i/4); ctx.lineTo(c.width, c.height*i/4); ctx.stroke(); }
  if (samples.length < 2) return;
  const max = Math.max(...samples.map(s => s.v), 10) * 1.15;
  const line = (key, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
    let started = false;
    samples.forEach((s, i) => {
      if (s.k !== key) return;
      const x = i / (samples.length - 1) * c.width;
      const y = c.height - (s.v / max) * (c.height - 16) - 8;
      started ? ctx.lineTo(x, y) : ctx.moveTo(x, y); started = true;
    });
    ctx.stroke();
  };
  line('down', '#f5c542'); line('up', '#2ee6a8');
}
function pushSample(kind, mbps){ samples.push({k: kind, v: mbps}); setGauge(mbps); drawChart(); }

// --- measurements ---
async function measurePing(){
  const times = [];
  for (let i = 0; i < 5; i++){
    const t0 = performance.now();
    const r = await fetch(DOWN + '0', {cache: 'no-store'});
    await r.arrayBuffer();
    const colo = r.headers.get('cf-meta-colo');
    if (colo) $('serverVal').textContent = 'Cloudflare · ' + colo;
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return Math.round(times[Math.floor(times.length / 2)]);
}

async function measureDownload(){
  // Warm up, then stream a large file and sample throughput.
  await (await fetch(DOWN + '100000', {cache: 'no-store'})).arrayBuffer();
  const total = 25_000_000;
  const res = await fetch(DOWN + total, {cache: 'no-store'});
  if (!res.ok || !res.body) throw new Error('download failed');
  const reader = res.body.getReader();
  let received = 0; const t0 = performance.now(); let last = t0; let lastBytes = 0;
  for (;;){
    const {done, value} = await reader.read();
    if (done) break;
    received += value.length;
    const now = performance.now();
    if (now - last >= 250){
      const mbps = (received - lastBytes) * 8 / ((now - last) / 1000) / 1e6;
      pushSample('down', mbps); last = now; lastBytes = received;
    }
    if (now - t0 > 12000){ try { await reader.cancel(); } catch(e){} break; }
  }
  const secs = (performance.now() - t0) / 1000;
  return received * 8 / secs / 1e6;
}

async function measureUpload(){
  const size = 10_000_000;
  const payload = new Uint8Array(size);
  for (let i = 0; i < size; i += 65536) payload[i] = i & 255;
  const t0 = performance.now();
  const timer = setInterval(() => {
    // Browsers don't expose upload progress for fetch; show elapsed-based estimate
    // only as gauge motion, final value comes from total time below.
  }, 250);
  try {
    const r = await fetch(UP, {method: 'POST', body: payload, cache: 'no-store'});
    if (!r.ok) throw new Error('upload failed');
    await r.text();
  } finally { clearInterval(timer); }
  const secs = (performance.now() - t0) / 1000;
  const mbps = size * 8 / secs / 1e6;
  pushSample('up', mbps);
  return mbps;
}

// --- history (localStorage) ---
const HKEY = 'speed-test-history';
function loadHistory(){ try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch(e){ return []; } }
function renderHistory(){
  const h = loadHistory();
  $('historyEmpty').hidden = h.length > 0;
  $('historyTable').hidden = h.length === 0;
  $('historyBody').innerHTML = h.map(r =>
    `<tr><td>${r.time}</td><td>${r.ping}</td><td>${r.down}</td><td>${r.up}</td></tr>`).join('');
}
$('clearHistory').addEventListener('click', () => { localStorage.removeItem(HKEY); renderHistory(); });

async function runTest(){
  const btn = $('startBtn');
  btn.disabled = true; btn.textContent = T[lang].running;
  $('statusMsg').textContent = ''; $('statusMsg').className = 'status';
  samples.length = 0; drawChart(); setGauge(0);
  try {
    $('phaseLabel').textContent = T[lang].ping;
    const ping = await measurePing();
    $('pingVal').textContent = ping;

    $('phaseLabel').textContent = T[lang].down;
    const down = await measureDownload();
    $('downVal').textContent = down.toFixed(1); setGauge(down);

    $('phaseLabel').textContent = T[lang].up;
    const up = await measureUpload();
    $('upVal').textContent = up.toFixed(1); setGauge(up);

    $('phaseLabel').textContent = T[lang].done;
    const h = loadHistory();
    h.unshift({time: new Date().toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-GB'),
               ping, down: down.toFixed(1), up: up.toFixed(1)});
    localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 20)));
    renderHistory();
  } catch (e) {
    $('phaseLabel').textContent = T[lang].ready;
    $('statusMsg').textContent = T[lang].err;
    $('statusMsg').className = 'status error';
  } finally {
    btn.disabled = false; btn.textContent = T[lang].start;
  }
}
$('startBtn').addEventListener('click', runTest);
renderHistory(); drawChart();
