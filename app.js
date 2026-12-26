/* =========================================================
   《蓝移》BLUESHIFT · Ghost Bean 连载阅读器核心脚本
   支持：GitHub Pages 动态 Markdown 读取 + file:// 本地离线兜底
   ========================================================= */

(function () {
  const STORAGE_KEY = "blueshift_reader_state_v1";

  const state = {
    catalog: null,
    currentChapterId: null,
    theme: "dark",
    size: "md",
    font: "sans",
    rain: "on",
    audioOn: false,
    scrollPositions: {}
  };

  // DOM 缓存
  const el = {
    progressWrap: document.getElementById("blueshift-progress-wrap"),
    progressBar: document.getElementById("blueshift-progress-bar"),
    topbar: document.getElementById("topbar"),
    viewCover: document.getElementById("view-cover"),
    viewReader: document.getElementById("view-reader"),
    rainCanvas: document.getElementById("purple-rain-canvas"),
    btnHome: document.getElementById("btn-home"),
    btnAudio: document.getElementById("btn-audio"),
    btnLore: document.getElementById("btn-lore"),
    btnSettings: document.getElementById("btn-settings"),
    btnToc: document.getElementById("btn-toc"),
    settingsPopover: document.getElementById("settings-popover"),
    btnStartRead: document.getElementById("btn-start-read"),
    startReadLabel: document.getElementById("start-read-label"),
    btnHeroToc: document.getElementById("btn-hero-toc"),
    btnHeroLore: document.getElementById("btn-hero-lore"),
    coverChapterList: document.getElementById("cover-chapter-list"),
    heroEra: document.getElementById("hero-era"),
    heroTitleZh: document.getElementById("hero-title-zh"),
    heroTitleEn: document.getElementById("hero-title-en"),
    heroAuthor: document.getElementById("hero-author"),
    heroStatus: document.getElementById("hero-status"),
    heroTagline: document.getElementById("hero-tagline"),
    heroIntro: document.getElementById("hero-intro"),
    coverImg: document.getElementById("cover-img"),
    readerHud: document.getElementById("reader-hud"),
    readerVolume: document.getElementById("reader-volume"),
    readerTitle: document.getElementById("reader-title"),
    readerWordcount: document.getElementById("reader-wordcount"),
    readerContent: document.getElementById("reader-content"),
    btnPrevChapter: document.getElementById("btn-prev-chapter"),
    btnNextChapter: document.getElementById("btn-next-chapter"),
    prevChapterName: document.getElementById("prev-chapter-name"),
    nextChapterName: document.getElementById("next-chapter-name"),
    drawerBackdrop: document.getElementById("drawer-backdrop"),
    tocDrawer: document.getElementById("toc-drawer"),
    tocList: document.getElementById("toc-list"),
    btnCloseToc: document.getElementById("btn-close-toc"),
    loreModal: document.getElementById("lore-modal"),
    loreList: document.getElementById("lore-list"),
    btnCloseLore: document.getElementById("btn-close-lore"),
    posterModal: document.getElementById("poster-modal"),
    posterCanvas: document.getElementById("poster-canvas"),
    quoteChips: document.getElementById("quote-chips"),
    customQuoteInput: document.getElementById("custom-quote-input"),
    btnOpenPoster: document.getElementById("btn-open-poster"),
    btnClosePoster: document.getElementById("btn-close-poster"),
    btnDownloadPoster: document.getElementById("btn-download-poster"),
    toast: document.getElementById("toast")
  };

  // ======================== 本地状态存取 ========================
  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (saved.theme) state.theme = saved.theme;
      if (saved.size) state.size = saved.size;
      if (saved.font) state.font = saved.font;
      if (saved.rain) state.rain = saved.rain;
      if (saved.lastChapterId) state.lastChapterId = saved.lastChapterId;
      if (saved.scrollPositions) state.scrollPositions = saved.scrollPositions;
    } catch (_) {}
    applyPrefs();
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: state.theme,
          size: state.size,
          font: state.font,
          rain: state.rain,
          lastChapterId: state.lastChapterId || null,
          scrollPositions: state.scrollPositions
        })
      );
    } catch (_) {}
  }

  function applyPrefs() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.setAttribute("data-size", state.size);
    document.documentElement.setAttribute("data-font", state.font);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.theme === "paper" ? "#f4f1ea" : "#080a11");
    }

    document.querySelectorAll("[data-set-theme]").forEach((b) =>
      b.classList.toggle("active", b.dataset.setTheme === state.theme)
    );
    document.querySelectorAll("[data-set-size]").forEach((b) =>
      b.classList.toggle("active", b.dataset.setSize === state.size)
    );
    document.querySelectorAll("[data-set-font]").forEach((b) =>
      b.classList.toggle("active", b.dataset.setFont === state.font)
    );
    document.querySelectorAll("[data-set-rain]").forEach((b) =>
      b.classList.toggle("active", b.dataset.setRain === state.rain)
    );

    if (state.rain === "off") {
      el.rainCanvas.classList.add("hidden");
    } else if (!el.viewCover.classList.contains("hidden")) {
      el.rainCanvas.classList.remove("hidden");
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2400);
  }

  // ======================== 数据加载（在线优先，离线兜底） ========================
  async function loadCatalog() {
    try {
      const res = await fetch("catalog.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.json();
    } catch (_) {
      if (window.BLUESHIFT_FALLBACK && window.BLUESHIFT_FALLBACK.catalog) {
        return window.BLUESHIFT_FALLBACK.catalog;
      }
      throw new Error("无法加载章节目录");
    }
  }

  async function loadChapterMarkdown(filePath) {
    try {
      const res = await fetch(filePath, { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (_) {
      if (
        window.BLUESHIFT_FALLBACK &&
        window.BLUESHIFT_FALLBACK.chapters &&
        window.BLUESHIFT_FALLBACK.chapters[filePath]
      ) {
        return window.BLUESHIFT_FALLBACK.chapters[filePath];
      }
      throw new Error("无法读取章节文件：" + filePath);
    }
  }

  // ======================== 轻量 Markdown + 加密终端卡解析 ========================
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderInline(text) {
    let html = escapeHtml(text);
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
    html = html.replace(/`(.+?)`/g, "<code>$1</code>");
    return html;
  }

  function renderMarkdown(md) {
    const normalized = md.replace(/\r\n/g, "\n").trim();
    const blocks = [];
    const terminalRegex = /:::terminal\s*(.*?)\n([\s\S]*?):::/g;
    let lastIndex = 0;
    let match;

    while ((match = terminalRegex.exec(normalized)) !== null) {
      if (match.index > lastIndex) {
        blocks.push({ type: "md", content: normalized.slice(lastIndex, match.index) });
      }
      blocks.push({
        type: "terminal",
        title: match[1].trim() || "加密截获日志",
        content: match[2].trim()
      });
      lastIndex = terminalRegex.lastIndex;
    }
    if (lastIndex < normalized.length) {
      blocks.push({ type: "md", content: normalized.slice(lastIndex) });
    }

    const out = [];
    for (const b of blocks) {
      if (b.type === "md") {
        const paras = b.content.split(/\n{2,}/);
        for (const raw of paras) {
          const p = raw.trim();
          if (!p) continue;
          if (/^---+$/.test(p) || p === "— ◆ —") {
            out.push('<div class="scene-divider">— ◆ —</div>');
          } else {
            out.push("<p>" + renderInline(p).replace(/\n/g, "<br/>") + "</p>");
          }
        }
      } else if (b.type === "terminal") {
        const lines = b.content
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const linesHtml = lines
          .map((line) => {
            const colonIdx = line.indexOf("：");
            if (colonIdx > 0 && colonIdx < 12 && !line.startsWith("“") && !line.startsWith("-")) {
              const key = escapeHtml(line.slice(0, colonIdx + 1));
              const val = renderInline(line.slice(colonIdx + 1));
              return `<p class="terminal-line"><strong>${key}</strong>${val}</p>`;
            }
            return `<p class="terminal-line">${renderInline(line)}</p>`;
          })
          .join("");

        out.push(`
          <section class="terminal-card" data-terminal>
            <div class="terminal-head">
              <span><i class="terminal-dot"></i>${escapeHtml(b.title)}</span>
              <span class="terminal-status">ENCRYPTED</span>
            </div>
            <div class="terminal-lock-state" data-decrypt-trigger>
              <div class="terminal-lock-code">0x7F-BLUESHIFT // RESTRICTED ARCHIVE // ENCRYPTED PACKET</div>
              <button class="terminal-decrypt-btn" type="button">点击解密绝密档案</button>
            </div>
            <div class="terminal-body hidden" data-terminal-body>
              ${linesHtml}
            </div>
          </section>
        `);
      }
    }
    return out.join("\n");
  }

  function bindTerminalDecrypt() {
    el.readerContent.querySelectorAll("[data-terminal]").forEach((card) => {
      const trigger = card.querySelector("[data-decrypt-trigger]");
      const body = card.querySelector("[data-terminal-body]");
      const status = card.querySelector(".terminal-status");
      if (!trigger || !body) return;

      trigger.addEventListener("click", () => {
        trigger.classList.add("hidden");
        body.classList.remove("hidden");
        if (status) status.textContent = "DECRYPTED";
        const lines = body.querySelectorAll(".terminal-line");
        lines.forEach((line, idx) => {
          setTimeout(() => line.classList.add("visible"), idx * 110);
        });
      });
    });
  }

  // ======================== 页面渲染与路由 ========================
  function renderCover() {
    const { book, chapters, lore } = state.catalog;
    el.heroEra.textContent = book.era;
    el.heroTitleZh.textContent = book.title;
    el.heroTitleEn.textContent = book.enTitle;
    el.heroAuthor.textContent = book.author;
    el.heroStatus.textContent = book.status;
    el.heroTagline.textContent = book.tagline;
    el.heroIntro.textContent = book.intro;
    if (book.cover) el.coverImg.src = book.cover;

    updateStartButton();

    el.coverChapterList.innerHTML = chapters
      .map(
        (ch) => `
      <button class="chapter-preview-item" data-open-chapter="${ch.id}">
        <span class="cp-left">
          <span class="cp-label">${ch.label}</span>
          <span class="cp-title">${ch.title}</span>
        </span>
        <span class="cp-arrow">→</span>
      </button>
    `
      )
      .join("");

    el.tocList.innerHTML = chapters
      .map(
        (ch) => `
      <button class="toc-item" data-open-chapter="${ch.id}">
        <span class="toc-item-label">${ch.label}</span>
        <span class="toc-item-title">${ch.title}</span>
      </button>
    `
      )
      .join("");

    el.loreList.innerHTML = (lore || [])
      .map(
        (item) => `
      <div class="lore-item">
        <div class="lore-code">${escapeHtml(item.code)}</div>
        <h3 class="lore-name">${escapeHtml(item.title)}</h3>
        <p class="lore-desc">${escapeHtml(item.desc)}</p>
      </div>
    `
      )
      .join("");

    document.querySelectorAll("[data-open-chapter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-open-chapter");
        closeDrawer();
        openChapter(id, true);
      });
    });
  }

  function updateStartButton() {
    if (!state.catalog) return;
    const saved = state.catalog.chapters.find((c) => c.id === state.lastChapterId);
    if (saved) {
      el.startReadLabel.textContent = "继续阅读 · " + saved.title.split("·")[0].trim();
    } else {
      el.startReadLabel.textContent = "开始阅读";
    }
  }

  function showCover(pushHash = true) {
    state.currentChapterId = null;
    el.viewReader.classList.add("hidden");
    el.progressWrap.classList.add("hidden");
    el.viewCover.classList.remove("hidden");
    el.topbar.classList.remove("is-hidden");
    if (state.rain === "on") {
      el.rainCanvas.classList.remove("hidden");
      startPurpleRain();
    }
    updateStartButton();
    window.scrollTo(0, 0);
    if (pushHash && window.location.hash) history.pushState(null, "", window.location.pathname + window.location.search);
  }

  async function openChapter(id, pushHash = true) {
    const chapters = state.catalog.chapters;
    const idx = chapters.findIndex((c) => c.id === id);
    if (idx === -1) return showCover(false);

    const ch = chapters[idx];
    state.currentChapterId = ch.id;
    state.lastChapterId = ch.id;
    savePrefs();

    el.viewCover.classList.add("hidden");
    stopPurpleRain();
    el.viewReader.classList.remove("hidden");
    el.progressWrap.classList.remove("hidden");
    el.topbar.classList.remove("is-hidden");

    el.readerHud.textContent = ch.hud;
    el.readerVolume.textContent = ch.volume;
    el.readerTitle.textContent = ch.title;
    el.readerContent.innerHTML = '<p style="color:var(--text-muted)">正在载入频段内容…</p>';

    // 更新目录高亮
    el.tocList.querySelectorAll(".toc-item").forEach((item) => {
      item.classList.toggle("active", item.getAttribute("data-open-chapter") === ch.id);
    });

    // 上下章按钮
    if (idx > 0) {
      el.btnPrevChapter.disabled = false;
      el.prevChapterName.textContent = chapters[idx - 1].title;
      el.btnPrevChapter.onclick = () => openChapter(chapters[idx - 1].id, true);
    } else {
      el.btnPrevChapter.disabled = true;
      el.prevChapterName.textContent = "已是开篇";
      el.btnPrevChapter.onclick = null;
    }

    if (idx < chapters.length - 1) {
      el.btnNextChapter.disabled = false;
      el.nextChapterName.textContent = chapters[idx + 1].title;
      el.btnNextChapter.onclick = () => openChapter(chapters[idx + 1].id, true);
    } else {
      el.btnNextChapter.disabled = true;
      el.nextChapterName.textContent = "未完待续 · 敬请期待下一汐";
      el.btnNextChapter.onclick = null;
    }

    if (pushHash) {
      history.pushState(null, "", "#chapter=" + encodeURIComponent(ch.id));
    }

    try {
      const md = await loadChapterMarkdown(ch.file);
      const plainLen = md.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, "").length;
      el.readerWordcount.textContent = `约 ${plainLen.toLocaleString()} 字`;
      el.readerContent.innerHTML = renderMarkdown(md);
      bindTerminalDecrypt();

      const savedY = state.scrollPositions[ch.id] || 0;
      window.scrollTo(0, savedY);
      updateScrollProgress();
    } catch (err) {
      el.readerContent.innerHTML = `<p style="color:#f87171">${escapeHtml(err.message)}</p>`;
    }
  }

  // ======================== 滚动进度条与导航自动隐藏 ========================
  let lastScrollY = 0;
  let saveScrollTimer = null;

  function updateScrollProgress() {
    if (!state.currentChapterId) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    el.progressBar.style.width = pct.toFixed(1) + "%";

    // 阅读向下滑自动收起顶栏，上滑立刻呼出
    if (scrollTop > 120 && scrollTop > lastScrollY + 12) {
      el.topbar.classList.add("is-hidden");
      el.settingsPopover.classList.add("hidden");
    } else if (scrollTop < lastScrollY - 8 || scrollTop <= 80) {
      el.topbar.classList.remove("is-hidden");
    }
    lastScrollY = scrollTop;

    clearTimeout(saveScrollTimer);
    saveScrollTimer = setTimeout(() => {
      if (state.currentChapterId) {
        state.scrollPositions[state.currentChapterId] = Math.round(scrollTop);
        savePrefs();
      }
    }, 300);
  }

  window.addEventListener("scroll", updateScrollProgress, { passive: true });

  // ======================== 紫雨 Canvas 动效（仅封面页运行） ========================
  let rainAnimId = null;
  let drops = [];

  function initRainDrops() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    el.rainCanvas.width = w * dpr;
    el.rainCanvas.height = h * dpr;
    const ctx = el.rainCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(75, Math.max(32, Math.floor(w / 18)));
    drops = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 16 + Math.random() * 28,
      speed: 3.2 + Math.random() * 4.5,
      alpha: 0.12 + Math.random() * 0.32,
      isBlue: Math.random() < 0.14
    }));
  }

  function tickRain() {
    const ctx = el.rainCanvas.getContext("2d");
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (const d of drops) {
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 1.6, d.y + d.len);
      ctx.strokeStyle = d.isBlue
        ? `rgba(125, 211, 252, ${d.alpha})`
        : `rgba(168, 85, 247, ${d.alpha})`;
      ctx.lineWidth = d.isBlue ? 1.2 : 1;
      ctx.stroke();

      d.y += d.speed;
      d.x -= 0.28;
      if (d.y > h + 30) {
        d.y = -30;
        d.x = Math.random() * (w + 40);
      }
    }
    rainAnimId = requestAnimationFrame(tickRain);
  }

  function startPurpleRain() {
    if (state.rain !== "on" || rainAnimId) return;
    initRainDrops();
    rainAnimId = requestAnimationFrame(tickRain);
  }

  function stopPurpleRain() {
    if (rainAnimId) {
      cancelAnimationFrame(rainAnimId);
      rainAnimId = null;
    }
  }

  window.addEventListener("resize", () => {
    if (rainAnimId) initRainDrops();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopPurpleRain();
    } else if (!el.viewCover.classList.contains("hidden") && state.rain === "on") {
      startPurpleRain();
    }
  });

  // ======================== 托比的破耳机（Web Audio 雨声白噪音） ========================
  let audioCtx = null;
  let masterGain = null;

  function toggleAmbientAudio() {
    if (!state.audioOn) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!audioCtx) {
          audioCtx = new AudioContextClass();
          const bufferSize = audioCtx.sampleRate * 3;
          const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          // 柔和粉红/棕红雨声滤波噪点
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
            b6 = white * 0.115926;
          }

          const src = audioCtx.createBufferSource();
          src.buffer = noiseBuffer;
          src.loop = true;

          const filter = audioCtx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = 820;

          masterGain = audioCtx.createGain();
          masterGain.gain.value = 0.0001;

          src.connect(filter);
          filter.connect(masterGain);
          masterGain.connect(audioCtx.destination);
          src.start();
        }
        if (audioCtx.state === "suspended") audioCtx.resume();
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(0.32, audioCtx.currentTime + 0.6);

        state.audioOn = true;
        el.btnAudio.classList.add("is-playing");
        showToast("已开启耳机白噪音 · 紫雨模式");
      } catch (_) {
        showToast("当前浏览器暂不支持音频合成");
      }
    } else {
      if (audioCtx && masterGain) {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
      }
      state.audioOn = false;
      el.btnAudio.classList.remove("is-playing");
      showToast("已关闭耳机白噪音");
    }
  }

  // ======================== 金句分享海报生成器 ========================
  function wrapCanvasText(ctx, text, maxWidth) {
    const lines = [];
    const paragraphs = text.split("\n");
    for (const para of paragraphs) {
      let line = "";
      for (const ch of para) {
        const test = line + ch;
        if (ctx.measureText(test).width > maxWidth && line.length > 0) {
          lines.push(line);
          line = ch;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  function drawPoster(quoteText) {
    const canvas = el.posterCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const ch = state.catalog.chapters.find((c) => c.id === state.currentChapterId) || state.catalog.chapters[0];

    // 深空背景渐变
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#070913");
    bgGrad.addColorStop(0.48, "#100d21");
    bgGrad.addColorStop(1, "#060b16");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 紫色天光与底部蓝移光晕
    const pGlow = ctx.createRadialGradient(W * 0.5, H * 0.16, 20, W * 0.5, H * 0.16, 460);
    pGlow.addColorStop(0, "rgba(168, 85, 247, 0.28)");
    pGlow.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = pGlow;
    ctx.fillRect(0, 0, W, H);

    const bGlow = ctx.createRadialGradient(W * 0.5, H * 0.82, 10, W * 0.5, H * 0.82, 360);
    bGlow.addColorStop(0, "rgba(125, 211, 252, 0.24)");
    bGlow.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = bGlow;
    ctx.fillRect(0, 0, W, H);

    // 细微紫雨线条装饰
    ctx.save();
    for (let i = 0; i < 48; i++) {
      const rx = ((i * 73) % (W - 80)) + 40;
      const ry = ((i * 139) % (H - 160)) + 60;
      const rlen = 36 + (i % 5) * 14;
      ctx.strokeStyle = i % 5 === 0 ? "rgba(125, 211, 252, 0.16)" : "rgba(168, 85, 247, 0.18)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + rlen);
      ctx.stroke();
    }
    ctx.restore();

    // 极简双线框
    ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // 顶部标头
    ctx.fillStyle = "#7dd3fc";
    ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText("BLUESHIFT // 蓝移", 92, 122);

    ctx.fillStyle = "rgba(220, 225, 236, 0.65)";
    ctx.font = '400 20px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(ch.title, 92, 158);

    // 装饰横线
    const lineGrad = ctx.createLinearGradient(92, 0, 340, 0);
    lineGrad.addColorStop(0, "#a855f7");
    lineGrad.addColorStop(1, "#7dd3fc");
    ctx.fillStyle = lineGrad;
    ctx.fillRect(92, 184, 140, 3);

    // 大引号
    ctx.fillStyle = "rgba(125, 211, 252, 0.25)";
    ctx.font = '700 120px Georgia, serif';
    ctx.fillText("“", 82, 340);

    // 金句正文
    const cleanQuote = (quoteText || "在全宇宙的红移中，向你蓝移。").trim();
    const fontSize = cleanQuote.length > 75 ? 36 : cleanQuote.length > 42 ? 42 : 48;
    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 ${fontSize}px "Songti SC", "Noto Serif SC", Georgia, serif`;
    const lines = wrapCanvasText(ctx, cleanQuote, W - 184);
    const lineHeight = fontSize * 1.72;
    const totalH = lines.length * lineHeight;
    let startY = Math.max(360, (H - 120 - totalH) / 2);

    for (const line of lines) {
      ctx.fillText(line, 92, startY);
      startY += lineHeight;
    }

    // 底部光环徽章装饰
    ctx.strokeStyle = "rgba(125, 211, 252, 0.48)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W - 140, H - 155, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 205, H - 155);
    ctx.lineTo(W - 75, H - 155);
    ctx.stroke();

    // 底部署名与副标题
    ctx.fillStyle = "rgba(148, 163, 184, 0.4)";
    ctx.fillRect(92, H - 230, W - 184, 1);

    ctx.fillStyle = "#f8fafc";
    ctx.font = '700 30px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("《蓝移》", 92, H - 166);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = '500 22px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("Ghost Bean 著", 92, H - 124);

    ctx.fillStyle = "rgba(220, 225, 236, 0.55)";
    ctx.font = '400 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText("在全宇宙的红移中，向你蓝移。", 92, H - 84);
  }

  function openPosterModal() {
    const ch = state.catalog.chapters.find((c) => c.id === state.currentChapterId) || state.catalog.chapters[0];
    const quotes = ch.quotes && ch.quotes.length ? ch.quotes : [state.catalog.book.tagline];

    el.quoteChips.innerHTML = quotes
      .map(
        (q, i) => `
      <button type="button" class="quote-chip ${i === 0 ? "active" : ""}" data-quote-idx="${i}">
        ${escapeHtml(q)}
      </button>
    `
      )
      .join("");

    el.customQuoteInput.value = quotes[0];
    drawPoster(quotes[0]);

    el.quoteChips.querySelectorAll(".quote-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.quoteChips.querySelectorAll(".quote-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const q = quotes[Number(chip.dataset.quoteIdx)];
        el.customQuoteInput.value = q;
        drawPoster(q);
      });
    });

    el.posterModal.classList.remove("hidden");
  }

  // ======================== 抽屉与事件绑定 ========================
  function openDrawer() {
    el.drawerBackdrop.classList.remove("hidden");
    el.tocDrawer.classList.remove("hidden");
  }

  function closeDrawer() {
    el.drawerBackdrop.classList.add("hidden");
    el.tocDrawer.classList.add("hidden");
  }

  function bindEvents() {
    el.btnHome.addEventListener("click", () => showCover(true));
    el.btnAudio.addEventListener("click", toggleAmbientAudio);
    el.btnToc.addEventListener("click", openDrawer);
    el.btnHeroToc.addEventListener("click", openDrawer);
    el.btnCloseToc.addEventListener("click", closeDrawer);
    el.drawerBackdrop.addEventListener("click", closeDrawer);

    el.btnLore.addEventListener("click", () => el.loreModal.classList.remove("hidden"));
    el.btnHeroLore.addEventListener("click", () => el.loreModal.classList.remove("hidden"));
    el.btnCloseLore.addEventListener("click", () => el.loreModal.classList.add("hidden"));
    el.loreModal.addEventListener("click", (e) => {
      if (e.target === el.loreModal) el.loreModal.classList.add("hidden");
    });

    el.btnOpenPoster.addEventListener("click", openPosterModal);
    el.btnClosePoster.addEventListener("click", () => el.posterModal.classList.add("hidden"));
    el.posterModal.addEventListener("click", (e) => {
      if (e.target === el.posterModal) el.posterModal.classList.add("hidden");
    });

    el.customQuoteInput.addEventListener("input", () => {
      drawPoster(el.customQuoteInput.value);
    });

    el.btnDownloadPoster.addEventListener("click", () => {
      try {
        const link = document.createElement("a");
        link.download = `BLUESHIFT-${state.currentChapterId || "quote"}.png`;
        link.href = el.posterCanvas.toDataURL("image/png");
        link.click();
        showToast("金句海报已生成下载");
      } catch (_) {
        showToast("请长按海报图片保存到相册");
      }
    });

    el.btnStartRead.addEventListener("click", () => {
      const targetId = state.lastChapterId || state.catalog.chapters[0].id;
      openChapter(targetId, true);
    });

    // 设置面板
    el.btnSettings.addEventListener("click", (e) => {
      e.stopPropagation();
      el.settingsPopover.classList.toggle("hidden");
    });

    document.addEventListener("click", (e) => {
      if (!el.settingsPopover.contains(e.target) && !el.btnSettings.contains(e.target)) {
        el.settingsPopover.classList.add("hidden");
      }
    });

    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.theme = btn.dataset.setTheme;
        applyPrefs();
        savePrefs();
      });
    });

    document.querySelectorAll("[data-set-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.size = btn.dataset.setSize;
        applyPrefs();
        savePrefs();
      });
    });

    document.querySelectorAll("[data-set-font]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.font = btn.dataset.setFont;
        applyPrefs();
        savePrefs();
      });
    });

    document.querySelectorAll("[data-set-rain]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.rain = btn.dataset.setRain;
        applyPrefs();
        savePrefs();
        if (state.rain === "on" && !el.viewCover.classList.contains("hidden")) {
          startPurpleRain();
        } else {
          stopPurpleRain();
        }
      });
    });

    // 浏览器返回键/手机侧滑返回支持
    window.addEventListener("popstate", () => {
      const hash = window.location.hash || "";
      const match = hash.match(/chapter=([^&]+)/);
      if (match) {
        openChapter(decodeURIComponent(match[1]), false);
      } else {
        showCover(false);
      }
    });

    // ESC 键快捷关闭弹窗
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer();
        el.loreModal.classList.add("hidden");
        el.posterModal.classList.add("hidden");
        el.settingsPopover.classList.add("hidden");
      }
    });
  }

  // ======================== 启动入口 ========================
  async function init() {
    loadPrefs();
    bindEvents();
    try {
      state.catalog = await loadCatalog();
      renderCover();

      const hash = window.location.hash || "";
      const match = hash.match(/chapter=([^&]+)/);
      if (match) {
        openChapter(decodeURIComponent(match[1]), false);
      } else {
        showCover(false);
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  init();
})();
