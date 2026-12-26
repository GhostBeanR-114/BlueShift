# 《蓝移》BLUESHIFT · GitHub 连载阅读空间（V2 · 收录第 1–4 章）

作者：**Ghost Bean**  
主题：**在全宇宙的红移中，向你蓝移。**

## 目录结构

```text
blueshift-site/
├── index.html          # 主入口（封面着陆页 + 沉浸阅读器 + 世界观档案 + 金句海报生成器）
├── style.css           # 深空紫夜 / 柔和纸白双主题与手机端护眼排版
├── app.js              # Markdown 渲染、蓝移进度条、可交互加密档案卡、耳机紫雨白噪音
├── catalog.json        # 书目信息、章节目录与世界观词条（更新章节只需改这里）
├── fallback-data.js    # 本地双击 index.html 时的离线兜底数据（部署后优先读取实时文件）
├── assets/
│   └── cover.jpg       # 《蓝移》正式极简封面图
└── chapters/
    ├── 01.md           # 第一章 · 救世主的葬礼
    ├── 02.md           # 第二章 · 七十二（含清理局加密截获日志）
    ├── 03.md           # 第三章 · 玻璃温室
    └── 04.md           # 第四章 · 死神侧脸（含天穹财团绝密备忘录）
```

## 更新仓库或首次部署到 GitHub Pages

1. 若首次部署：新建公开仓库（例如 `blueshift`），把本文件夹内所有文件上传至根目录；打开 **Settings → Pages → Build and deployment**，选择 `main` 与 `/ (root)` 点击 **Save**。
2. 若更新旧版仓库：用本压缩包全部文件覆盖上传，顺手删掉旧的 `chapters/00-prologue.md` 即可。

## 以后如何追加第五章（30 秒搞定）

1. 在 `chapters/` 里新建 `05.md` 粘贴正文（场景分割线单独一行写 `---`；章末加密档案框用 `:::terminal 标题` 与 `:::` 包裹）。
2. 在 `catalog.json` 的 `"chapters"` 列表末尾照抄添加一项指向 `chapters/05.md` 的记录，提交 Commit 即刻上线。
