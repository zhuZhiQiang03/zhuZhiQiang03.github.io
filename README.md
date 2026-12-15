# 朱同学的工控笔记 · 个人主页

静态个人主页：全平台账号入口、已发布视频 / 笔记合集、电气工具库、工控电气英语专栏。纯 HTML/CSS/JS，无构建、无外部依赖，双击 `index.html` 即可离线打开。

## 目录

| 文件 | 作用 |
|---|---|
| `index.html` | 页面入口 |
| `styles.css` | 深/浅色主题与响应式样式 |
| `app.js` | 账号二维码卡片（点击直达 / 点开大图）、粉丝构成、学习路径、精选视频、视频筛选/搜索/分页、11 个电气工具的计算逻辑 |
| `data.js` | 由 `update-data.mjs` 生成的站点数据（账号、粉丝、351 条视频、封面） |
| `english.html` | 英语专栏页面入口 |
| `english.css` / `english.js` | 英语专栏样式、中英文搜索、分类筛选、分页、点击复制 |
| `english-data.js` | 英语专栏词库（1,238 个词条、14 个分类，由三份工控资料去重校正生成） |
| `update-data.mjs` | 从麦田工作台同步 B站/抖音视频与粉丝数，合并小红书快照、B站日期与封面映射 |
| `assets/avatar.jpg` | 头像（来自 B站公开头像） |
| `assets/icons/` | 平台应用图标（B站 / 抖音 / 小红书 / 视频号 / 公众号，SVG） |
| `assets/qr/` | B站 / 抖音 / 小红书 / 视频号二维码（PNG/JPG，扫描打开对应平台） |
| `assets/wechat-qr.jpg` | 微信公众号二维码 |
| `assets/xhs-notes.json` | 小红书 36 篇笔记快照（2026-12-15 从创作平台读取，含封面 URL） |
| `assets/bilibili-dates.json` | B站 23 条视频的发布日期映射（来自创作中心接口） |
| `assets/*-covers.json` | B站/抖音/小红书封面 URL 快照（用于下载封面） |
| `assets/covers/` | 本地视频封面（351 张 480×270 JPEG，约 8 MB；离线可用、不依赖平台图床过期时间） |
| `assets/covers.json` | 封面映射（`平台:id` → 本地封面路径） |
| `assets/preview.png` | 主页预览截图 |

## 打开

- 桌面快捷方式：`C:\Users\Administrator\Desktop\朱同学个人主页.lnk`
- 或直接双击 `C:\Users\Administrator\Documents\朱同学个人主页\index.html`

## 英语专栏

`english.html` 是独立的英语词汇专栏，主页导航与「05 / ENGLISH」板块均有入口：

- 收录 **1,238 个词条**，分为 14 个分类（基础通用、PLC / HMI 高频词、PLC 编程、控制理论、传感器、执行器、SCADA/HMI、电机与电力电子、工业通信、机器人、过程控制、信号处理、AI 与智能制造、工程实践）；
- 支持英文 / 中文搜索、分类筛选、分页加载；
- 点击任意词条复制英文术语，手机浏览器同样可用；
- 页面不显示任何“某某整理 / 来源”之类的署名或来源说明，只保留英语专栏本身；
- 60 页阅读文件实际是《新概念英语》式通用短文，不是工控词汇，因此没有把其中通用词混入这个专栏；如需要通用英语阅读，可后续另开一个专栏。

词条来源与去重规则：以 800+ 条目的《自动化专业英语大全》分类词表为主线，合并另外两份 PLC / HMI 词汇表；合并时统一小写去重、修正源文件拼写（如 Pannel → Panel、Pluse → Pulse、Son on → Servo On、Rasing edge → Rising edge），并按工控电气场景选择合适释义。例如：

- `Current` → **电流**（界面里也可能表示“当前”，已在释义中注明）
- `Manual` → **手册 / 手动**（按名词、形容词分别说明）
- `Sign` → **符号 / 标记**（不是“方向”；方向是 Direction）
- `Limit` → **限位 / 极限**（按语境）
- `Forward / Backward` → **正转、前进 / 反转、后退**
- `Query` → **查询 / 请求**；`Null` → **空 / 空值**；`Roll` → **滚筒**
- 合并重复条目并保留最常用的工控释义，如 Motor、Panel、Function、Ladder 等由主词条统一覆盖。

后续新增词汇资料时，可直接让我按同一规则继续合并到 `english-data.js`。

## 更新数据

在麦田工作台采集完最新数据后运行：

```powershell
node "C:\Users\Administrator\Documents\朱同学个人主页\update-data.mjs"
```

会重新生成 `data.js`。数据来源：
- `C:\Users\Administrator\maitian\mdldm-maitian\data\hub.db` 的 `account_videos` 与 `followers`
- `assets/xhs-notes.json`（小红书快照，需重新抓取）
- `assets/bilibili-dates.json`（B站发布日期快照）
- `assets/covers.json`（本地封面映射，缺失时卡片自动回退为平台色块）

账号链接/抖音号/小红书号等信息在 `update-data.mjs` 顶部维护。账号区已改成二维码优先布局：B站 / 抖音 / 小红书扫码打开主页，点击卡片也能直接跳转；公众号和视频号扫码关注（点击卡片可看大图）。`mp.weixin.qq.com/cgi-bin/settingpage?...token=...` 是公众号后台设置页（需要登录且带 token），不要放到公开网站上。

## 网站数据怎么更新、依赖什么

- 网站是纯静态页面，托管在 GitHub Pages；手机和朋友的访问不经过这台电脑，**不依赖麦田进程、也不依赖这台电脑的外网**。
- 如果这台电脑断网：已上线页面照常存在；只是无法采集新数据、无法推更新；`公网访问.bat` 的临时备用链接也会失效。
- 如果暂停 / 关闭麦田或电脑：网站照常访问，但数据停留在上一次生成 `data.js` 时的快照。下次用麦田采集后，本地运行 `node update-data.mjs`、`git add/commit/push`，约 1 分钟线上更新。
- 页面已不再显示数据更新日期和「麦田工作台」来源字样。

## 手机 / 朋友访问（临时公网链接）

这台电脑目前没有 GitHub 登录凭据。立刻可用。直接双击 `公网访问.bat`：

1. 它会启动本地静态服务（`serve.mjs`，端口 8790）和 Cloudflare 临时隧道；
2. 窗口里出现 `https://……trycloudflare.com` 就是公网地址，手机浏览器打开或微信发给朋友即可；
3. **电脑保持开机、这个窗口不要关**；重启后重新双击会得到新地址（旧链接失效）。

手机端已做适配：顶部横向导航 + **底部固定快捷栏（扫码 / 视频 / 工具 / 分享）**；账号二维码 2 列网格；学习路径横向滑动；视频单列、工具弹窗单列；最小 40px 点击区域；手机端精选视频显示「最新发布」，桌面端显示「最受欢迎」；分享按钮支持系统分享 / 复制链接。

### 公众号文章列表

`assets/wechat-articles.json` 当前已收录 1 篇文章（《无偿分享各类电工电气仿真学习软件包含虚拟机文件》）。把更多文章链接发给我，或自行按下面格式追加：

```json
[
  { "title": "文章标题", "url": "https://mp.weixin.qq.com/s/xxxx", "date": "2026-12-15" }
]
```

然后运行 `node update-data.mjs` 并推送即可自动显示文章卡片。

### 绑定自定义域名（可选）

如果你有域名：GitHub 仓库 Settings → Pages → Custom domain 填入域名，并在域名商添加 CNAME 指向 `zhuzhiqiang03.github.io`，开启 Enforce HTTPS。绑定后记得同步修改 `index.html` 的 canonical / og:url，以及 `README` / 功能台里的地址。
`分享主页` 按钮在公网地址下会调用系统分享或复制当前链接；本地 `file://` 预览时会提示先上线。

## 发布到网上（固定链接）

已发布到 GitHub Pages（用户站点仓库 `zhuzhiqiang03.github.io`）：

**固定地址：https://zhuzhiqiang03.github.io/**

更新流程（在站点目录执行）：

```powershell
git add -A
git commit -m "更新个人主页"
git push
```

如果修改了 `styles.css` / `app.js` / `data.js`，记得把 `index.html` 里对应的 `?v=...` 版本号改一下（例如 `20261215b`），避免访客浏览器继续用旧缓存。

GitHub Pages 会自动重新构建，通常 1 分钟内生效。临时公网隧道仍保留作备用（电脑开着才有效，地址会变）。

## 说明

- 工具结果为快速估算与学习参考，工程设计、选型和安全校验请以设备手册、现场条件和现行规范为准。
- 视频标题/播放数来自 2026-12-15 麦田工作台采集快照；更新请运行上面的同步命令。
