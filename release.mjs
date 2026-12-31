// 一键刷新静态资源版本号并发布
// 用法：
//   node release.mjs         只刷新 ?v= 版本号（不提交）
//   node release.mjs --push  刷新版本号后 git add/commit/push 到 GitHub Pages
//
// 说明：页面里所有本地资源的 ?v=xxx 会统一刷新为「当天日期 + 递增字母」，
// 避免浏览器或 CDN 缓存住旧的 CSS / JS。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(['.git', 'node_modules', 'assets', 'text', 'tools']);

function listHtml(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      out.push(...listHtml(path.join(dir, ent.name)));
    } else if (/\.html$/i.test(ent.name)) {
      out.push(path.join(dir, ent.name));
    }
  }
  return out;
}

function today() {
  const d = new Date();
  const [y, m, day] = [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  return '' + y + String(m).padStart(2, '0') + String(day).padStart(2, '0');
}

function nextVersion(current) {
  const date = today();
  if (current && current.startsWith(date)) {
    const tail = current.slice(date.length);
    if (/^[a-z]$/.test(tail) && tail !== 'z') return date + String.fromCharCode(tail.charCodeAt(0) + 1);
    if (/^[a-z]{2,}$/.test(tail)) return date + tail;
  }
  return date + 'a';
}

const indexFile = path.join(ROOT, 'index.html');
const firstHtml = fs.readFileSync(indexFile, 'utf8');
const m = firstHtml.match(/\?v=([A-Za-z0-9._-]+)/);
const current = m ? m[1] : '';
const version = nextVersion(current);

const RE = /(\.(?:css|js|mjs|html|webp|jpg|jpeg|png|svg|ico|json|webmanifest))\?v=[A-Za-z0-9._-]+/g;
let changed = 0;
const files = listHtml(ROOT);
for (const file of files) {
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(RE, '$1?v=' + version);
  if (after !== before) {
    fs.writeFileSync(file, after, 'utf8');
    changed++;
    console.log('更新版本号:', path.relative(ROOT, file));
  }
}
console.log(`版本号 ${current || '(无)'} → ${version}，改动 ${changed} / ${files.length} 个 HTML 文件`);

if (process.argv.includes('--push')) {
  const run = (args) => execFileSync('git', args, { cwd: ROOT, stdio: 'inherit' });
  run(['add', '-A']);
  const status = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT }).toString().trim();
  if (!status) {
    console.log('没有需要提交的改动');
  } else {
    run(['commit', '-m', `更新站点内容（${version}）`]);
    run(['-c', 'http.proxy=', '-c', 'https.proxy=', 'push', 'origin', 'main']);
    console.log('已推送到 GitHub Pages，构建通常需要几十秒。');
  }
}
