(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s); };
  var fmt = Z.fmt || function (n) { return String(n == null ? '' : n); };
  var toast = Z.toast || function () {};
  var D = window.SITE_DATA || {};

  var LIFE_RE = /(黄霄雲|演唱会|唱歌|桌搭|林俊杰|书籍推荐|克里希那穆提|与神对话|哲学|听音乐|我的桌面|电竞房|自习室|宇宙无敌号)/;
  var PLAT = {
    bilibili: { label: 'B站', cls: 'b-bili' },
    douyin: { label: '抖音', cls: 'b-dy' },
    xhs: { label: '小红书', cls: 'b-xhs' },
    wechat: { label: '公众号', cls: 'b-wx' }
  };
  var STORE = 'zhu-learn-progress';

  var works = (D.videos || []).map(function (v) {
    return { title: v.title || '', url: v.url || '', date: v.date || '', views: v.views || 0, platform: v.platform || 'douyin', isArticle: false };
  }).concat((D.wechatArticles || []).map(function (a) {
    return { title: a.title || '', url: a.url || '', date: a.date || '', views: 0, platform: 'wechat', isArticle: true };
  }));

  var PATHS = [
    {
      id: 'a', no: 'ROUTE 01', name: '电工入门', sub: '先能上手接线',
      desc: '从认工具、认元件开始，到能照着图把一台设备接起来，再用仿真软件在电脑上反复练。适合零基础、刚转行或者还在读书的同学。',
      steps: [
        { id: 'a1', title: '工具与仪表', desc: '先把吃饭的家伙认全：万用表、钳形表、电笔、压线钳、电动螺丝刀，知道每样在什么场合用、怎么用。', re: /工具|万用表|钳形|电笔|仪表/, exclude: /电脑重启/ },
        { id: 'a2', title: '接线与元件', desc: '认识接触器、继电器、步进驱动器、编码器，能照着图把电路接出来。', re: /接线|步进|驱动器|接触器|继电器|回路|编码器/, tools: [{ label: '英语专栏：看懂元件与图纸代号', href: 'english.html' }] },
        { id: 'a3', title: '电路仿真与虚拟机', desc: '没有实物也能练：先在电脑上把电路和 PLC 跑起来，弄坏了也不心疼。', re: /仿真|虚拟机/, exclude: /数控/ },
        { id: 'a4', title: '选型与添置设备', desc: '预算有限怎么买、买什么不踩坑。设备不用一步到位，够练手就行。', re: /购买设备|选型|调试板|二手|分拣/, tools: [{ label: '资源中心：软件、清单与资料', href: 'resources.html' }] },
        { id: 'a5', title: '现场习惯与出差', desc: '真实现场是什么样：值班、出差、装配电工的日常，以及安全这根底线。', re: /第一次出差|出差|装配电工|值班|安全/, exclude: /工具/ }
      ],
      more: [
        { label: '资源中心：把仿真软件装上', href: 'resources.html' },
        { label: '英语专栏：图纸和手册里的英文', href: 'english.html' }
      ]
    },
    {
      id: 'b', no: 'ROUTE 02', name: 'PLC 实战', sub: '从接线到通讯',
      desc: '以西门子 200SMART 和 1200 为主线：入门、接线、组态分布式 IO、通讯与远程，最后用仿真和 mini 项目练手。',
      steps: [
        { id: 'b1', title: '入门与软件环境', desc: '先弄清楚 PLC 能干什么、软件装什么、没有实物怎么开始。', re: /200smart|200SMART|博途|TIA|SCL|STEP7|PLC指令|PLSY|模块兼容|最新款软件/ },
        { id: 'b2', title: '接线与调试', desc: '把 PLC 的电源、输入输出点接对，接完能连上电脑把程序下进去。', re: /plc.{0,10}接线|接线.{0,10}plc|接线调试板|调试板|练习板|接线概览/ },
        { id: 'b3', title: '组态与分布式 IO', desc: '1200 加 ET200SP 是现场很常见的组合，学会在博途里组态并跑通。', re: /ET200SP|分布式IO|组态/ },
        { id: 'b4', title: '通讯与远程', desc: '触摸屏、远程下载和监控——少跑现场、把程序调明白的实用招。', re: /通讯|通信|Modbus|Profinet|远程下载|远程监控|远程调试/, exclude: /组态/ },
        { id: 'b5', title: '仿真与虚拟机', desc: '在虚拟机里装博途、跑仿真，把软件环境和练习成本降到最低。', re: /仿真|虚拟机/, exclude: /数控/ }
      ],
      more: [
        { label: '资源中心：博途 / 虚拟机 / 200SMART 软件', href: 'resources.html' },
        { label: '视频课程：PLC 入门与实战（筹备中）', href: 'courses.html' }
      ]
    },
    {
      id: 'c', no: 'ROUTE 03', name: '数控与现场排故', sub: '能查会修',
      desc: '围绕西门子 840D / 828D、发那科和常用仿真器，从认识系统到查报警、看梯形图，再到变频器、伺服和真实故障案例。',
      steps: [
        { id: 'c1', title: '认识数控系统', desc: '先知道一台数控设备由什么组成，西门子、发那科各自长什么样。', re: /数控.{0,8}(认识|入门|介绍|系统)|SINUMERIK|发那科|FANUC|840D|828D/ },
        { id: 'c2', title: '操作与参数', desc: '原点、软限位、梯形图、报警号——维修最常打交道的几件事。', re: /原点|软限位|梯形图|1451|DB2|M代码|数控.{0,6}报警/, tools: [{ label: '数控专栏：报警号 / M 代码 / DB 地址查询', href: 'cnc.html' }] },
        { id: 'c3', title: '数控仿真练习', desc: 'SinuTrain 等仿真器，没机床也能把操作和换刀练熟。', re: /数控仿真|SinuTrain|数控模拟|西门子数控.{0,6}模拟|828d.{0,6}仿真|840d.{0,6}仿真|3款数控/ },
        { id: 'c4', title: '变频器与伺服', desc: '变频器、步进和伺服驱动，调速与定位的现场基础。', re: /变频器|伺服|步进|驱动器/ },
        { id: 'c5', title: '故障案例', desc: '看真实案例怎么排查，比看十遍说明书管用：接触器跳舞、设备抖动、报警查不到原因。', re: /故障|排故|接触器|设备维修|维修日常|异常|不转|抖动|跳舞|坏了/, exclude: /工具/ }
      ],
      more: [
        { label: '数控维修调试小工具（840D / 828D / ONE）', href: 'cnc.html' },
        { label: '视频课程：数控维修与调试（筹备中）', href: 'courses.html' }
      ]
    }
  ];

  // 每一步的学习目标、知识点、实操任务与阶段自测（真实学习内容，可离线使用）
  var STEP_DETAIL = {
    a1: {
      goal: '认识万用表、钳形表、电笔、压线钳、电动螺丝刀，知道什么场合用哪种。',
      points: ['万用表：交直流电压、电阻、通断蜂鸣档，先选对档位再测量', '钳形表：不断线测运行电流，卡单根导线才准', '验电笔 / 验电器：确认是否带电，不能代替万用表测电压', '压线钳与冷压端子：线径和端子规格要匹配，压紧不松脱'],
      practice: '用自己的万用表测一节干电池电压、一个电阻阻值，再用蜂鸣档确认一根导线是否导通。',
      quiz: [
        { q: '万用表测交流 220V 时，档位应该怎么选？', a: '拨到交流电压档（V~），量程高于 220V（如 600V 档），表笔插在电压/电阻插孔，手不要碰金属表笔尖。' },
        { q: '钳形表为什么不能同时卡住两根线测电流？', a: '火线和零线电流方向相反、大小接近，同时卡住会相互抵消，读数接近 0；应只卡其中一根。' }
      ]
    },
    a2: {
      goal: '认识接触器、继电器、步进驱动器、编码器，能照着电气图把基本回路接出来。',
      points: ['接触器：线圈通电吸合主触点，常开 / 常闭辅助触点用于自锁与互锁', '中间继电器：小信号控制大回路，起隔离与扩展触点作用', '步进驱动器与编码器：脉冲控制位置，编码器反馈实际位置 / 速度', '接线规范：断电验电后接线，端子压冷压头，线号与图纸一一对应'],
      practice: '拿一个接触器和一个按钮，照图接出点动控制回路（含停止按钮），通电试运行并说明自锁是怎么形成的。',
      quiz: [
        { q: '接触器自锁是怎么实现的？', a: '把接触器自身的常开辅助触点与启动按钮并联，按钮松开后线圈仍通过该触点保持得电。' },
        { q: '常闭（NC）触点在未通电时是什么状态？', a: '未通电（未动作）时是闭合导通的；线圈得电动作后断开。' }
      ]
    },
    a3: {
      goal: '没有实物也能在电脑上练习接线、电路与 PLC 程序。',
      points: ['电工电路仿真：先练基础回路，确认接线逻辑正确再上实物', '虚拟机安装：关闭 Hyper-V 冲突、导入镜像后装 PLC 编程软件', '软件安装顺序：先装 STEP7 / TIA 基础环境，再装 PLC 编程软件与仿真器', '仿真限制：仿真通过不等于现场安全，真实接线仍需断电验电'],
      practice: '在仿真软件里搭一个启保停电路，动作正确后，再用虚拟机把 PLC 编程软件装上并创建第一个项目。',
      quiz: [
        { q: '为什么建议先用虚拟机装工控软件？', a: '工控软件体积大、组件多，虚拟机可做快照、装坏了能快速还原，也不污染日常电脑。' },
        { q: '仿真里跑通了程序，可以直接接到真实设备上吗？', a: '不行。要核对 IO 点位、电源与公共端、急停联锁和现场接线，按手册逐步调试。' }
      ]
    },
    a4: {
      goal: '预算有限时知道买什么、买多少够练手。',
      points: ['先定品牌方向：练手常用西门子 200SMART / 1200，按目标岗位选', '最小配置：PLC 主机 + 开关电源 + 按钮 / 指示灯 + 导线 + 小负载', '二手与调试板：小设备够用，注意电源电压与 IO 类型（继电器 / 晶体管）', '投资顺序：先软件与仿真 → 再主机与基本元件 → 最后加驱动与通讯模块'],
      practice: '列出自己的入门采购清单，写清型号、单价与用途，把总价控制在预算内。',
      quiz: [
        { q: '200SMART 的继电器输出和晶体管输出怎么选？', a: '继电器输出适合带交流负载、动作频率不高的场合；晶体管输出（DC）适合高频脉冲、驱动步进 / 伺服等。' },
        { q: '零基础只买一台 PLC 主机够不够？', a: '不够，还需要 24V 开关电源、按钮 / 指示灯等输入输出元件和导线；有电脑和软件后才能完整练一遍。' }
      ]
    },
    a5: {
      goal: '了解真实现场的节奏与安全底线。',
      points: ['安全第一：断电、验电、挂牌上锁，带电作业必须有监护和绝缘工具', '装配电工 / 值班 / 出差：每种岗位的日常任务与注意点', '现场沟通：改动前先确认，改完做记录，图纸与程序保持一致', '个人保护：劳保用品、登高与临时用电按现场规定执行'],
      practice: '给自己写一份「到现场第一小时」检查清单：验电、确认急停位置、看图纸版本、问清设备状态。',
      quiz: [
        { q: '检修前为什么要验电并挂牌上锁？', a: '防止他人误合闸或电容器件残余电压伤人，确保在断电状态下作业。' },
        { q: '现场发现实际接线与图纸不一致时，应该怎么做？', a: '先停下来确认，向负责人或熟悉设备的人核实，记录实际改动后再按变更流程处理，不要凭猜测送电。' }
      ]
    },
    b1: {
      goal: '弄清 PLC 能干什么、装什么软件、没有实物怎么开始。',
      points: ['PLC 的作用与扫描周期：输入采样 → 程序执行 → 输出刷新', 'S7-200 SMART：STEP7-Micro/WIN SMART 编程，适合入门', 'S7-1200：TIA Portal 博途编程，常用梯形图与 SCL', '没有实物：用 PLC 仿真软件或虚拟机装博途练习'],
      practice: '在 STEP7-Micro/WIN SMART 里新建项目，写一个按钮控制指示灯的梯形图并编译通过。',
      quiz: [
        { q: 'PLC 的扫描周期包括哪几个阶段？', a: '读输入（采样）、执行用户程序、写输出，另外还有自诊断与通讯处理。' },
        { q: '200SMART 和 1200 用的编程软件分别是？', a: '200SMART 用 STEP7-Micro/WIN SMART；1200 用 TIA Portal（博途）。' }
      ]
    },
    b2: {
      goal: '把 PLC 电源、输入输出接对，能连上电脑下载程序。',
      points: ['电源与接地：L+ / M 接 24V 直流，PE 接地；不同型号供电方式看铭牌', '输入接线：按钮 / 开关接 DI，公共端 1M / 2M 极性要正确', '输出接线：继电器输出接交流负载，晶体管输出接直流负载并注意公共端', '下载调试：设置电脑 IP 与 PLC 同网段，用编程软件搜索并下载'],
      practice: '选继电器输出型 PLC，接一个启动按钮和一个指示灯，下载程序后按下按钮看指示灯动作。',
      quiz: [
        { q: '输入点指示灯亮但程序里对应输入不置位，先查什么？', a: '查程序地址与物理通道是否对应、公共端（1M / 2M）接线与极性是否正确、输入电源是否正常。' },
        { q: '1200 PLC 与电脑直连下载程序，电脑 IP 应该怎么设？', a: '与 PLC 接口 IP 处于同一网段，例如 PLC 为 192.168.0.1，电脑可设 192.168.0.10 / 255.255.255.0。' }
      ]
    },
    b3: {
      goal: '学会 1200 + ET200SP 的组态，把远程 IO 跑通。',
      points: ['PROFINET 组态：TIA Portal 中添加 IO 设备并分配设备名称', 'ET200SP 结构：接口模块 + 基座单元 + 信号模块，按顺序插装', '设备名称与 IP：通过在线访问分配设备名称，再下载组态', '地址映射：组态后的 I / Q 地址与程序中使用的地址一一对应'],
      practice: '在博途里创建一个 1214C + ET200SP（至少 1 个 DI 模块）的项目，完成组态与编译。',
      quiz: [
        { q: 'PROFINET 中设备名称有什么作用？', a: 'PLC 通过设备名称识别远程 IO 设备；设备名不对会报错或找不到站。' },
        { q: 'ET200SP 的浅色基座和深色基座有什么区别？', a: '浅色基座通常需要配 24V 供电端子，用于给模块供电或负载组；深色基座不带电源端子，通过总线和内部供电。' }
      ]
    },
    b4: {
      goal: '掌握触摸屏、远程下载与监控等现场常用通讯手段。',
      points: ['HMI 通讯：PLC 与触摸屏通过以太网或串口连接，注意 IP 与协议', 'Modbus / Profinet：学会用 PLC 与变频器、仪表通讯读写数据', '远程下载 / 监控：通过网络连接远程调试，先确认现场允许操作', '通讯排查：先 ping 通，再查设备名 / IP、端口与程序里的通讯参数'],
      practice: '用博途的在线功能连上 PLC，完成一次程序上传 / 下载并监视一个变量的实时值。',
      quiz: [
        { q: 'PLC 与触摸屏连不上，第一步查什么？', a: '先用 ping 确认网络连通，再核对 IP、网段与触摸屏连接设置里的 PLC 型号和协议。' },
        { q: '远程下载前最关键的安全确认是什么？', a: '确认远程指向的是目标设备、现场处于允许调试的状态，并做好程序备份，避免误改运行中的产线。' }
      ]
    },
    b5: {
      goal: '用仿真环境把程序先跑通，降低练习成本。',
      points: ['S7-PLCSIM：博途自带的仿真器，可在无实物时运行与监控程序', '仿真接线：仿真 PLC 支持数字量输入输出模拟，可配合 HMI 仿真联调', '程序结构：模块化 FB / FC 调用、符号表命名规范', '从仿真到实物：核对 IO 与公共端、互锁与急停，再逐步带载'],
      practice: '用 PLCSIM 仿真一个电机启保停程序，加入急停与过载保护并由仿真输入触发观察输出变化。',
      quiz: [
        { q: 'S7-PLCSIM 能直接模拟哪些信号？', a: '可模拟数字量输入输出和部分模拟量接口，支持与 HMI 仿真联调，但不代表现场接线与负载特性。' },
        { q: '为什么要使用 FB / FC 模块化编程？', a: '便于复用与维护，函数可传参，对不同设备多次调用同一逻辑，排错也更容易定位。' }
      ]
    },
    c1: {
      goal: '了解一台数控设备由什么组成，认识西门子与发那科。',
      points: ['数控系统组成：CNC 控制器、伺服驱动器、伺服电机、机械传动与反馈装置', '常见系统：西门子 SINUMERIK 840D / 828D / 808D，发那科 FANUC', '机床类型：车床、铣床、加工中心等常见配置', '操作面板与界面：MCP 机床控制面板、各按键与报警显示'],
      practice: '找一台设备的操作面板，指出急停、进给倍率、循环启动、主轴停止等常用按键的位置。',
      quiz: [
        { q: '数控系统主要由哪几部分组成？', a: 'CNC 数控装置、伺服驱动与反馈系统、机械传动机构及辅助装置组成。' },
        { q: '828D 与 840D sl 的常见定位区别是？', a: '828D 多用于中小型标准机床，集成度高、成本较低；840D sl 面向中高端与复杂机床，模块化与扩展能力更强。' }
      ]
    },
    c2: {
      goal: '掌握原点、软限位、梯形图、报警号查询等维修核心操作。',
      points: ['回原点：回零顺序与参考点丢失后的重新回零', '软限位与参数：软限位由参数设定，不能替代硬限位与机械保护', '梯形图与 PLC 信号：通过 DB 地址查输入输出与联锁条件', '报警号排查：报警号对应故障原因与处理建议，先查报警记录'],
      practice: '打开数控专栏的报警号 / M 代码 / DB 地址查询页，查一个常见报警号，并说明它会触发哪些联锁。',
      quiz: [
        { q: '机床回不了原点，需要先看什么？', a: '先看报警信息，常见是减速开关 / 编码器信号异常、参数设定错误或操作模式不对，确认后再按回零顺序执行。' },
        { q: '软限位和硬限位有什么区别？', a: '软限位由参数设定在软件里限制轴运动范围，可被参数修改；硬限位是机械 / 行程开关保护，可靠性更高。' }
      ]
    },
    c3: {
      goal: '用 SinuTrain 等仿真器在没机床的情况下练熟操作与换刀。',
      points: ['SinuTrain 安装：匹配 840D / 828D 系统版本，选好机床模板', '基本操作：回参考点、手动 / 自动模式切换、程序编辑与校验', '换刀与对刀：刀库管理、对刀与刀补输入', '报警模拟：故意触发报警，练习读报警与排查思路'],
      practice: '在 SinuTrain 里编写并仿真一个简单外圆车削或铣削程序，完成一次对刀与换刀操作。',
      quiz: [
        { q: '仿真器能替代真机练习吗？', a: '不能完全替代。仿真适合熟悉界面、操作流程与程序校验，但无法还原真实切削、负载与机械故障。' },
        { q: '仿真前第一件事是什么？', a: '确认机床型号与系统版本、选择正确模板，熟悉急停与安全操作流程。' }
      ]
    },
    c4: {
      goal: '掌握调速与定位的现场基础。',
      points: ['变频器：启停与频率给定方式、基本参数设置、加减速时间', '变频器常见故障：过流、过压、欠压、过热与过载的排查顺序', '伺服与步进：定位控制、驱动器参数与电子齿轮比', '选型与接线：按负载功率选型，动力线与信号线分开走线并可靠接地'],
      practice: '列出变频器上电前检查项（电源、电机接线、接地、控制端子）并说明首次运行时频率从低开始的原因。',
      quiz: [
        { q: '变频器报过流，可能常见原因有哪些？', a: '加减速时间过短、负载突变、电机或输出侧短路、参数设置与电机不匹配。' },
        { q: '伺服和步进的主要区别？', a: '伺服有反馈闭环，可定位与力矩控制，精度和动态性能好且可监控报警；步进开环控制，低速力矩好但高速易失步。' }
      ]
    },
    c5: {
      goal: '通过真实案例建立排故思路：先看现象，再查电源 / 信号 / 联锁。',
      points: ['故障排查顺序：先观察现象与报警，再看电源、信号与联锁，最后定位元件', '常见案例：接触器跳动、设备抖动、不转、异常噪声与报警', '电气与机械分开判断：听声音、看电流、看温度与点位（注意安全）', '记录与复盘：把故障现象、原因、处理方法和预防措施记下来'],
      practice: '选一个专栏里的真实故障案例，按「现象 → 排查步骤 → 原因 → 处理」写成自己的排故笔记。',
      quiz: [
        { q: '接触器频繁吸合释放（跳舞），先查什么？', a: '先查线圈供电电压是否稳定、控制回路接线是否松动，以及自锁触点与按钮接触是否可靠。' },
        { q: '设备抖动但不报警，排查思路是什么？', a: '先看机械负载与传动是否卡滞 / 松动，再查驱动器参数、编码器反馈与电源 / 接地干扰，电气机械分开验证。' }
      ]
    }
  };
  var PATH_NEXT = [
    { label: '下一阶段：PLC 实战', href: '#path-b' },
    { label: '下一阶段：数控与现场排故', href: '#path-c' },
    { label: '下一阶段：去面试题库检验一下', href: 'plc-interview.html' }
  ];
  PATHS.forEach(function (path, pi) {
    path.next = PATH_NEXT[pi] || null;
    path.steps.forEach(function (step) {
      var d = STEP_DETAIL[step.id];
      if (d) Object.assign(step, d);
    });
  });

  function loadDone() {
    try {
      var o = JSON.parse(localStorage.getItem(STORE) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  var done = loadDone();
  function saveDone() { try { localStorage.setItem(STORE, JSON.stringify(done)); } catch (e) {} }

  /* 给每一步挑出匹配的原视频（按播放量取前 4 条，同一路线内不重复） */
  var picked = {};
  PATHS.forEach(function (path) {
    var used = {};
    path.steps.forEach(function (step) {
      var list = works.filter(function (w) {
        if (LIFE_RE.test(w.title)) return false;
        if (step.exclude && step.exclude.test(w.title)) return false;
        if (!step.re.test(w.title)) return false;
        if (used[w.url]) return false;
        return true;
      }).sort(function (a, b) { return (b.views - a.views) || (a.date < b.date ? 1 : -1); });
      picked[step.id] = list.slice(0, 4);
      picked[step.id].forEach(function (w) { used[w.url] = true; });
    });
  });

  function totalSteps() {
    var n = 0;
    PATHS.forEach(function (p) { n += p.steps.length; });
    return n;
  }

  function videoHTML(w) {
    var title = String(w.title || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim() || w.title;
    var p = PLAT[w.platform] || PLAT.douyin;
    var meta = w.isArticle ? ('公众号图文' + (w.date ? ' · ' + w.date : '')) : (fmt(w.views) + ' 播放');
    return '<a class="lp-video" href="' + esc(w.url) + '" target="_blank" rel="noopener">' +
      '<span class="u-badge ' + p.cls + '">' + p.label + '</span>' +
      '<span class="lp-video-t">' + esc(title) + '</span>' +
      '<span class="lp-video-v">' + esc(meta) + '</span></a>';
  }

  var contBtn = document.getElementById('lpContinue');
  function nextStep() {
    for (var pi = 0; pi < PATHS.length; pi++) {
      var p = PATHS[pi];
      for (var si = 0; si < p.steps.length; si++) {
        if (!done[p.steps[si].id]) return { path: p, step: p.steps[si], index: si };
      }
    }
    return null;
  }
  function syncContinue() {
    if (!contBtn) return;
    var nx = nextStep();
    if (!nx) {
      contBtn.disabled = true;
      contBtn.textContent = '全部完成 ✓';
      contBtn.title = '三条路线的步骤都已勾完';
      return;
    }
    contBtn.disabled = false;
    contBtn.textContent = '继续学习：' + nx.step.title;
    contBtn.title = '跳到「' + nx.path.name + '」第 ' + (nx.index + 1) + ' 步';
  }
  if (contBtn) contBtn.addEventListener('click', function () {
    var nx = nextStep();
    if (!nx) { toast('三条路线都勾完了，去课程页看看系统课'); return; }
    var target = document.querySelector('#lpPaths [data-step="' + nx.step.id + '"]');
    if (!target) return;
    var li = target.closest('.lp-step');
    if (li) {
      li.classList.add('lp-focus');
      setTimeout(function () { li.classList.remove('lp-focus'); }, 2400);
    }
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (li) li.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    try { target.focus({ preventScroll: true }); } catch (e) {}
  });

  function renderProgress() {
    var total = totalSteps(), n = 0;
    PATHS.forEach(function (p) { p.steps.forEach(function (s) { if (done[s.id]) n++; }); });
    var d = document.getElementById('lpDone');
    var t = document.getElementById('lpTotal');
    var bar = document.getElementById('lpBar');
    var msg = document.getElementById('lpMsg');
    if (d) d.textContent = String(n);
    if (t) t.textContent = String(total);
    if (bar) { var p = total ? Math.round(n / total * 100) : 0; bar.style.width = p + '%'; if (bar.parentNode) bar.parentNode.setAttribute('aria-valuenow', String(p)); }
    if (msg) {
      if (n === 0) msg.textContent = '点每一步左边的圆圈标记完成，进度只保存在这台设备的浏览器里。';
      else if (n >= total) msg.textContent = '全部 ' + total + ' 步都勾完了。接下来去课程页看系统课，或到资源中心把软件装上练。';
      else msg.textContent = '已勾选 ' + n + ' / ' + total + ' 步，照着顺序往下走就行。';
    }
    var pathLeft = document.getElementById('lpPathCount');
    if (pathLeft) {
      var full = 0;
      PATHS.forEach(function (p) {
        var all = true;
        p.steps.forEach(function (s) { if (!done[s.id]) all = false; });
        if (all) full++;
      });
      pathLeft.textContent = full ? '已走完 ' + full + ' / ' + PATHS.length + ' 条路线' : '三条路线 · 每条 5 步';
    }
    syncContinue();
  }

  function renderPaths() {
    var host = document.getElementById('lpPaths');
    if (!host) return;
    host.innerHTML = PATHS.map(function (path) {
      var count = 0;
      path.steps.forEach(function (s) { if (done[s.id]) count++; });
      var allDone = count === path.steps.length;
      var stepsHTML = path.steps.map(function (step, i) {
        var isDone = !!done[step.id];
        var vids = picked[step.id] || [];
        var vidsHTML = vids.length
          ? '<div class="lp-videos">' + vids.map(videoHTML).join('') + '</div>'
          : '<p class="lp-empty">这一步的视频还在整理，可以先到 <a href="resources.html">资源中心</a> 找对应软件练手。</p>';
        var toolsHTML = (step.tools && step.tools.length)
          ? '<div class="lp-tools">' + step.tools.map(function (t) { return '<a class="lp-tool" href="' + esc(t.href) + '">' + esc(t.label) + ' →</a>'; }).join('') + '</div>'
          : '';
        var goalHTML = step.goal ? '<p class="lp-goal"><b>学习目标</b>' + esc(step.goal) + '</p>' : '';
        var pointsHTML = (step.points && step.points.length)
          ? '<div class="lp-points"><b>知识点</b><ul>' + step.points.map(function (pt) { return '<li>' + esc(pt) + '</li>'; }).join('') + '</ul></div>'
          : '';
        var practiceHTML = step.practice ? '<p class="lp-practice"><b>实操任务</b>' + esc(step.practice) + '</p>' : '';
        var quizHTML = (step.quiz && step.quiz.length)
          ? '<details class="lp-quiz"><summary>阶段自测 · ' + step.quiz.length + ' 题（先自己答，再看答案）</summary><ol>' +
            step.quiz.map(function (qq, qi) {
              return '<li><p class="lp-q">' + esc(qq.q) + '</p><details class="lp-ans"><summary>查看参考答案</summary><p>' + esc(qq.a) + '</p></details></li>';
            }).join('') + '</ol></details>'
          : '';
        return '<li class="lp-step' + (isDone ? ' is-done' : '') + '">' +
          '<button class="lp-check" type="button" role="checkbox" aria-checked="' + (isDone ? 'true' : 'false') + '" data-step="' + step.id + '" aria-label="' + (isDone ? '取消完成：' : '标记完成：') + esc(step.title) + '" title="' + (isDone ? '点一下取消完成' : '点一下标记完成') + '">' + (isDone ? '✓' : String(i + 1)) + '</button>' +
          '<div class="lp-step-main">' +
            '<div class="lp-step-title">' + esc(step.title) + '<small>STEP ' + (i + 1) + ' · ' + vids.length + ' 条视频</small></div>' +
            '<p class="lp-step-desc">' + esc(step.desc) + '</p>' +
            goalHTML + pointsHTML + practiceHTML + quizHTML + vidsHTML + toolsHTML +
          '</div>' +
        '</li>';
      }).join('');
      var moreHTML = (path.more && path.more.length)
        ? '<div class="lp-path-more">' + path.more.map(function (t) { return '<a class="lp-tool" href="' + esc(t.href) + '">' + esc(t.label) + ' →</a>'; }).join('') + '</div>'
        : '';
      var nextHTML = path.next
        ? '<div class="lp-path-next"><a class="btn primary sm" href="' + esc(path.next.href) + '">' + esc(path.next.label) + ' →</a></div>'
        : '';
      return '<article class="lp-path" id="path-' + path.id + '">' +
        '<div class="lp-path-head">' +
          '<div><span class="lp-path-no">' + path.no + '</span><h3>' + esc(path.name) + ' <em>' + esc(path.sub) + '</em></h3>' +
          '<p class="lp-path-desc">' + esc(path.desc) + '</p></div>' +
          '<span class="lp-path-state' + (allDone ? ' done' : '') + '">' + (allDone ? '已走完 ' : '') + count + ' / ' + path.steps.length + ' 步</span>' +
        '</div>' +
        '<ol class="lp-steps">' + stepsHTML + '</ol>' +
        moreHTML + nextHTML +
      '</article>';
    }).join('');
  }

  var host = document.getElementById('lpPaths');
  if (host) host.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-step]') : null;
    if (!btn) return;
    var id = btn.getAttribute('data-step');
    if (done[id]) delete done[id]; else done[id] = 1;
    saveDone();
    renderPaths();
    renderProgress();
    var again = host.querySelector('[data-step="' + id + '"]');
    if (again) again.focus();
    var all = true;
    PATHS.forEach(function (p) { p.steps.forEach(function (s) { if (!done[s.id]) all = false; }); });
    if (all) toast('三条路线的 ' + totalSteps() + ' 步全部走完了，去课程页看看系统课');
  });

  var reset = document.getElementById('lpReset');
  if (reset) reset.addEventListener('click', function () {
    if (!Object.keys(done).length) { toast('还没有勾选任何步骤'); return; }
    done = {};
    saveDone();
    renderPaths();
    renderProgress();
    toast('已清空学习进度');
  });

  renderPaths();
  renderProgress();
})();
