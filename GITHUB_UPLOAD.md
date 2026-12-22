# 提交与发布 QPDS

仓库已经配置 GitHub Actions。推送到 `main` 会触发线上更新。先在工作分支验证修改，并检查 `origin` 是否对应你有写权限的仓库。仅需试用时可直接打开 [QPDS](https://aphysickui.github.io/QPDS/)。

## 工作分支

```bash
git status --short --branch
git remote -v
git fetch origin main
git switch -c codex/your-change origin/main
```

按[快速启动](QUICKSTART.md)安装开发环境后，运行以下检查。

```bash
python -m pytest tests -q
npm --prefix frontend run lint
npm --prefix frontend test -- --run
npm --prefix frontend run build
python -m scripts.browser_analysis_test --built
git diff --check
```

检查要提交的文件。避免添加私人牌谱、本地笔记、虚拟环境、凭据或构建目录。使用 Git 凭据管理器或已登录的 GitHub CLI 认证。

```bash
git add -p
git diff --cached
git commit -m "Describe the verified change"
git push -u origin HEAD
```

`git add -p` 不会自动选择新文件。需要提交的新文件请逐个用 `git add -- 文件路径` 添加。`codex/**` 分支和指向 `main` 的拉取请求都会触发 CI。

## 发布后核验

完成分支测试并合入 `main` 后，确认 [GitHub Actions](https://github.com/APhysickui/QPDS/actions) 中同一提交的 CI 和 Pages 工作流均成功。Pages 在发布前会核实 Render 已运行相同提交，并用合成牌例检查关键接口。

```bash
git fetch origin main
python3 scripts/check_api.py https://qpds-backend.onrender.com --revision "$(git rev-parse origin/main)"
python -m scripts.browser_analysis_test --url https://aphysickui.github.io/QPDS/
```

部署到自己的仓库和 Render 服务时，请按[部署说明](docs/deployment/github-pages-render.md)调整地址。
