// 生成全站静态搜索索引 search-index.js
// 用法：node build-search-index.mjs
// 数据来源：data.js（视频/图文）、各专题数据文件、app.js 工具定义、learn.js 路线步骤、courses-data.js
// 新增页面或数据后重新运行本脚本即可，搜索页 search.html 会自动读取。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function loadWindow(file) {
  const w = {};
  try { new Function('window', read(file))(w); } catch (e) { console.warn('读取失败：' + file + '：' + e.message); }
  return w;
}
const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const items = [];
function add(cat, title, sub, url, extra) {
  title = String(title == null ? '' : title).replace(/\s+/g, ' ').trim();
  if (!title) return;
  items.push({ c: cat, t: title, s: clip(sub || '', 180), u: url || '', x: extra ? clip(extra, 120) : '' });
}

// 1) 视频与公众号图文
const SITE = loadWindow('data.js').SITE_DATA || {};
const PLAT = { bilibili: 'B站', douyin: '抖音', xhs: '小红书', wechat: '公众号' };
(SITE.videos || []).forEach(v => {
  add('video', v.title, '', v.url || '', (PLAT[v.platform] || v.platform || '') + (v.date ? ' · ' + v.date : ''));
});
(SITE.wechatArticles || []).forEach(a => {
  add('article', a.title, '', a.url || '', '公众号图文' + (a.date ? ' · ' + a.date : ''));
});

// 2) 电气工具（从 app.js 的 TOOLS 定义提取）
const appJs = read('app.js');
const toolRe = /id: '([a-z][a-z0-9-]+)', icon: '[^']*', name: '([^']+)', desc: '([^']+)'/g;
let m, toolCount = 0;
while ((m = toolRe.exec(appJs))) {
  add('tool', m[2], m[3], 'index.html?tool=' + m[1] + '#tools', '电气工具箱');
  toolCount++;
}

// 3) 面试题库
const PI = loadWindow('plc-interview-data.js').INTERVIEW_DATA || loadWindow('plc-interview-data.js')[Object.keys(loadWindow('plc-interview-data.js'))[0]];
if (PI && Array.isArray(PI.groups)) {
  PI.groups.forEach(g => {
    (g.items || []).forEach((it, i) => {
      add('interview', it.q, it.a || '', 'plc-interview.html#qi-' + g.id + '-' + (i + 1), '网络整理 · ' + (g.book || '') + ' · ' + g.title + ' · 第 ' + it.n + ' 题');
    });
  });
}

// 4) 电气名词
const ET = loadWindow('electrical-terms-data.js').ELECTRICAL_TERMS;
if (ET && Array.isArray(ET.groups)) {
  ET.groups.forEach(g => {
    (g.items || []).forEach(it => add('terms', it.term, it.def, 'electrical-terms.html#term-' + it.n, g.title));
  });
}

// 5) 工控英语词汇
const EN = loadWindow('english-data.js').ENGLISH_DATA;
if (EN && Array.isArray(EN.words)) {
  EN.words.forEach(w => add('english', w.en, w.zh, 'english.html', w.cat));
}

// 6) 英语双语阅读
const ER = loadWindow('english-reading-data.js').ENGLISH_READING;
if (ER && Array.isArray(ER.lessons)) {
  ER.lessons.forEach(l => add('reading', 'Lesson ' + l.n + ' · ' + l.en, l.zh, 'english-reading.html#lesson-' + l.n, '双语阅读 · ' + (l.pairs ? l.pairs.length : 0) + ' 句'));
}

// 7) 六关学习路线课时
const CR = loadWindow('course-route-data.js').COURSE_ROUTE;
if (CR && Array.isArray(CR.levels)) {
  CR.levels.forEach(lv => {
    (lv.lessons || []).forEach(les => add('route', les.no + ' ' + les.title, les.goal || les.note || '', 'course-route.html#lesson-' + les.no, '第 ' + lv.no + ' 关 · ' + lv.name));
  });
}

// 8) 三条学习路线步骤（从 learn.js 提取标题与说明）
const learnJs = read('learn.js');
{
  const stepRe = /id: '([abc][1-5])', title: '([^']+)', desc: '([^']+)'/g;
  const routeName = { a: '电工入门', b: 'PLC 实战', c: '数控与现场排故' };
  while ((m = stepRe.exec(learnJs))) add('route', m[2], m[3], 'learn.html#path-' + m[1][0] + '-' + m[1], '学习路线 · ' + routeName[m[1][0]]);
}

// 9) 课程
const CS = loadWindow('courses-data.js').COURSE_DATA;
if (CS && Array.isArray(CS.courses)) {
  CS.courses.forEach(c => add('course', c.title, (c.subtitle || '') + ' ' + (c.summary || ''), 'courses.html#' + c.id, [c.category, c.level, c.status === 'preparing' ? '筹备中' : ''].filter(Boolean).join(' · ')));
}

// 10) 资源中心分类
[
  ['sim', '电工 / 电气仿真', '电脑上练接线、练电路、跑 PLC 的仿真软件'],
  ['plc', 'PLC 编程软件与博途', '西门子 200SMART、1200 编程软件，博途 / STEP7 与虚拟机镜像'],
  ['cnc', '数控仿真（SinuTrain / 828D）', '没机床也能练数控操作、换刀与报警菜单'],
  ['design', 'EPLAN / CAD 与图纸', '画电气原理图、出 PDF 图纸、批量打印'],
  ['buy', '选型与入门设备', '预算有限怎么买、买什么够练手'],
  ['get', '资料领取与交流群', '网盘资料、仿真软件合集与加群说明']
].forEach(g => add('resource', g[1], g[2], 'resources.html#res-' + g[0], '资源中心'));

// 11) 工控 Skill 列表
const SK = loadWindow('skills-data.js').SKILLS_DATA;
if (SK && Array.isArray(SK.tools)) {
  SK.tools.forEach(t => add('skill', t.name, [t.desc, t.input, t.output, t.kw].join(' '), 'skills.html#skill-' + t.id, [t.stage, t.statusText].filter(Boolean).join(' · ')));
}

// 11a) 非标设备培训课件（课程 + 章节）
const TR = loadWindow('training-data.js').TRAINING_DATA;
if (TR && Array.isArray(TR.courses)) {
  TR.courses.forEach(c => {
    add('training', c.name, c.desc, 'training.html#' + c.id + '-1', '非标设备培训 · ' + c.pages + ' 页 · ' + c.chapters.length + ' 个章节');
    c.chapters.forEach(ch => add('training', ch.title, c.short + ' · P' + ch.from + (ch.to > ch.from ? '–' + ch.to : '') + '（共 ' + (ch.to - ch.from + 1) + ' 页）' + (ch.kw ? ' · ' + ch.kw : ''), 'training.html#' + c.id + '-' + ch.from, '非标设备培训 · ' + c.short));
  });
}

// 11b) 数控专题（Siemens 资料链接）
const CNC = loadWindow('cnc-data.js').CNC_DATA;
if (CNC && Array.isArray(CNC.links)) {
  CNC.links.forEach(l => add('cnc', l.title, '', l.url || '', '数控专题 · 外部资料'));
}

// 12) 页面与专栏
[
  ['search.html', '全站搜索', '按分类搜索视频、图文、工具、面试题库、电气名词、英语词汇、学习路线与专栏'],
  ['training.html', '非标设备培训课件', '5 门课 1,148 页：非标设备电气技术培训、标准配件精讲、自动扫码枪调试、电气技术培训、28 款非标设备调试案例'],
  ['skills.html', '工控自动化 Skill 列表', '17 条工控工具与技能：EPLAN、TIA、威纶通、昆仑通态、三菱、AutoCAD 等，含输入输出、提示词与安装自检；附换机安装清单'],
  ['learn.html', '学习路线', '电工入门 / PLC 实战 / 数控与现场排故三条路线，每步配目标、知识点、实操任务、自测与进度'],
  ['resources.html', '资源中心', '仿真软件、博途、EPLAN、数控仿真、选型清单与资料领取'],
  ['courses.html', '视频课程', '电工基础入门、西门子 PLC 基础、PLC 编程实战、变频器与伺服控制、电气故障排查、数控维修基础 · 筹备中'],
  ['plc-interview.html', 'PLC 面试题库', '电气元件 / 编程 / 现场排查 300 题，含答案与解析'],
  ['electrical-terms.html', '电气名词解释', '105 个电气名词：电工基础 / 电力系统 / 电机 / 开关 / 接地 / 继电保护'],
  ['plc-roadmap.html', 'PLC 学习路线导图', '6 个阶段 × 7 个学习模块：思维导图可展开搜索'],
  ['commissioning.html', '设备架线调试流程', '11 步现场手册：定点定位 / 通电通气 / IO 与轴点位 / 仪表 / 视觉 / 数据 / 通讯 / 跑料 / 联机 / CT / 外观'],
  ['course-route.html', '六关学习路线', '6 关 34 课时 146 小节，每课带教学目标与一句话总结'],
  ['english.html', '工控电气英语词汇库', '14 个分类、1,238 个词条，支持发音与导出'],
  ['english-reading.html', '英语双语阅读', '60 篇课文、607 句英汉逐句对照'],
  ['cnc.html', '数控维修调试小工具', '840D / 828D / ONE 报警、M 代码、PLC 信号与资料入口'],
  ['about.html', '关于我', '我的经历时间线、现在在做什么、合作方式与联系方式'],
  ['stats.html', '数据看板', '平台对比、更新节奏、播放 Top 10 与内容结构'],
  ['updates.html', '更新动态', '最新视频、图文与课程进展，支持 RSS 订阅'],
  ['garden.html', '个人园地', '书籍分享、高性价比人生工作台与戒色资料库']
].forEach(p => add('page', p[1], p[2], p[0], '页面'));

const out = '/* 自动生成，请勿手改：修改数据后运行 node build-search-index.mjs 重新生成 */\nwindow.SEARCH_INDEX = ' + JSON.stringify(items) + ';\n';
fs.writeFileSync(path.join(ROOT, 'search-index.js'), out, 'utf8');
const byCat = {};
items.forEach(i => { byCat[i.c] = (byCat[i.c] || 0) + 1; });
console.log('search-index.js 已生成：' + items.length + ' 条，约 ' + Math.round(out.length / 1024) + ' KB');
console.log(byCat);
