# QPDS 快速启动指南

## 🚀 快速开始

### 前提条件
- Python 3.8+
- Git

---

## 方法一：一键启动（推荐）

```bash
# 1. 克隆项目
git clone https://github.com/yourusername/QPDS.git
cd QPDS

# 2. 一键启动
python3 run.py
```

脚本会自动完成：
- 创建虚拟环境 `venv/`
- 安装所有依赖
- 启动后端 API（http://localhost:8080）

**启动成功后**：用浏览器访问 `http://localhost:8080` 即可使用。

> 按 `Ctrl+C` 停止服务

---

## 方法二：手动启动

```bash
# 1. 克隆项目
git clone https://github.com/yourusername/QPDS.git
cd QPDS

# 2. 创建并激活虚拟环境
python3 -m venv venv
source venv/bin/activate          # Mac/Linux
# venv\Scripts\activate           # Windows

# 3. 安装依赖
pip install -r requirements.txt

# 4. 启动后端
python -m backend.api.app
```

API 将在 http://localhost:8080 启动

**打开前端**：在浏览器中访问 `http://localhost:8080`

---

## ⚠️ 常见错误

**错误：`ModuleNotFoundError: No module named 'flask'`**

原因：没有激活虚拟环境就直接运行了 `python backend/api/app.py`

解决方案（三选一）：
```bash
# 方案1：使用一键启动脚本（推荐）
python3 run.py

# 方案2：激活虚拟环境后运行
source venv/bin/activate && python -m backend.api.app

# 方案3：直接用 venv 的 Python
./venv/bin/python -m backend.api.app
```

---

## 方法三：开发模式

```bash
# 激活虚拟环境
source venv/bin/activate

# 运行测试
pytest tests/

# 代码格式化
black backend/

# 代码检查
flake8 backend/
```

---

## 🎮 API 使用示例

### 1. 计算手牌胜率

```python
import requests

response = requests.post('http://localhost:8080/api/get_equity', json={
    'hero_cards': ['As', 'Kh'],
    'board': ['Qd', 'Jc', 'Ts'],
    'villain_range': 'AA,KK,QQ,AKs',
    'iterations': 10000
})

print(f"胜率: {response.json()['win_percentage']:.1f}%")
```

### 2. 获取决策建议

```python
response = requests.post('http://localhost:8080/api/get_recommendation', json={
    'hero_cards': ['As', 'Kh'],
    'board': ['Qd', 'Jc', 'Ts'],
    'pot_size': 100,
    'to_call': 20,
    'hero_stack': 500,
    'villain_stack': 450,
    'position': 'BTN',
    'street': 'FLOP',
    'risk_preference': 5
})

data = response.json()
print(f"建议动作: {data['action']}")
print(f"解释: {data['explanation']}")
```

---

## 🔧 配置说明

### 环境变量（可选）
```bash
export PORT=8080        # 默认端口
export DEBUG=false      # 调试模式
```

### 风险偏好设置
| 值 | 风格 | 说明 |
|----|------|------|
| 0 | 极度保守 | 只在极高胜率时行动 |
| 5 | 中性 | 不额外偏向保守或激进；仍是启发式策略近似 |
| 10 | 极度激进 | 频繁诈唬和激进打法 |

---

## 🐛 常见问题

### Q: 后端无法启动 / ModuleNotFoundError
**A**: 使用一键启动脚本，它会自动处理环境：
```bash
python3 run.py
```

### Q: 前端无法连接后端
**A**: 检查以下几点：
1. 后端是否在运行：访问 http://localhost:8080/health
2. 点击前端右上角 `⚙️ API配置`，确认地址为 `http://localhost:8080`
3. 浏览器控制台是否有 CORS 错误

---

## 🤝 获取帮助

- 📖 [完整文档](./docs/)
- 🐛 [报告问题](https://github.com/yourusername/QPDS/issues)
- 📧 联系作者：[https://akuiro24.xyz/](https://akuiro24.xyz/)

---

**祝你在牌桌上好运！**

*记住：QPDS 是教育工具，使用前请查看平台政策。*
