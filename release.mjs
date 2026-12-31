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

// HTML 与站点 JS（用于脚本内动态按需加载的资源，如 originals.js / details.js / passages.js）
function listHtml(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      out.push(...listHtml(path.join(dir, ent.name)));
    } else if (/\.(html|js)$/i.test(ent.name)) {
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
    if (/^[a-z]+$/.test(tail)) {
      const chars = tail.split('');
      for (let i = chars.length - 1; i >= 0; i--) {
        if (chars[i] !== 'z') { chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1); return date + chars.join(''); }
        chars[i] = 'a';
      }
      return date + 'a' + chars.join('');
    }
  }
  return date + 'a';
}

// 先重建 RSS 订阅源（feed.xml），再刷新静态资源版本号
try {
  execFileSync(process.execPath, ['build-feed.mjs'], { cwd: ROOT, stdio: 'inherit' });
} catch (e) {
  console.warn('生成 feed.xml 失败（已跳过）：' + (e && e.message));
}

const indexFile = path.join(ROOT, 'index.html');
const firstHtml = fs.readFileSync(indexFile, 'utf8');
const m = firstHtml.match(/\?v=([A-Za-z0-9._-]+)/);
const current = m ? m[1] : '';
const version = nextVersion(current);

// 同步 Service Worker 的缓存版本号：新版本发布后旧缓存会在激活时自动清理
try {
  const swFile = path.join(ROOT, 'sw.js');
  if (fs.existsSync(swFile)) {
    const sw = fs.readFileSync(swFile, 'utf8');
    const next = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
    if (next !== sw) fs.writeFileSync(swFile, next, 'utf8');
  }
} catch (e) {
  console.warn('同步 sw.js 版本号失败（已跳过）：' + (e && e.message));
}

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
console.log(`版本号 ${current || '(无)'} → ${version}，改动 ${changed} / ${files.length} 个 HTML/JS 文件`);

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
