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
