#!/usr/bin/env node
// 会话关键词检索 v1（R-001 第一版）
// 用法: node scripts/session-find.mjs "关键词1 关键词2" [--limit 8] [--ctx 60] [--role all|user|ai]
// 说明: 只读 ~/.dsh/sessions 下的 session.v4.jsonl.zstd，不写、不改、不改名。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';

const argv = process.argv.slice(2);
const opt = { limit: 8, ctx: 60, root: path.join(os.homedir(), '.dsh', 'sessions'), role: 'all', show: 2 };
const q = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--limit') opt.limit = Number(argv[++i]);
  else if (a === '--ctx') opt.ctx = Number(argv[++i]);
  else if (a === '--root') opt.root = argv[++i];
  else if (a === '--role') opt.role = argv[++i];
  else if (a === '--show') opt.show = Number(argv[++i]);
  else q.push(a);
}
const terms = q.join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
if (!terms.length) {
  console.log('用法: node scripts/session-find.mjs "关键词" [--limit 8] [--ctx 60] [--role all|user|ai]');
  process.exit(1);
}

function walk(dir, out) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.jsonl.zstd')) out.push(p);
  }
  return out;
}

function readSession(file) {
  let text;
  try { text = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8'); } catch { return null; }
  const lines = text.split('\n').filter((l) => l.trim());
  let head = null;
  const blocks = [];
  for (const line of lines) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.type === 'session') { head = o; continue; }
    if (o.type === 'user/message') {
      for (const b of (o.data && o.data.content) || []) {
        if (b.type === 'text' && b.text) blocks.push({ role: 'user', text: b.text });
      }
    } else if (o.type === 'assistant/message') {
      const c = (o.data && o.data.message && o.data.message.content) || [];
      for (const b of c) {
        if (b.type === 'text' && b.text) blocks.push({ role: 'ai', text: b.text });
      }
    }
  }
  if (!head) return null;
  return { file, id: String(head.id || '').replace('session-', '').slice(0, 8), cwd: head.cwd || '?', at: head.createdAt || 0, blocks };
}

function snippet(text, term, ctx) {
  const low = text.toLowerCase();
  const i = low.indexOf(term);
  if (i < 0) return '';
  const s = Math.max(0, i - ctx);
  const e = Math.min(text.length, i + term.length + ctx);
  const raw = text.slice(s, e).replace(/\s+/g, ' ').trim();
  return (s > 0 ? '…' : '') + raw + (e < text.length ? '…' : '');
}

// ---- 缓存：mtime+size 没变就不重复解压（首跑慢，之后快）----
const CACHE_DIR = path.join(process.cwd(), '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'session-index.json');
function loadCache() {
  try { return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { return { v: 1, files: {} }; }
}
function saveCache(c) {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); fs.writeFileSync(CACHE_FILE, JSON.stringify(c)); } catch { /* 缓存写不了就算了 */ }
}

const t0 = Date.now();
const files = walk(opt.root, []);
const cache = loadCache();
let reused = 0;
const hits = [];
let bad = 0;
for (const f of files) {
  let st;
  try { st = fs.statSync(f); } catch { continue; }
  const key = f;
  const hit = cache.files[key];
  let s;
  if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) { s = hit; reused++; }
  else {
    s = readSession(f);
    if (s) cache.files[key] = { ...s, mtime: st.mtimeMs, size: st.size };
  }
  if (!s) { bad++; continue; }
  const found = [];
  for (const b of s.blocks) {
    if (opt.role !== 'all' && b.role !== opt.role) continue;
    const low = b.text.toLowerCase();
    if (!terms.every((t) => low.includes(t))) continue;
    found.push({ role: b.role, text: b.text, first: terms[0] });
  }
  if (found.length) hits.push({ session: s, count: found.length, found });
}
hits.sort((a, b) => b.count - a.count);
const ms = Date.now() - t0;
const shown = hits.slice(0, opt.limit);

console.log('查询: ' + terms.join(' + ') + '  扫描 ' + files.length + ' 个会话文件 (' + ms + 'ms)' + (bad ? '  跳过损坏 ' + bad : ''));
console.log('命中: ' + hits.length + ' 个会话 / ' + hits.reduce((n, h) => n + h.count, 0) + ' 处\n');
if (!hits.length) {
  console.log('没搜到。换短一点的关键词，或加 --role user 只搜你的话。');
  process.exit(0);
}
for (const h of shown) {
  const d = h.session.at ? new Date(h.session.at) : null;
  const when = d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '?';
  console.log('── ' + h.session.id + '  ' + when + '  ' + h.count + ' 处');
  console.log('   cwd: ' + h.session.cwd);
  for (const f of h.found.slice(0, opt.show)) {
    const tag = f.role === 'user' ? '[你]' : '[AI]';
    console.log('   ' + tag + ' ' + snippet(f.text, f.first, opt.ctx));
  }
  console.log('');
}
if (hits.length > shown.length) console.log('（还有 ' + (hits.length - shown.length) + ' 个会话没显示，加 --limit 看更多）');
saveCache(cache);
if (reused) console.log('（缓存复用 ' + reused + '/' + files.length + '，首跑会慢一次）');
