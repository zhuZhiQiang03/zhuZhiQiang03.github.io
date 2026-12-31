// 生成 feed.xml（RSS 2.0 订阅源）：最新视频/图文 + 课程进展
// 用法：node build-feed.mjs   （release.mjs 会在刷新版本号前自动调用）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://zhuzhiqiang03.github.io/';
const MAX_ITEMS = 40;

function loadData(file) {
  const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.window;
}

const data = loadData('data.js').SITE_DATA || {};
const course = loadData('courses-data.js').COURSE_DATA || {};

const PLATFORM = { bilibili: 'B站', douyin: '抖音', xhs: '小红书', wechat: '公众号' };
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function rfc822(dateStr) {
  const d = dateStr ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr + 'T09:00:00+08:00' : dateStr) : new Date();
  return (isNaN(d.getTime()) ? new Date() : d).toUTCString();
}

const items = [];
(course.courses || []).forEach(c => {
  items.push({
    title: '视频课程：' + (c.title || '新课程') + (c.status === 'live' ? ' 已上线' : c.status === 'beta' ? ' 更新中' : ' 筹备中'),
    link: SITE + 'courses.html',
    guid: SITE + 'courses.html#' + (c.id || 'course'),
    date: c.updatedAt || course.updatedAt || '',
    desc: [c.subtitle, c.summary].filter(Boolean).join(' — ') || '课程计划与章节大纲见课程页。',
    cat: '视频课程'
  });
});
if (!(course.courses || []).length) {
  items.push({
    title: '视频课程筹备中：PLC 入门与实战 / 数控维修与调试 / 现场排故与电工进阶',
    link: SITE + 'courses.html',
    guid: SITE + 'courses.html#preparing',
    date: course.updatedAt || '',
    desc: (course.stageNote || '课程计划与章节大纲见课程页。') + ' 方向：' + (course.plans || []).map(p => p.title).join('、'),
    cat: '视频课程'
  });
}

const works = (data.videos || []).map(v => ({
  title: v.title || '视频',
  link: v.url || '',
  guid: v.url || '',
  date: v.date || '',
  desc: (PLATFORM[v.platform] || v.platform || '视频') + ' 视频' + (v.date ? ' · ' + v.date : '') + (v.views ? ' · 播放 ' + v.views : ''),
  cat: PLATFORM[v.platform] || '视频'
})).concat((data.wechatArticles || []).map(a => ({
  title: a.title || '公众号图文',
  link: a.url || '',
  guid: a.url || '',
  date: a.date || '',
  desc: '公众号图文' + (a.date ? ' · ' + a.date : ''),
  cat: '公众号'
})));
works.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
works.filter(w => w.link).slice(0, MAX_ITEMS - items.length).forEach(w => items.push(w));

items.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
const latest = items.length ? rfc822(items[0].date) : new Date().toUTCString();

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
  '<channel>\n' +
  '  <title>朱同学的工控笔记 · 更新动态</title>\n' +
  '  <link>' + SITE + '</link>\n' +
  '  <atom:link href="' + SITE + 'feed.xml" rel="self" type="application/rss+xml" />\n' +
  '  <description>工业自动化、电气控制、PLC、数控机床与工业机器人实战笔记：最新视频、公众号图文与视频课程进展。</description>\n' +
  '  <language>zh-cn</language>\n' +
  '  <lastBuildDate>' + latest + '</lastBuildDate>\n' +
  '  <generator>build-feed.mjs</generator>\n' +
  items.map(it =>
    '  <item>\n' +
    '    <title>' + esc(it.title) + '</title>\n' +
    '    <link>' + esc(it.link) + '</link>\n' +
    '    <guid isPermaLink="' + (it.guid && it.guid.indexOf('http') === 0 ? 'true' : 'false') + '">' + esc(it.guid || it.link) + '</guid>\n' +
    '    <pubDate>' + rfc822(it.date) + '</pubDate>\n' +
    '    <category>' + esc(it.cat) + '</category>\n' +
    '    <description>' + esc(it.desc) + '</description>\n' +
    '  </item>').join('\n') +
  '\n</channel>\n</rss>\n';

fs.writeFileSync(path.join(ROOT, 'feed.xml'), xml, 'utf8');
console.log('feed.xml 已生成：' + items.length + ' 条，最新 ' + (items[0] ? items[0].date : '-'));
