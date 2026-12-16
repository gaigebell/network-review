(() => {
  "use strict";

  const N = NetReview;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const main = document.querySelector("#main");
  const requestedChapter = params.get("c");
  const chapter = N.chapters.find(item => String(item.id) === requestedChapter) ?? N.chapters[0];
  const storageKey = "netlab-review-v1";
  const defaults = { answers: {}, completed: [], last: null, mock: null };
  const state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    Object.assign(state, saved);
    if (!state.answers || typeof state.answers !== "object") state.answers = {};
    if (!Array.isArray(state.completed)) state.completed = [];
  } catch {
    Object.assign(state, defaults);
  }

  const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const chapterUrl = id => `chapter.html?c=${id}`;
  const topicUrl = (id, topic) => `${chapterUrl(id)}#${topic}`;
  const topicPracticeUrl = (id, topic) => `quiz.html?c=${id}&topic=${topic}`;
  const questionUrl = question => `quiz.html?c=${question.chapter}&q=${question.id}`;
  const chapterNumber = id => String(id).padStart(2, "0");
  const chapterMark = id => id === 8 ? "教材拓展 · CH 08" : `CHAPTER ${chapterNumber(id)}`;
  const external = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} <span aria-hidden="true">↗</span></a>`;
  const isLocal = location.protocol === "file:";
  const courseFile = (file, pdfPage) => "../network/" + encodeURIComponent(file) + (pdfPage ? "#page=" + pdfPage : "");

  function sheetLink(item, pdfPage = item.start) {
    const anchor = `sources.html#slides-${item.id}`;
    if (!item.file) return external(N.sources.companion, "作者第 8 版配套课件");
    const label = `第 ${item.id} 章课件 · PDF 第 ${pdfPage} 页`;
    return isLocal ? external(courseFile(item.file, pdfPage), label) : `<a href="${anchor}">${label}</a>`;
  }

  function sourceLine(question) {
    const item = N.chapters[question.chapter];
    if (question.kind === "book") {
      const ref = `第 ${item.id} 章 · 第 8 版 P${question.ref} 变式`;
      const bookPage = N.bookPages?.[item.id]?.[question.ref] ?? N.bookPages?.[item.id]?.start;
      const original = isLocal && bookPage ? external(courseFile(N.sources.bookName, bookPage), "本地教材") : `<a href="sources.html#book-work-${item.id}">课件指定题号</a>`;
      return `${ref} ｜ ${original} ｜ ${external(N.sources.answers + "#问题" + item.id, "参考解答索引")}`;
    }
    if (question.kind === "slide") {
      return `${sheetLink(item, question.ref)} ｜ 按课件例题改写`;
    }
    if (question.kind === "past") {
      const exam = N.exams[question.ref.exam];
      return `${external(exam.url, `${exam.label} · ${question.ref.item}`)} ｜ ${external(exam.answers, "原卷参考答案")}`;
    }
    if (question.kind === "project") {
      const label = `课程作业 · PDF 第 ${question.ref} 页`;
      return isLocal ? external(courseFile(N.sources.projectName, question.ref), label) : `<a href="sources.html#project">${label}</a>`;
    }
    return "NetLab 编写 · 参考本章知识点";
  }

  function updateProgress() {
    const complete = new Set(state.completed.filter(id => id >= 0 && id <= 7)).size;
    const doneQuestions = N.questions.filter(q => state.answers[q.id]?.status === "correct").length;
    const progress = document.querySelector("#side-progress");
    if (!progress) return;
    progress.innerHTML = `<div class="side-progress-box">
      <div class="progress-label"><span>复习进度</span><b>${complete} / 8</b></div>
      <progress class="progress-track" max="8" value="${complete}" aria-label="已复习课程章节"></progress>
      <small>已掌握 ${doneQuestions} 道练习</small>
    </div>`;
  }

  function save(refreshProgress = true) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep session-only state. */ }
    if (refreshProgress) updateProgress();
  }

  function shell() {
    const navLink = (href, label, mark, active, numbered = false) => `<a class="side-link" href="${href}"${active ? ' aria-current="page"' : ""}>
      <span class="side-mark${numbered ? " chapter-num" : ""}" aria-hidden="true">${mark}</span><span>${label}</span></a>`;
    const isMissed = page === "quiz" && params.get("mode") === "missed";
    const isMock = page === "quiz" && params.get("mode") === "mock";
    const sidebar = document.querySelector("#sidebar");
    sidebar.innerHTML = `
      <a class="brand" href="index.html" aria-label="NetLab 计网复习首页"><span class="brand-mark" aria-hidden="true"></span><span><span class="brand-name">NetLab</span><span class="brand-subtitle">计算机网络复习</span></span></a>
      <nav aria-label="网站导航">
        <div class="side-group"><p class="side-label">学习</p>
          ${navLink("index.html", "课程总览", "⌂", page === "home")}
          ${navLink("quiz.html", "题库练习", "▤", page === "quiz" && !isMissed && !isMock)}
          ${navLink("quiz.html?mode=mock", "期末模拟", "◷", isMock)}
          ${navLink("quiz.html?mode=missed", "错题回顾", "↶", isMissed)}
        </div>
        <div class="side-group"><p class="side-label">课程章节</p>
          ${N.chapters.slice(0, 8).map(item => navLink(chapterUrl(item.id), item.title, chapterNumber(item.id), page === "chapter" && item.id === chapter.id, true)).join("")}
        </div>
        <div class="side-group"><p class="side-label">拓展与资料</p>
          ${navLink(chapterUrl(8), "网络安全", "08", page === "chapter" && chapter.id === 8, true)}
          ${navLink("sources.html", "资料索引", "↗", page === "sources")}
        </div>
      </nav>
      <div class="side-progress" id="side-progress"></div>`;
    const current = page === "chapter" ? chapter.title : { home: "总览", quiz: isMock ? "期末模拟" : isMissed ? "错题回顾" : "题库练习", sources: "资料索引" }[page];
    document.querySelector("#topbar").innerHTML = `
      <div class="crumbs"><button type="button" class="menu-toggle icon-button" aria-controls="sidebar" aria-expanded="false" aria-label="打开课程导航">☰</button>
      <a href="index.html">课程</a><span aria-hidden="true">/</span><strong>${current}</strong></div>
      <div class="top-actions"><button type="button" class="search-open" aria-haspopup="dialog"><span class="search-glass" aria-hidden="true"></span><span>搜索课程</span><kbd>/</kbd></button></div>`;
    const menu = document.querySelector(".menu-toggle");
    const shade = document.createElement("button");
    shade.type = "button";
    shade.className = "menu-shade";
    shade.tabIndex = -1;
    shade.setAttribute("aria-label", "关闭课程导航");
    document.body.insertBefore(shade, sidebar);
    const setMenu = open => {
      document.body.classList.toggle("menu-open", open);
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "关闭课程导航" : "打开课程导航");
      if (open) sidebar.querySelector("a").focus();
      else menu.focus();
    };
    menu.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
    shade.addEventListener("click", () => setMenu(false));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && document.body.classList.contains("menu-open")) setMenu(false);
    });
    updateProgress();
    search();
  }

  function search() {
    const dialog = document.createElement("dialog");
    dialog.className = "search-dialog";
    dialog.setAttribute("aria-labelledby", "search-title");
    dialog.innerHTML = `
      <div class="search-dialog-header"><h2 id="search-title">搜索课程</h2>
        <form method="dialog"><button class="icon-button" aria-label="关闭搜索">×</button></form>
      </div>
      <label for="search-field" class="sr-only">搜索章节、知识点或题目</label>
      <input class="search-field" id="search-field" type="search" placeholder="例如：TCP、最长前缀、P31" autocomplete="off">
      <div class="search-results" aria-live="polite"></div>`;
    document.body.append(dialog);
    const input = dialog.querySelector("input");
    const results = dialog.querySelector(".search-results");
    const onOpen = document.querySelector(".search-open");
    const chapters = N.chapters.map(item => ({ title: item.title, detail: chapterMark(item.id), key: [item.title, item.english, ...item.tags].join(" "), href: chapterUrl(item.id) }));
    const entries = chapters.concat(
      N.lessons.flatMap((lesson, id) => [
        ...lesson.sections.map(topic => ({
          title: topic.title, detail: `${N.chapters[id].title} · ${topic.number}`,
          key: `${topic.title} ${topic.takeaway} ${topic.body.replace(/<[^>]+>/g, " ")}`, href: topicUrl(id, topic.id)
        })),
        ...lesson.glossary.map(([term, meaning], index) => ({
          title: term, detail: `${N.chapters[id].title} · 术语卡片`,
          key: `${term} ${meaning}`, href: topicUrl(id, `term-${index}`)
        }))
      ]),
      N.questions.map(q => ({ title: q.title, detail: `第 ${q.chapter} 章 · ${N.types[q.type]}`, key: `${q.title} ${q.prompt.replace(/<[^>]+>/g, " ")} ${q.kind === "book" ? "P" + q.ref : ""}`, href: questionUrl(q) }))
    );
    const render = () => {
      const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const matches = terms.length ? entries.filter(entry => terms.every(term => entry.key.toLowerCase().includes(term))).sort((a, b) => {
        const exact = entry => terms.filter(term => entry.title.toLowerCase().includes(term)).length;
        return exact(b) - exact(a);
      }).slice(0, 16) : chapters.slice(1, 8);
      results.innerHTML = matches.length ? matches.map(entry => `<a class="search-result" href="${entry.href}"><strong>${escape(entry.title)}</strong><small>${entry.detail}</small></a>`).join("")
        : '<p class="empty">没有匹配结果。可以试试协议缩写、章节名或作业编号。</p>';
    };
    const open = () => {
      if (dialog.open) return;
      render();
      dialog.showModal();
      input.focus();
    };
    onOpen.addEventListener("click", open);
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => onOpen.focus());
    input.addEventListener("input", render);
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "Enter") {
        const first = results.querySelector("a");
        if (first) {
          event.preventDefault();
          if (event.key === "ArrowDown") first.focus();
          else first.click();
        }
      }
    });
    results.addEventListener("click", event => { if (event.target.closest("a")) dialog.close(); });
    document.addEventListener("keydown", event => {
      const editing = event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]");
      if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !editing)) {
        event.preventDefault();
        open();
      }
    });
  }

  const footer = () => `<footer class="footer"><span>按课程课件与《计算机网络：自顶向下方法》第 8 版编写</span><a class="text-link" href="sources.html">查看资料与题目出处 <span aria-hidden="true">→</span></a></footer>`;

  function home() {
    const resume = state.last === null ? null : N.chapters.find(item => item.id === state.last);
    const metrics = [
      ["▤", "blue", 8, "课程章节"],
      ["✓", "violet", N.questions.length, "分类练习"],
      ["⌁", "teal", N.lessons.length, "交互实验"]
    ];
    const examTopics = [
      [1, "delay", "时延与吞吐", "分清 L/R 与距离 ÷ 传播速度"],
      [2, "http", "HTTP 往返", "先数 DNS、握手和对象请求"],
      [3, "tcp", "TCP 序号与确认", "找下一个期待的字节"],
      [4, "addressing", "最长前缀与子网", "圈匹配位、对齐地址块"],
      [5, "routing", "最短路径填表", "记录已确定点、代价与前驱"],
      [6, "web-request", "跨层网页请求", "写清逐跳的 IP 与 MAC"],
      [7, "wifi", "802.11 竞争", "从侦听、退避写到确认"]
    ];
    main.innerHTML = `
      <section class="hero" aria-labelledby="welcome">
        <img class="hero-img" src="assets/network-hero.webp" alt="" width="1230" height="820" fetchpriority="high">
        <div class="hero-copy">
          <div class="hero-eyebrow">自顶向下方法 · 第 8 版</div>
          <h1 id="welcome">计算机网络<span>复习指南</span></h1>
          <p>先看每章要会什么，再跟例题推一遍。用随堂自测和章末练习检查哪些知识需要回看。</p>
          <div class="actions"><a class="button primary" href="${chapterUrl(resume?.id ?? 0)}">${resume ? "继续复习" : "开始复习"} <span aria-hidden="true">→</span></a>
          <a class="button secondary" href="quiz.html">进入题库</a></div>
        </div>
      </section>
      <div class="overview-stat" aria-label="复习资源概览">
        ${metrics.map(([icon, tone, value, label]) => `<div class="metric ${tone}"><span class="metric-icon" aria-hidden="true">${icon}</span><div><strong class="metric-value">${value}</strong><span class="metric-name">${label}</span></div></div>`).join("")}
      </div>
      <section class="exam-topics" aria-labelledby="exam-topics-title">
        <div class="section-title"><div><h2 id="exam-topics-title">考前重点</h2><p>从不会做的题型入手，直接回到对应讲解。</p></div>
        <a class="text-link" href="chapter.html?c=0#scope">期末范围 <span aria-hidden="true">→</span></a></div>
        <div class="exam-topics-grid">${examTopics.map(([id, topic, title, summary]) => `
          <a class="panel exam-topic" href="${topicUrl(id, topic)}"><strong>${title}</strong><small>${summary}</small></a>`).join("")}
          <a class="panel exam-topic exam-mock" href="quiz.html?mode=mock"><strong>期末模拟 <span aria-hidden="true">→</span></strong><small>概念、计算、图表与跨层分析</small></a></div>
      </section>
      <section id="chapters" aria-labelledby="chapters-title">
        <div class="section-title"><div><h2 id="chapters-title">章节目录</h2><p>从导论到无线网络，按课堂顺序复习。</p></div></div>
        <div class="chapter-grid">${N.chapters.slice(0, 8).map(item => `
          <a class="chapter-card ${item.tone}" href="${chapterUrl(item.id)}">
            <div class="chapter-card-head"><span class="card-icon" aria-hidden="true">${item.icon}</span><span class="chapter-marker">${chapterMark(item.id)}</span></div>
            <h3>${item.title}</h3><p>${item.summary}</p>
            <div class="card-foot"><span>${state.completed.includes(item.id) ? "✓ 已复习" : N.questions.filter(q => q.chapter === item.id).length + " 道练习"}</span><span aria-hidden="true">→</span></div>
          </a>`).join("")}</div>
      </section>
      <section class="home-more" aria-label="自测和拓展">
        <article class="panel"><h3>期末自测</h3><p>用计时模拟卷检查概念、计算、图表推演和跨层分析。交卷后对照解析与主观题给分点。</p><a class="button primary" href="quiz.html?mode=mock">打开模拟卷 <span aria-hidden="true">→</span></a></article>
        <article class="panel"><h3>教材拓展 · 网络安全</h3><p>从校验和走到认证、TLS 与 IPsec，理解一条已加密连接究竟保护了什么。</p><a class="button secondary" href="chapter.html?c=8">阅读第 8 章 <span aria-hidden="true">→</span></a></article>
      </section>${footer()}`;
  }

  function revealAnswer(prompt, answer, label = "核对答案") {
    return `<p>${prompt}</p><details class="answer-reveal"><summary>${label}</summary><p>${answer}</p></details>`;
  }

  function chapterPage() {
    const item = chapter;
    const lesson = N.lessons[item.id];
    state.last = item.id;
    save();
    document.title = `${item.title} · NetLab`;
    const core = lesson.sections.filter(topic => !topic.extension);
    const extensions = lesson.sections.filter(topic => topic.extension);
    const toc = [
      ...core.map(topic => [topic.id, topic.title]),
      ["glossary", "术语卡片"], ["summary", "本章小结"], ["practice", "章末练习"],
      ...extensions.map(topic => [topic.id, `${topic.number} 拓展`])
    ];
    const questions = N.questions.filter(q => q.chapter === item.id);
    const { title, situation, prompt, answer } = lesson.application;
    const { lab } = lesson;
    const labMarkup = `<section class="topic-lab" id="lab" aria-labelledby="lab-title">
      <h3 id="lab-title">交互实验 · ${lab.title}</h3><p class="experiment-task">${lab.task}</p>
      <div class="lab" id="lab-content"></div>
      <div class="experiment-check">${revealAnswer(...lab.check, "核对观察")}</div>
    </section>`;
    const topicMarkup = topic => `<section class="panel article learning-section" id="${topic.id}">
      <h2><span class="topic-number">${topic.number}</span>${topic.title}${topic.extension ? '<span class="pill violet">拓展</span>' : ""}</h2>
      <p class="topic-takeaway">${topic.takeaway}</p>
      <div class="article-body">${topic.body}</div>
      ${lab.topic === topic.id ? labMarkup : ""}
      <aside class="topic-check">
        <h3>随堂自测</h3>${revealAnswer(...topic.check)}
        <a class="button secondary topic-drill" href="${topicPracticeUrl(item.id, topic.id)}">做本节 ${topic.questions.length} 道练习 <span aria-hidden="true">→</span></a>
      </aside>
      <p class="topic-reference small muted">${topic.ref}</p>
    </section>`;
    const typeLinks = Object.entries(N.types).map(([key, label]) => {
      const count = questions.filter(q => q.type === key).length;
      return count ? `<a class="pill" href="quiz.html?c=${item.id}&type=${key}">${label} · ${count}</a>` : "";
    }).join("");
    const sourceLinks = Object.entries(N.kinds).map(([key, label]) =>
      questions.some(q => q.kind === key) ? `<a class="pill neutral" href="quiz.html?c=${item.id}&kind=${key}">${label}</a>` : ""
    ).join("");
    const homeworkLinks = item.homework ? `
      <div class="assignment-preview">
        <h3>课件指定作业</h3>
        ${item.required ? '<p class="small muted">带 * 的题号是本章课件标出的必做题。</p>' : ""}
        <div class="chip-row">${item.homework.map(number => `<a class="pill" href="quiz.html?c=${item.id}&q=b${item.id}-${number}">P${number}${item.required?.includes(number) ? "*" : ""}</a>`).join("")}</div>
        <p class="small">${sheetLink(item, item.assignmentPage)} ｜ <a href="sources.html#book-work-${item.id}">查看教材和作业索引</a></p>
      </div>` : "";
    main.innerHTML = `
      <header class="chapter-top ${item.tone}">
        <span class="chapter-marker">${chapterMark(item.id)} · ${item.english}</span>
        <h1>${item.title}</h1><p class="chapter-question">${lesson.question}</p>
        <p class="chapter-overview">${lesson.overview}</p>
        <section class="chapter-objectives" id="objectives" aria-labelledby="objectives-title">
          <h2 id="objectives-title">本章要会</h2>
          <ul>${lesson.objectives.map(([id, prompt]) => `<li><a href="#${id}">${prompt} <span aria-hidden="true">→</span></a></li>`).join("")}</ul>
        </section>
      </header>
      <nav class="local-nav" aria-label="章节快捷导航">
        <a href="#${core[0].id}">知识讲解</a><a href="#lab">交互实验</a><a href="#glossary">术语卡片</a><a href="#summary">本章小结</a><a href="#practice">章末练习</a>
        ${extensions.length ? `<a href="#${extensions[0].id}">课外拓展</a>` : ""}
      </nav>
      <div class="chapter-layout">
        <div class="chapter-flow">
          ${core.map(topicMarkup).join("")}
          <section class="panel article application-case" id="transfer">
            <div class="case-label">跨学科应用</div><h2>${title}</h2><p>${situation}</p>
            <div class="case-question">${revealAnswer(prompt, answer, "查看分析")}</div>
          </section>
          <section class="panel article" id="glossary">
            <h2>术语卡片</h2><p>先用一句话解释，再展开核对。</p>
            <div class="term-grid">${lesson.glossary.map(([term, meaning], index) => `<details class="term-card" id="term-${index}"><summary>${term}</summary><p>${meaning}</p></details>`).join("")}</div>
          </section>
          <section class="panel article" id="summary">
            <h2>本章小结</h2><ul class="recap-list">${lesson.recap.map(point => `<li>${point}</li>`).join("")}</ul>
          </section>
          <section class="panel article" id="practice">
            <h2>章末练习 <span class="pill">${questions.length} 道</span></h2>
            <div class="practice-preview">
              <div><h3>按知识点练习</h3><div class="chip-row">${lesson.sections.map(topic => `<a class="pill" href="${topicPracticeUrl(item.id, topic.id)}">${topic.title} · ${topic.questions.length}${topic.extension ? "（拓展）" : ""}</a>`).join("")}</div></div>
              <div><h3>按题型练习</h3><div class="chip-row">${typeLinks}</div></div>
              <div><h3>按出处练习</h3><div class="chip-row">${sourceLinks}</div></div>
            </div>
            <a class="button primary" href="quiz.html?c=${item.id}">做本章全部练习 <span aria-hidden="true">→</span></a>
            ${homeworkLinks}
          </section>
          ${extensions.map(topicMarkup).join("")}
          <nav class="chapter-step" aria-label="切换章节">
            ${item.id > 0 ? `<a class="button secondary" href="${chapterUrl(item.id - 1)}">← ${N.chapters[item.id - 1].title}</a>` : '<a class="button secondary" href="index.html">← 课程总览</a>'}
            ${item.id < 8 ? `<a class="button secondary" href="${chapterUrl(item.id + 1)}">${N.chapters[item.id + 1].title} →</a>` : '<a class="button secondary" href="quiz.html">进入题库 →</a>'}
          </nav>
        </div>
        <aside class="section-rail panel" aria-label="本章目录">
          <h2>本章目录</h2><ol>${toc.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join("")}</ol>
          <hr>${sheetLink(item)}<button class="button secondary" id="complete-chapter" type="button"></button>
        </aside>
      </div>${footer()}`;
    const complete = document.querySelector("#complete-chapter");
    const mobileComplete = complete.cloneNode();
    mobileComplete.id = "complete-chapter-mobile";
    mobileComplete.classList.add("mobile-complete");
    main.querySelector(".chapter-step").after(mobileComplete);
    function showCompletion() {
      const checked = state.completed.includes(item.id);
      for (const element of [complete, mobileComplete]) {
        element.textContent = checked ? "✓ 已复习 · 可撤销" : "标记本章已复习";
        element.setAttribute("aria-pressed", String(checked));
      }
    }
    function toggleCompletion() {
      state.completed = state.completed.includes(item.id) ? state.completed.filter(id => id !== item.id) : [...state.completed, item.id];
      save();
      showCompletion();
    }
    complete.addEventListener("click", toggleCompletion);
    mobileComplete.addEventListener("click", toggleCompletion);
    showCompletion();
    N.renderLab(document.querySelector("#lab-content"), item.id);
  }

  function sourcesPage() {
    const s = N.sources;
    const displayPdf = (file, number) => isLocal ? external(courseFile(file, number), file) : `<code>${escape(file)}</code>`;
    main.innerHTML = `
      <header class="page-heading"><h1>资料索引</h1><p>查教材原题、课件页码、原卷与作者配套资源。课件页码按本地 PDF 阅读器页序计数。</p></header>
      <div class="sources-list">
        <section aria-labelledby="book"><h2 id="book" class="section-title">教材、作业与实验</h2>
          <article class="panel source-item"><h3>《计算机网络：自顶向下方法》第 8 版</h3>
          <p>${displayPdf(s.bookName, 16)}</p><p>${external(s.publisher, "Pearson 教材页")} · ${external(s.syllabus, "第 8 版作者目录")} · ${external(s.companion, "作者配套课件")}</p></article>
          <article class="panel source-item"><h3>课后习题参考解答</h3><p>${external(s.answers, "食铁兽 / JackeyLea 第 8 版参考答案")} · ${external(s.exercises, "Kurose & Ross 交互题")} · ${external(s.traces, "Kurose & Ross Wireshark 实验")}</p><p>原题按教材各章末的 P 编号查找。题库的变式自带解析，第三方参考解答可作交叉核对。</p></article>
          <article id="project" class="panel source-item"><h3>课程大作业</h3><p>${displayPdf(s.projectName, 1)}</p><p>PDF 第 1–5 页为选题与要求。课程导论页汇总了可验证的项目指标。</p></article>
        </section>
        <section aria-labelledby="course-files"><h2 id="course-files" class="section-title">课程课件与指定题号</h2>
          ${N.chapters.slice(0, 8).map(item => `<article id="slides-${item.id}" class="panel source-item">
            <h3>${chapterMark(item.id)} · ${item.title}</h3>
            <p>${displayPdf(item.file, item.start)} · 共 ${item.pages} 页</p>
            <p>${N.lessons[item.id].sections.map(topic => `<a class="small" href="${topicUrl(item.id, topic.id)}">${escape(topic.title)}</a>`).join(" · ")}</p>
            ${item.homework ? `<p id="book-work-${item.id}" class="small"><strong>指定作业 · 课件 PDF 第 ${item.assignmentPage} 页</strong></p>
            <div class="chip-row">${item.homework.map(number => {
              const bookPage = N.bookPages?.[item.id]?.[number] ?? N.bookPages?.[item.id]?.start;
              return `<a class="pill" href="${isLocal && bookPage ? courseFile(s.bookName, bookPage) : `quiz.html?c=${item.id}&q=b${item.id}-${number}`}">${isLocal && bookPage ? "原题 " : ""}P${number}${item.required?.includes(number) ? "*" : ""}</a>`;
            }).join("")}</div>
            <p class="small">${external(s.answers + "#问题" + item.id, "本章参考解答")} · <a href="quiz.html?c=${item.id}&kind=book">本章作业变式</a></p>` : ""}
            </article>`).join("")}
        </section>
        <section aria-labelledby="past-exams"><h2 id="past-exams" class="section-title">历年题与参考答案</h2>
          <p class="muted">中大试卷来自公开的往年资料档案，涉及旧课程班级；本学期期末范围以导论课件为准。站内历年题按原卷标注后重新编写。</p>
          ${Object.values(N.exams).map(exam => `<article class="panel source-item"><h3>${exam.label}</h3><p>${exam.topics}</p>
            <p>${external(exam.url, "打开原卷")} · ${external(exam.answers, "参考答案")}</p></article>`).join("")}
          <p>${external(s.archive, "中大公开试卷目录")}</p>
        </section>
        <section aria-labelledby="standards"><h2 id="standards" class="section-title">协议规范</h2>
          <article class="panel source-item"><p>${s.standards.map(([label, url]) => external(url, label)).join(" · ")}</p></article>
        </section>
      </div>${footer()}`;
  }

  function scrollHash() {
    if (!location.hash) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView({ behavior: "instant" });
  }

  N.ui = { params, main, state, save, escape, sourceLine, chapterUrl, topicUrl, footer };
  shell();
  if (page === "home") home();
  if (page === "chapter") chapterPage();
  if (page === "sources") sourcesPage();
  if (page !== "quiz") requestAnimationFrame(scrollHash);
})();
