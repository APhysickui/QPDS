# QPDS - Quantitative Poker Decision System

[English](README.md) · [简体中文](README.zh-CN.md)
## 量化扑克决策系统

[![Python 3.8+](https://img.shields.io/badge/python-3.8+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f.svg)](https://aphysickui.github.io/QPDS/)

QPDS 是一款中英文德州扑克复盘工具。还原牌局，设定对手可能持有的牌，比较每个动作的估算收益，再看不同转牌或河牌如何改变你的权益。

[在线试用](https://aphysickui.github.io/QPDS/) · [快速启动](QUICKSTART.md) · [工程审阅与性能数据](docs/engineering-review.md) · [模型与 API](docs/review-and-replay.md)

**试算一手牌。** 点击首页的 A♠ K♠，翻牌为 Q♠ J♠ 2♥，对手范围为 `QQ,JJ,AQ,KQ`。系统枚举 23,760 种摊牌，计入平分后权益为 **49.27%**。切到「转牌权益图」，对比 T♠ 和另一张 T 的出现概率，以及发出这张牌后你能分到多少底池。

![QPDS 显示精确权益、转牌权益图与选中的黑桃十](docs/images/equity-zh.webp)

## 🎯 项目亮点
- **权益分析**分别统计独赢、平分、落败和期望底池份额。自动模式优先枚举规模可控的单挑局面，其他情况使用可复现的蒙特卡罗模拟。
- **范围对比**实时计算可用组合。单挑时可单独填写加注后的跟注范围，调整弃牌率和被跟注时的权益，原始建议保留供对照。
- **本地复盘**在浏览器读取 DPoker v1 手牌文件，只在点击分析时发送选中的局面。原文件和私人备注保留在本机。
- **直观交互界面**：浏览器内直接操作，选择牌面、调整底池筹码与风险偏好，实时查看输入摘要
- **策略近似引擎**：整合权益、底池赔率、SPR、听牌概率与位置等指标，输出动作权重、盈亏平衡权益和建议稳定性
- **完整双语支持**：界面、提示与错误信息支持中英文无缝切换
- **模块化架构**：`backend/core` 分离评估器、因子计算、决策引擎等组件，支持独立调用和测试
- **对手建模面板**：滑块与输入快速刻画对手激进度、诈唬率、下注尺度，结果面板实时呈现画像与建议
- **牌桌终端 UI**：石墨、绿色与红色区分状态和行动，支持桌面与移动端响应式操作
- **一键启动脚本**：`run.py` 自动管理虚拟环境、依赖安装和服务启动，开箱即用

## 🏗️ 系统结构
```text
QPDS/
├── backend/
│   ├── api/                 # Flask 入口与路由
│   └── core/                # 牌力评估、权益计算、因子/决策引擎
├── frontend/
│   ├── index.html           # 前端页面结构
│   ├── app.js / workbench.js # 牌局交互、复盘与练习
│   ├── translations.js      # 双语词条
│   ├── package.json         # Vite 构建与测试配置
│   └── tests/               # 范围、复盘、EV 与界面测试
├── docs/                    # 需求、设计与笔记
├── tests/                   # pytest 单元测试
├── run.py                   # 快速启动脚本
└── requirements.txt         # Python 依赖
```

## ⚙️ 快速开始

### 获取代码

**选项1：Fork 项目（推荐用于开发）**
1. 点击页面右上角的 ⭐ **Star** 按钮收藏项目
2. 点击 🍴 **Fork** 按钮将项目 fork 到你的 GitHub 账户
3. 克隆你的 fork 到本地：
```bash
git clone https://github.com/你的用户名/QPDS.git
cd QPDS
```

**选项2：直接下载**
```bash
git clone https://github.com/APhysickui/QPDS.git
cd QPDS
```

### 启动服务

### 方式一：一键启动（推荐）
```bash
python3 run.py
```

脚本将自动完成：
1. 优先复用可用的 `.venv/`，否则管理 `venv/`，失效的 `venv/` 会先备份
2. 仅在运行依赖缺失时安装 `requirements-minimal.txt`
3. 启动后端 API 服务（默认监听 http://localhost:8080）

启动完成后，用浏览器访问 `http://localhost:8080` 即可开始使用。保持脚本运行窗口打开，按 `Ctrl+C` 可随时停止服务。若页面提示「无法连接后端服务」，点击右上角 `连接设置` 并填写 `http://localhost:8080` 即可恢复。

### 方式二：手动操作
```bash
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
python -m pip install -r requirements.txt
python -m backend.api         # 启动后端（默认端口 8080）
```
前端同样通过访问 `http://localhost:8080` 访问，如遇连接提示可通过 `连接设置` 指向 `http://localhost:8080`。

> 新环境建议使用 Python 3.12 或 3.14。网页运行依赖 Flask 和 Flask-CORS。`requirements.txt` 另含开发工具和导出因子向量需要的 NumPy。也可以执行 `python -m pip install .`，然后用 `qpds` 命令启动。

## ☁️ 部署上线
- 可以线上尝试下这个系统：https://aphysickui.github.io/QPDS/
- 推荐使用 GitHub Pages + Render 组合：前端静态文件部署到 GitHub Pages，后端 Flask API 托管在 Render。
- 页面右上角新增 `连接设置` 按钮，可在浏览器内填写 Render 提供的 HTTPS 地址，并保存在本地浏览器。
- 完整上线步骤与注意事项见 `docs/deployment/github-pages-render.md`。

## 🚀 新手快速入门

### 第一次使用？从这里开始！

1. **启动系统**：运行 `python3 run.py`，在浏览器访问 `http://localhost:8080`
2. **选择底牌**：点击界面左上角的两个空槽，然后从牌堆中选择你的两张底牌
3. **设置参数**：
   - 选择当前阶段（翻前/翻牌/转牌/河牌）
   - 如果不是翻前，点击公共牌区域选择相应数量的公共牌
   - 输入底池大小、需要跟注金额、你和对手的筹码量
   - 选择你的位置（如果不确定，先选择按钮位BTN）
4. **对手画像**：在“对手建模”面板调整激进度、紧凶度、最近下注比例，并可记录最新动作/备注
5. **获取建议**：点击“获取决策建议”按钮，系统会给出推荐行动与对手画像说明
6. **查看手册**：点击右上角“游戏手册”了解详细规则和策略

### 新手建议的第一次设置
- **底牌**：选择一对A（AA）或A-K等强牌
- **阶段**：从翻前开始练习
- **位置**：选择按钮位（BTN），这是最有利的位置
- **底池**：设置为100，跟注为20（简单的比例）
- **筹码**：双方各500（常见的100大盲深度）

### 理解系统输出
系统会告诉你：
- **推荐行动**：加注/跟注/弃牌等
- **动作权重**：在当前近似模型下各动作的相对权重
- **建议稳定性**：因素轻微变化时主建议保持不变的启发式评分，不是统计置信度
- **估算 EV**：基于当前范围、弃牌率和下注尺度假设的估算值
- **盈亏平衡权益**：忽略抽水与后续下注时，跟注额除以跟注后的总底池
- **关键因子**：影响决策的重要数据（权益、底池赔率等）
- **对手画像**：激进度、下注压力、心理压强等指标及操作建议，帮助理解对手策略

## 🃏 德州扑克游戏规则

### 基本规则
德州扑克（Texas Hold'em）是一种流行的扑克变体，每位玩家发2张底牌，通过与5张公共牌结合组成最佳的5张牌型。

### 游戏流程
1. **翻前（Pre-flop）**：每位玩家获得2张底牌，根据牌力决定跟注、加注或弃牌
2. **翻牌（Flop）**：发出前3张公共牌，进行新一轮下注
3. **转牌（Turn）**：发出第4张公共牌，继续下注
4. **河牌（River）**：发出第5张公共牌，最后一轮下注
5. **摊牌（Showdown）**：比较牌型大小，最大牌型获胜

### 牌型排名（从大到小）
| 牌型 | 说明 | 示例 |
|------|------|------|
| 皇家同花顺 | A-K-Q-J-10同花色 | A♠ K♠ Q♠ J♠ 10♠ |
| 同花顺 | 连续5张同花色牌 | 9♥ 8♥ 7♥ 6♥ 5♥ |
| 四条 | 4张相同点数 | K♣ K♦ K♥ K♠ 3♦ |
| 葫芦 | 三条+对子 | Q♠ Q♥ Q♦ 7♣ 7♠ |
| 同花 | 5张同花色牌 | A♦ J♦ 9♦ 6♦ 2♦ |
| 顺子 | 连续5张牌 | 10♠ 9♥ 8♦ 7♣ 6♠ |
| 三条 | 3张相同点数 | 8♣ 8♦ 8♥ K♠ 4♦ |
| 两对 | 两个对子 | A♠ A♥ 5♣ 5♦ 9♠ |
| 一对 | 一个对子 | J♦ J♠ 10♥ 8♣ 3♦ |
| 高牌 | 无以上牌型 | A♠ K♦ Q♥ 8♣ 5♠ |

### 关键概念
- **底池赔率（Pot Odds）**：计算跟注门槛时，分母是包含当前下注和本次跟注的总底池
- **隐含赔率（Implied Odds）**：考虑后续可能赢得筹码的赔率
- **位置（Position）**：相对于庄家位置，后位置有信息优势
- **筹码-底池比（SPR）**：有效筹码除以底池大小
- **听牌（Draw）**：需要特定牌才能成牌的牌型（如同花听牌、顺子听牌）

### 位置系统详解
德州扑克中位置极其重要，决定了你的行动顺序和信息优势：

#### 前位（Early Position）- 最先行动，需要强牌
- **UTG（枪口位）**：翻前第一个行动，信息最少，需要最强的起手牌
- **UTG+1, UTG+2**：紧随其后的位置，仍需要较强手牌

#### 中位（Middle Position）- 平衡位置
- **MP1, MP2, MP3**：可以适当放宽手牌要求，观察前位行动

#### 后位（Late Position）- 信息优势明显
- **LJ（劫匪位）, HJ（劫持位）**：可以观察多数玩家行动后决策
- **CO（截断位）**：仅次于按钮位的优势位置
- **BTN（按钮位）**：翻后永远最后行动，最有利位置

#### 盲注位（Blind Positions）- 特殊位置
- **SB（小盲位）**：翻后第一个行动，位置最差但已有投入
- **BB（大盲位）**：翻前最后行动权，需考虑底池赔率

> **新手提示**：前位要紧，后位要松。按钮位可以用更宽的范围加注和偷盲，而UTG位置需要非常谨慎的手牌选择。

### 常用策略概念
- **紧凶（TAG）**：只玩强牌但玩得激进
- **松凶（LAG）**：玩较多牌型且激进下注
- **价值下注**：有强牌时下注获取价值
- **诈唬（Bluff）**：用弱牌下注迫使对手弃牌
- **半诈唬**：用听牌下注，既可能成牌也可能让对手弃牌

## ♟️ GTO、已求解范围与本项目边界

德州扑克没有一个可以直接套用到所有牌桌的完整“最优策略表”。目前研究结论需要按游戏类型区分：

- **单挑限注德州扑克（HULHE）**：Cepheus 在 2015 年将其“基本弱解”；这意味着其策略在终身尺度上无法被人类显著击败，并不等于枚举了每个状态的唯一动作。
- **单挑无限注德州扑克（HUNL）**：DeepStack 与 Libratus 达到超人水平，使用持续重求解、抽象和子博弈求解等方法；它们是强大的近似策略，不是完整博弈树的精确 Nash 解。
- **六人无限注德州扑克**：Pluribus 达到超人水平，但多人非零和博弈更难定义和计算可利用度，也没有被完整求解。

QPDS 当前返回的 `strategy_mode` 是 `heuristic_equilibrium_approximation`。系统按每种动作的最佳风险调整 EV 计算相对权重。即使摊牌权益通过穷举得到，动作建议仍是近似值。系统**不运行 CFR/子博弈求解器，也不能声称输出 GTO**。`confidence_kind=heuristic_stability` 只描述建议稳定性。权益接口另行返回蒙特卡罗标准误与近似 95% 区间。

主要研究资料：

- Bowling et al., [Heads-up limit hold'em poker is solved](https://doi.org/10.1126/science.1259433), *Science*, 2015.
- Moravcik et al., [DeepStack: Expert-level artificial intelligence in heads-up no-limit poker](https://doi.org/10.1126/science.aam6960), *Science*, 2017.
- Brown & Sandholm, [Superhuman AI for heads-up no-limit poker: Libratus beats top professionals](https://doi.org/10.1126/science.aao1733), *Science*, 2018.
- Brown & Sandholm, [Superhuman AI for multiplayer poker](https://doi.org/10.1126/science.aay2400), *Science*, 2019.
- Zinkevich et al., [Regret Minimization in Games with Incomplete Information](https://proceedings.neurips.cc/paper/2007/hash/08d98638c6fcd194a4b1e6992063e944-Abstract.html), NeurIPS 2007.

## 💡 核心功能

### 前端交互
- **智能牌面选择器**：支持自动灰化已选卡牌、点击移除等直观操作
- **阶段智能切换**：翻前/翻牌/转牌/河牌切换时自动限制公共牌数量
- **实时参数汇总**：底池、跟注金额、双方筹码、风险偏好等输入即时展示
- **本地化错误提示**：指导用户补全必需信息，支持中英文
- **对手建模面板**：滑块控制激进度、紧凶度与情绪，配合最近下注记录生成画像

### 后端服务
- `POST /api/get_recommendation`：基于当前局面分析，返回推荐行动、金额、期望值与详细解释
- `POST /api/get_equity`：返回摊牌胜平负、底池权益、计算方式、样本量及下一张牌的条件权益。模拟结果另含标准误与近似 95% 区间
- `GET /health`：服务健康状态检查
- **完整因子详情**：响应包含所有关键因子明细与对手画像，便于前端展示或第三方系统集成
- **策略透明字段**：建议响应包含 `action_distribution`、`break_even_equity`、`strategy_mode`、`confidence_kind` 与 `assumptions`

### 核心因子体系
| 因子名称 | 含义说明 | 取值范围 | 用途 |
| ---- | ---- | -------- | ---- |
| `equity` | 对手范围下的预期底池份额 | 0 ~ 1 | 基础牌力评估 |
| `pot_odds` | 跟注所需最低权益 | 0 ~ 1 | 数学期望计算 |
| `hand_strength` | 当前牌力强度评分 | 0 ~ 1 | 摊牌价值判断 |
| `stack_to_pot_ratio` | 有效筹码与底池比例 | 0 ~ ∞ | 资金管理指导 |
| `fold_equity` | 估计全部对手弃牌的概率 | 0 ~ 1 | 诈唬决策依据 |
| `pot_commitment` | 底池投入承诺度 | 0 ~ 1 | 风险控制评估 |
| `position_factor` | 位置优势系数 | 0 ~ 1 | 策略调整参考 |
| `opponent_aggression` | 对手激进指数 | 0 ~ 1 | 判断对手进攻倾向与持续下注频率 |
| `opponent_tightness` | 对手紧凶度 | 0 ~ 1 | 估计对手可持续的起手范围宽度 |
| `betting_pressure` | 下注压力 | 0 ~ 1 | 评估对手当前街施压强度，指导反击/弃牌 |
| `board_pressure` | 牌面压力 | 0 ~ 1 | 公共牌对对手范围的帮助程度 |
| `range_advantage` | 范围优势 | 0 ~ 1 | 对比双方组合覆盖度，判断谁在牌面上受益 |
| `psychological_pressure` | 心理压强 | 0 ~ 1 | 综合筹码差、下注节奏与气势，衡量心理博弈 |
| `bluff_tendency` | 诈唬倾向 | 0 ~ 1 | 判断对手诈唬频率，辅助跟注/弃牌决策 |

## 🧪 测试

在已激活的 Python 环境下运行。前端开发建议使用 Node.js 24。

```bash
python -m pip install -r requirements.txt playwright
python -m pytest tests -q
npm --prefix frontend ci --ignore-scripts
npm --prefix frontend run lint
npm --prefix frontend test -- --run
npm --prefix frontend run build
python -m playwright install chromium
python -m scripts.browser_analysis_test --built
```

浏览器测试会启动临时本地服务，验证 Pages 子目录、复盘隐私、权益、EV、键盘和五种屏幕宽度。完整牌型核对可用 `python -m scripts.verify_ranking --exhaustive --samples 125000`。详见[工程审阅](docs/engineering-review.md)。

## 🛠️ 常见问题

**Q: 依赖安装失败或旧虚拟环境无法运行**
A: 再次运行启动脚本，它会将失效环境备份后重建。也可以手动创建新环境：
```bash
python3 -m venv venv-new
venv-new/bin/python -m pip install -r requirements.txt
```

**Q: 前端无法获取推荐结果**
A: 请检查：
- 后端服务是否正常启动（访问 http://localhost:8080/health 应返回 `status: healthy` 和当前 `revision`）
- 浏览器控制台是否有跨域或网络错误
- 页面右上角的 `连接设置` 配置是否指向正在运行的后端（本地为 `http://localhost:8080`，线上请填写 Render 的 HTTPS 地址）

**Q: 界面显示异常或翻译缺失**
A: 刷新页面或清除浏览器缓存，确保 JavaScript 正常加载。

**Q: 对手建模面板应该如何填写？**
A: 可以先根据直觉拖动滑块，例如激进度 0 表示极度被动，10 表示疯狂进攻。若掌握最近一手牌的下注金额，可在“最近动作”处注明金额与行动前底池；否则留空也会根据滑块生成画像。填写备注有助于未来牌局快速回忆对手习惯。

## 🗺️ 发展路线图

### 已完成功能 ✅
- [x] 双语交互前端界面与牌局输入系统
- [x] 多因子计算引擎与决策 REST API
- [x] 德州扑克游戏规则集成与手册功能
- [x] 对手建模（滑块调节 + 行为画像 + 心理因子）
- [x] 移动端响应式输入、多人权益估算与策略近似透明字段

- [x] DPoker v1 本地复盘、20 个本地局面和五个练习案例
- [x] 单挑精确枚举、下一张牌权益图、跟注范围分析与 EV 试算

### 规划中功能 🚧
- [ ] **对手建模进阶版**：叠加多手牌历史、自动范围拟合
- [ ] **数据持久化**：手牌记录存储与统计分析
- [ ] **回测系统**：策略效果验证与优化建议
- [ ] **前端现代化**：迁移至 Vue/React + TypeScript 架构

### 长期愿景 🎯
- [ ] **机器学习增强**：基于大量手牌数据的策略优化
- [ ] **求解器基准**：建立小型抽象子博弈，用 CFR/CFR+ 计算可利用度并校准启发式策略
- [ ] **多人策略模型**：从多人权益估算扩展至位置、行动顺序与独立对手范围建模

## 📄 许可证
本项目基于 MIT 协议开源，详情参见 [LICENSE](LICENSE)。

## 🙏 致谢
- 牌力评估采用花色位掩码和点数查找表，详见[设计依据](docs/engineering-review.md)。
- 蒙特卡罗模拟方法借鉴 PokerStove 设计思路
- 量化分析框架参考现代投资组合理论

## 📧 联系方式

如有问题或建议，欢迎在 GitHub 上提交 Issue。

也可以通过我的个人博客联系：https://akuiro24.xyz/

---

**免责声明**：本工具仅供教育学习使用。在使用扑克辅助工具前，请务必确认平台政策合规性。

## 复盘与练习

在「复盘与练习」中导入 DPoker 导出的手牌 JSON，选择自己的决策点，查看当时底牌、公共牌、底池和合法下注限制。对手未公开底牌及后续公共牌不会进入该决策的计算。涉及边池时暂只提供权益分析。

13×13 范围编辑器支持 `TT+,ATs+,A2s-A5s,AdKh` 等写法。浏览器最多保存 20 个局面。五个练习案例覆盖翻前对子、组合听牌、公共牌四条、跟注范围和多人平分。推荐动作、权重与金额使用同一组候选结果。

前端现在拆分为 JS/CSS 模块，请通过 `http://localhost:8080` 或 Vite 访问，不再直接以 `file://` 打开 HTML。详细输入定义、模型边界和记录格式见 [复盘说明](docs/review-and-replay.md)。
