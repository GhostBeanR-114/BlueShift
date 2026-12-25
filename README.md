# 《蓝移》BLUESHIFT · GitHub 连载阅读空间

作者：**Ghost Bean**  
主题：**在全宇宙的红移中，向你蓝移。**

## 目录结构

```text
blueshift-site/
├── index.html          # 主入口（封面着陆页 + 沉浸阅读器 + 世界观档案 + 金句海报生成器）
├── style.css           # 深空紫夜 / 柔和纸白双主题与手机端护眼排版
├── app.js              # Markdown 渲染、蓝移进度条、可交互加密终端卡、耳机雨声白噪音
├── catalog.json        # 书目信息、章节目录与世界观词条（更新章节只需改这里）
├── fallback-data.js    # 本地双击 index.html 时的离线兜底数据（部署到 GitHub 后优先读取实时文件）
├── assets/
│   └── cover.jpg       # 《蓝移》正式封面图
└── chapters/
    ├── 00-prologue.md  # 序章 · 坠落的纪年
    ├── 01.md           # 第一章 · 紫雨降临之汐
    └── 02.md           # 第二章 · 七十二
```

## 部署到 GitHub Pages（3 步上线）

1. 在 GitHub 新建一个公开仓库（例如 `blueshift`）。
2. 将本文件夹内的**所有文件与子目录**上传到仓库根目录（确保 `index.html` 在最外层）。
3. 进入仓库 **Settings → Pages → Build and deployment**：
   - Source 选择 `Deploy from a branch`
   - Branch 选择 `main` 与 `/ (root)`，点击 **Save**。
   - 等待约 1 分钟，即可通过 `https://<你的用户名>.github.io/blueshift/` 访问。

## 以后如何更新新章节（30 秒搞定）

1. 在 `chapters/` 文件夹里新建一个 Markdown 文件，例如 `03.md`。
   - 需要场景分隔线时，单独一行写 `---`。
   - 需要章末「点击解密高维档案」终端框时，按以下格式包裹即可：
     ```markdown
     :::terminal 未知高维观测终端 · 加密截获日志
     时间：裂环历 8 年 · 第 40 汐
     内容：这里写档案正文…
     :::
     ```
2. 打开 `catalog.json`，在 `"chapters"` 数组末尾追加一项：
   ```json
   {
     "id": "03",
     "volume": "第一卷 · 下沉带的孤频",
     "label": "CHAPTER 03",
     "title": "第三章 · 章节名",
     "hud": "CH.03 // 裂环历 8 年 · 第 40 汐",
     "file": "chapters/03.md",
     "quotes": ["这里填本章最炸的一两句金句，用于自动生成分享海报"]
   }
   ```
3. 提交 Commit 即可自动生效，完全无需修改 HTML/CSS/JS。
