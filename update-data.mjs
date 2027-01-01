// 从麦田工作台数据库 + 小红书笔记快照生成 data.js
// 用法：node update-data.mjs
// 数据来源：
//   - C:\Users\Administrator\maitian\mdldm-maitian\data\hub.db（B站/抖音视频、粉丝数）
//   - assets/xhs-notes.json（小红书创作平台抓取的 36 篇笔记快照）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DB = process.env.MAITIAN_DB || 'C:\\Users\\Administrator\\maitian\\mdldm-maitian\\data\\hub.db';

// 站点展示的标题清洗：个人经历不出现院校 / 技校等字眼（只影响本站展示，不改平台原标题）
function cleanTitle(value) {
  return String(value == null ? '' : value)
    .replace(/我是一个技校生/g, '我是一个刚入行的年轻人')
    .replace(/中考失利被分流至技校/g, '早早步入社会')
    .replace(/技校/g, '社会');
}
const num = value => {
  if (typeof value === 'number') return value;
  const m = String(value ?? '').replace(/,/g, '').trim().match(/^(\d+(?:\.\d+)?)\s*(万|亿|k|m|w)?$/i);
  return m ? Math.round(Number(m[1]) * ({ 万: 1e4, 亿: 1e8, k: 1e3, m: 1e6, w: 1e4 }[m[2]?.toLowerCase()] || 1)) : 0;
};

let db = null;
let followers = { bilibili: 5090, douyin: 7343, xhs: 879, channels: 593 };
let videos = [];
const biliDatesFile = path.join(DIR, 'assets', 'bilibili-dates.json');
const biliDates = fs.existsSync(biliDatesFile)
  ? Object.fromEntries(JSON.parse(fs.readFileSync(biliDatesFile, 'utf8')).map(x => [x.bvid, x.ctime ? new Date(x.ctime * 1000).toISOString().slice(0, 10) : '']))
  : {};
const coversFile = path.join(DIR, 'assets', 'covers.json');
const covers = fs.existsSync(coversFile) ? JSON.parse(fs.readFileSync(coversFile, 'utf8')) : {};
try {
  db = new DatabaseSync(DB);
  const latest = db.prepare(`SELECT platform, total FROM followers f
    WHERE day=(SELECT MAX(day) FROM followers g WHERE g.platform=f.platform)`).all();
  for (const row of latest) if (row.total != null) followers[row.platform] = row.total;
  videos = db.prepare(`SELECT platform, id, title, url, published_at AS publishedAt, views, likes
    FROM account_videos WHERE active=1 AND platform IN ('bilibili','douyin')
    ORDER BY views DESC`).all().map(v => ({
      platform: v.platform, id: v.id, title: cleanTitle(v.title), url: v.url,
      views: v.views ?? 0, likes: v.likes ?? 0,
      date: v.publishedAt ? String(v.publishedAt).slice(0, 10) : (biliDates[v.id] || ''),
      cover: covers[`${v.platform}:${v.id}`] || '',
    }));
} catch (e) {
  console.warn('读取麦田数据库失败，视频列表仅包含小红书快照：' + e.message);
}

const xhsFile = path.join(DIR, 'assets', 'xhs-notes.json');
if (fs.existsSync(xhsFile)) {
  for (const note of JSON.parse(fs.readFileSync(xhsFile, 'utf8'))) {
    if (!note.id) continue;
    const s = note.stats || [];
    videos.push({
      platform: 'xhs', id: note.id, title: cleanTitle(note.title),
      url: `https://www.xiaohongshu.com/explore/${note.id}`,
      views: num(s[0]), likes: num(s[2]),
      date: (note.time || '').slice(0, 10),
      cover: covers[`xhs:${note.id}`] || '',
    });
  }
}

const accounts = [
  { id: 'bilibili', name: '哔哩哔哩', short: 'B站', handle: 'UID 329544614', copy: '329544614',
    followers: followers.bilibili, label: '粉丝', url: 'https://space.bilibili.com/329544614',
    desc: '系统教程 · PLC 实战 · 免费资料', accent: '#00a1d6' },
  { id: 'douyin', name: '抖音', short: '抖音', handle: '抖音号 139601q', copy: '139601q',
    followers: followers.douyin, label: '粉丝',
    url: 'https://www.douyin.com/user/MS4wLjABAAAAxtUsOK5WuanQC9FNxSVNSYXwWqqQ0eHN4RfAlA6qz_o',
    desc: '短视频速览 · 现场实操', accent: '#fe2c55' },
  { id: 'xhs', name: '小红书', short: '小红书', handle: '小红书号 5234118957', copy: '5234118957',
    followers: followers.xhs, label: '粉丝',
    url: 'https://www.xiaohongshu.com/user/profile/6222d7f20000000010008070',
    desc: '图文笔记 · 经验整理', accent: '#ff2442' },
  { id: 'wechat', name: '微信公众号', short: '公众号', handle: '微信搜索 / 扫一扫：朱同学的工控笔记', copy: '朱同学的工控笔记',
    followers: null, label: '', url: '',
    desc: '微信扫码关注 · 图文长文', accent: '#07c160' },
  { id: 'channels', name: '微信视频号', short: '视频号', handle: '微信搜索：朱同学的工控笔记', copy: '朱同学的工控笔记',
    followers: followers.channels, label: '关注者', url: '',
    desc: '微信扫码关注 · 同步更新', accent: '#fa9d3b' },
];

let wechatArticles = [];
try {
  const af = path.join(DIR, 'assets', 'wechat-articles.json');
  if (fs.existsSync(af)) wechatArticles = JSON.parse(fs.readFileSync(af, 'utf8'));
} catch (e) { console.warn('读取公众号文章列表失败：' + e.message); }

const data = {
  updatedAt: new Date().toISOString().slice(0, 10),
  profile: {
    name: '朱同学的工控笔记',
    en: 'ZHU · INDUSTRIAL AUTOMATION NOTES',
    location: '江苏 · 江阴',
    tagline: '工业自动化 · 电气控制 · PLC · 维修电工 · 数控机床 · 工业机器人',
    bio: '我是朱同学，在江苏江阴做电气自动化，平时研究数控机床和工业机器人。做内容的出发点很朴素：只讲现场能用的东西——选型怎么选、接线怎么接、调试怎么调、故障怎么查，把踩过的坑做成能反复看的视频和笔记。',
    avatar: 'assets/avatar.jpg',
  },
  accounts,
  videos,
  wechatArticles,
};

const out = path.join(DIR, 'data.js');
fs.writeFileSync(out, 'window.SITE_DATA = ' + JSON.stringify(data, null, 2) + ';\n');
const counts = videos.reduce((m, v) => { m[v.platform] = (m[v.platform] || 0) + 1; return m; }, {});
console.log(`已生成 ${out}：${videos.length} 条视频（${Object.entries(counts).map(([k, v]) => k + ' ' + v).join(' / ')}），粉丝合计 ${accounts.reduce((n, a) => n + (a.followers || 0), 0)}`);
