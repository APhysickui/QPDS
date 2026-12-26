# QPDS 快速启动

[在线试用](https://aphysickui.github.io/QPDS/) · [中文说明](README.zh-CN.md) · [English](README.md)

## 本地运行

建议使用 Python 3.12 或 3.14。日常使用无需安装 Node.js、NumPy 或 Docker。

```bash
git clone https://github.com/APhysickui/QPDS.git
cd QPDS
python3 run.py
```

打开 [本地工作室](http://localhost:8080/)。Windows 可用 `py run.py`。启动脚本优先复用可用的 `.venv`，否则管理 `venv`，发现失效的 `venv` 时先备份。缺少运行依赖时会安装 `requirements-minimal.txt`。按 Ctrl+C 停止服务。

端口被占用时可在 macOS 或 Linux 上运行 `PORT=8090 python3 run.py`，然后访问 `http://localhost:8090/`。Flask 默认仅监听本机。已保存自定义服务地址时，打开右上角「设置」，点「使用默认地址」再点「完成」。

## 第一次选牌

1. 直接点 A♠ 和 K♠，再点「分析手牌」，默认计算对一位随机对手的翻前权益。下方四个花色符号可以换花色。
2. 点「添加公共牌」选三张翻牌，或在选好底牌后直接接着选。继续选一张是转牌，再选一张是河牌。
3. 点桌上的牌可换牌，点退格图标可撤销。查看结果时点「修改牌面」，未改动前可以「取消修改」回到原结果。
4. 想比较下注行动，点「查看行动建议」，填写包含面前下注的底池总额和需要跟注的金额，点「分析行动」。

## 看一手完整示例

1. 在空桌点「看一手示例」。系统载入 A♠ K♠、翻牌 Q♠ J♠ 2♥ 和对手范围 `QQ,JJ,AQ,KQ`。
2. 24 个合法组合共对应 23,760 种摊牌，计入平分后的底池权益是 49.27%。
3. 展开「动作比较与下一张牌」，点「转牌权益图」，选 10♠，再选 10♥。比较出现概率和发出这张牌后的权益。
4. 回到「动作比较」，打开「如果对手更常跟注？」，调整滑块。试算只影响该档金额的 EV。
5. 点对手人数，展开「对手画像与跟注范围」，输入 `QQ,JJ`，点「完成」再分析。只有 6 组继续，原始范围仍用于过牌或跟注。

在「手牌库」导入已结束的 DPoker v1 手牌，浏览器只保留本人的决策快照。点击分析时，所选局面的必要参数会发往「设置」指定的 API。原文件与备注保留在本机。边池局面只支持摊牌权益。共享设备上请及时删除保存的局面。

## 调用接口

```bash
curl -fsS http://127.0.0.1:8080/api/get_recommendation \
  -H 'Content-Type: application/json' \
  -d '{"hero_cards":["As","Ks"],"board":["Qs","Js","2h"],"street":"FLOP","pot_size":100,"to_call":20,"hero_stack":500,"villain_stack":500,"villain_range":"QQ,JJ,AQ,KQ","continuing_range":"QQ,JJ","method":"auto"}'
```

`equity_stats` 对应完整范围，`continuing_stats` 对应加注后的跟注范围。`amount` 表示本次新增筹码，`raise_to` 包含本街已投入的金额。建议稳定性与模拟区间含义不同。详见[模型与 API](docs/review-and-replay.md)。

## 手动安装与开发

```bash
python3 -m venv .venv
source .venv/bin/activate           # Windows PowerShell 用 .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pytest tests -q
python -m backend.api
```

前端开发使用 Node.js 24。另开终端，在仓库根目录运行以下命令。Vite 将 `/api` 和 `/health` 转发到本机端口 8080。可用 `QPDS_PROXY_TARGET` 指定其他后端。

```bash
npm --prefix frontend ci --ignore-scripts
npm --prefix frontend run lint
npm --prefix frontend test -- --run
npm --prefix frontend run build
npm --prefix frontend run dev
```

在已激活的 Python 环境下，浏览器验收会自行启动临时服务。`--built` 使用构建后的 `frontend/dist` 和与 Pages 一致的 `/QPDS/` 路径。

```bash
python -m pip install playwright
python -m playwright install chromium
python -m scripts.browser_analysis_test --built
```

也可用 `docker compose up --build`，访问 `http://localhost:3000/` 或 `http://localhost:8080/`。结束后运行 `docker compose down`。完整检查与实测数据见[工程审阅](docs/engineering-review.md)。
