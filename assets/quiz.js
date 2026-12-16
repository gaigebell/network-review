(() => {
  "use strict";

  const N = NetReview;
  const { params, main, state, save, escape, sourceLine, chapterUrl, topicUrl, footer } = N.ui;
  const objectiveTypes = ["single", "multi", "judge", "fill", "calc"];
  const isObjective = q => objectiveTypes.includes(q.type);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const levels = ["基础", "核心", "提高"];
  const label = (dictionary, key) => dictionary[key] ?? "";
  const normalize = input => String(input).normalize("NFKC").replace(/\s+/g, "").toLowerCase();
  const questionById = new Map(N.questions.map(question => [question.id, question]));

  function evaluate(question, value) {
    if (question.type === "multi") {
      return value.length === question.answer.length && question.answer.every(index => value.includes(index));
    }
    if (question.type === "single" || question.type === "judge") return value === question.answer;
    if (question.type === "fill") return question.answer.some(answer => normalize(answer) === normalize(value));
    const candidate = normalize(value).replaceAll("−", "-");
    const unit = normalize(question.unit ?? "");
    const numeric = unit && candidate.endsWith(unit) ? candidate.slice(0, -unit.length) : candidate;
    const clean = /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(numeric) ? numeric.replaceAll(",", "") : numeric;
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(clean)) return false;
    const tolerance = question.tolerance ?? Math.max(1e-8, Math.abs(question.answer) * 1e-8);
    return Math.abs(Number(clean) - question.answer) <= tolerance + Number.EPSILON;
  }

  function hasAnswer(value) {
    return Array.isArray(value) ? value.length > 0 : typeof value === "string" ? value.trim().length > 0 : value !== undefined && value !== null;
  }

  function answerLabel(q, value) {
    if (q.type === "judge") return value ? "正确" : "错误";
    if (q.type === "multi") return value.map(index => `${letters[index]} · ${q.choices[index]}`).join("；");
    if (q.type === "single") return `${letters[value]} · ${q.choices[value]}`;
    if (q.type === "calc") return `${value} ${q.unit}`;
    if (q.type === "fill") return value[0];
    return "";
  }

  function fields(q, value, disabled = false) {
    const lock = disabled ? " disabled" : "";
    if (["single", "multi", "judge"].includes(q.type)) {
      const tag = q.type === "multi" ? "checkbox" : "radio";
      const choices = q.type === "judge" ? ["正确", "错误"] : q.choices;
      return `<fieldset${lock}><legend class="sr-only">${q.type === "multi" ? "选择所有正确选项" : "选择一个答案"}</legend>
        ${choices.map((choice, index) => {
          const code = q.type === "judge" ? index === 0 : index;
          const checked = q.type === "multi" ? value?.includes(code) : value === code;
          return `<label class="option"><input type="${tag}" name="entry" value="${code}"${checked ? " checked" : ""}>
            ${q.type === "judge" ? "" : `<span class="letter" aria-hidden="true">${letters[index]}</span>`}<span>${escape(choice)}</span></label>`;
        }).join("")}</fieldset>`;
    }
    if (["fill", "calc"].includes(q.type)) {
      return `<div class="entry-line"><label class="sr-only" for="entry">答案</label>
        <input class="entry" id="entry" name="entry" type="text"${q.type === "calc" ? ' inputmode="decimal"' : ""} autocomplete="off" maxlength="90"
          placeholder="${escape(q.hint ?? "输入数值")}" value="${escape(value)}"${lock}>
        ${q.unit ? `<span class="muted small">${escape(q.unit)}</span>` : ""}</div>`;
    }
    return `<label class="sr-only" for="entry">填写作答过程</label>
      <textarea class="written" id="entry" name="entry" rows="4" maxlength="5000" placeholder="可写下推算过程、答题要点或图的文字版。"${lock}>${escape(value)}</textarea>`;
  }

  function readValue(form, q) {
    const data = new FormData(form);
    if (q.type === "multi") return data.getAll("entry").map(Number);
    if (q.type === "single" || q.type === "judge") {
      const value = data.get("entry");
      if (value === null) return null;
      return q.type === "single" ? Number(value) : value === "true";
    }
    return String(data.get("entry") ?? "").trim();
  }

  function chips(q, points) {
    return `<div class="chip-row"><a class="pill" href="${chapterUrl(q.chapter)}">第 ${q.chapter} 章</a>
      <span class="pill neutral">${N.types[q.type]}</span><span class="pill neutral">${N.kinds[q.kind]}</span>
      ${points ? `<span class="pill">${points} 分</span>` : `<span class="pill neutral">${q.level}</span>`}
      ${q.extension ? '<span class="pill violet">拓展</span>' : ""}</div>`;
  }

  function explanation(q, open = false) {
    return `<details class="explanation"${open ? " open" : ""}><summary>${isObjective(q) ? "答案与解析" : "参考答案与给分要点"}</summary><div class="explanation-content">
      ${isObjective(q) ? `<p><strong>参考答案</strong> ${escape(answerLabel(q, q.answer))}</p>` : ""}
      ${q.explanation}</div></details>`;
  }

  function lessonLink(q) {
    const topic = N.questionTopics.get(q.id);
    return `<p class="question-lesson"><a class="text-link" href="${topicUrl(q.chapter, topic.id)}">回看讲解 · ${escape(topic.title)} <span aria-hidden="true">→</span></a></p>`;
  }

  function panels() {
    return '<div class="quiz-layout"><div id="question-slot"></div><aside class="quiz-map panel" id="question-map" aria-label="题号导航"></aside></div>';
  }

  function pager(index, length) {
    return `<div class="quiz-page-buttons">
      <button type="button" class="button secondary" data-move="-1"${index === 0 ? " disabled" : ""}>← 上一题</button>
      <button type="button" class="button secondary" data-move="1"${index === length - 1 ? " disabled" : ""}>下一题 →</button></div>`;
  }

  function navigation(map, items, index, statusFor, countLabel, extra = "") {
    const scroll = map.querySelector(".quiz-map-grid")?.scrollTop ?? 0;
    const expanded = map.querySelector("details")?.open ?? true;
    map.innerHTML = `<details${expanded ? " open" : ""}><summary>题号 · ${items.length} 题</summary>
      <p class="small muted">${countLabel}</p>
      <div class="quiz-map-grid">${items.map((q, i) => {
        const status = statusFor(q);
        const text = { correct: "，已掌握", incorrect: "，待复习", answered: "，已答", pending: "，待自评" }[status] ?? "";
        return `<button type="button" class="quiz-number ${status}" data-jump="${i}" aria-label="第 ${i + 1} 题${text}"${i === index ? ' aria-current="true"' : ""}>${i + 1}</button>`;
      }).join("")}</div></details>${extra}`;
    const grid = map.querySelector(".quiz-map-grid");
    grid.scrollTop = scroll;
    const active = grid.querySelector("[aria-current=true]");
    if (active) {
      const item = active.getBoundingClientRect();
      const view = grid.getBoundingClientRect();
      if (item.top < view.top || item.bottom > view.bottom) grid.scrollTop += item.top - view.top - grid.clientHeight / 2;
    }
  }

  function message(node, content, mood = "neutral") {
    node.hidden = !content;
    node.className = `feedback ${mood}`;
    node.textContent = content;
  }

  const options = (choices, selected) => choices.map(([value, text]) =>
    `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(text)}</option>`
  ).join("");
  const choose = (name, caption, choices, selected) =>
    `<label class="filter-label">${caption}<select name="${name}">${options(choices, selected)}</select></label>`;

  function practice() {
    const missed = params.get("mode") === "missed";
    const direct = questionById.get(params.get("q"));
    const drafts = new Map();
    main.innerHTML = `
      <header class="page-heading"><h1>${missed ? "错题回顾" : "题库练习"}</h1>
      <p>${missed ? "重做上次答错或自评待加强的题目。再次答对即可从错题中移除。" : "从知识点、题型或出处选题。答题后可核对解析并回到对应一节。"}</p>
      <div class="actions">${missed ? '<a class="button secondary" href="quiz.html">返回全部题库</a>' : '<a class="button primary" href="quiz.html?mode=mock">开始期末模拟 →</a><a class="button secondary" href="quiz.html?mode=missed">查看错题</a>'}</div></header>
      <form class="quiz-filters panel" id="quiz-filters">
        ${choose("c", "章节", [["", "全部章节"], ...N.chapters.map(ch => [String(ch.id), `第 ${ch.id} 章 · ${ch.title}`])], params.get("c") ?? (direct ? String(direct.chapter) : ""))}
        ${choose("topic", "知识点", [], "")}
        ${choose("type", "题型", [["", "全部题型"], ...Object.entries(N.types)], params.get("type") ?? "")}
        ${choose("kind", "出处", [["", "全部来源"], ...Object.entries(N.kinds)], params.get("kind") ?? "")}
        ${choose("level", "难度", [["", "全部难度"], ...levels.map(level => [level, level])], params.get("level") ?? "")}
        <div class="actions"><button type="button" class="button secondary" id="quiz-clear">清除筛选</button><span class="small muted" id="quiz-count" role="status"></span></div>
      </form>${panels()}${footer()}`;
    const slot = document.querySelector("#question-slot");
    const map = document.querySelector("#question-map");
    const filter = document.querySelector("#quiz-filters");
    const count = document.querySelector("#quiz-count");
    const chapterSelect = filter.elements.namedItem("c");
    const topicSelect = filter.elements.namedItem("topic");
    const selectedLesson = () => chapterSelect.value === "" ? null : N.lessons[Number(chapterSelect.value)];
    let pool = [];
    let index = 0;

    function refreshTopics(selected = "") {
      const sections = selectedLesson()?.sections ?? [];
      topicSelect.disabled = sections.length === 0;
      const fallback = sections.length ? "全部知识点" : "先选章节";
      const choices = [["", fallback], ...sections.map(topic => [topic.id, `${topic.number} ${topic.title}`])];
      topicSelect.innerHTML = options(choices, selected);
    }

    function route(q) {
      const url = new URL(location.href);
      for (const { name, value, disabled } of filter.querySelectorAll("select")) {
        if (value && !disabled) url.searchParams.set(name, value);
        else url.searchParams.delete(name);
      }
      if (q) url.searchParams.set("q", q.id);
      else url.searchParams.delete("q");
      try { history.replaceState(null, "", url); } catch { /* Some file viewers limit history changes. */ }
    }

    function refreshMap() {
      const correct = pool.filter(q => state.answers[q.id]?.status === "correct").length;
      const pending = pool.filter(q => state.answers[q.id]?.status === "pending").length;
      const wrong = pool.filter(q => state.answers[q.id]?.status === "incorrect").length;
      count.textContent = missed ? `本组 ${pool.length} 题 · 待复习 ${wrong} 题` : `${pool.length} 道匹配题目`;
      if (!pool.length) {
        map.hidden = true;
        return;
      }
      map.hidden = false;
      navigation(map, pool, index, q => state.answers[q.id]?.status ?? "", `已掌握 ${correct} · 待自评 ${pending} · 待复习 ${wrong}`);
    }

    function filterQuestions(prefer = "") {
      const f = new FormData(filter);
      const lesson = selectedLesson();
      const selectedTopics = lesson?.sections.filter(topic => !topicSelect.value || topic.id === topicSelect.value);
      const candidates = selectedTopics ? selectedTopics.flatMap(topic => topic.questions.map(id => questionById.get(id))) : N.questions;
      pool = candidates.filter(q => (!missed || state.answers[q.id]?.status === "incorrect") &&
        (!f.get("type") || q.type === f.get("type")) &&
        (!f.get("kind") || q.kind === f.get("kind")) && (!f.get("level") || q.level === f.get("level")));
      index = Math.max(0, pool.findIndex(q => q.id === prefer));
      render();
    }

    function render(focus = false) {
      const q = pool[index];
      refreshMap();
      route(q);
      if (!q) {
        slot.innerHTML = `<div class="panel empty"><h2>${missed ? "没有需要重做的题目" : "没有符合筛选条件的题目"}</h2>
          <p>${missed ? "可清除筛选，或去题库继续做题。" : "可以清除筛选，再尝试组合章节和题型。"}</p></div>`;
        return;
      }
      const record = state.answers[q.id];
      const previousValue = drafts.has(q.id) ? drafts.get(q.id) : record?.value;
      slot.innerHTML = `<article class="panel quiz-card">
        ${chips(q)}<h2 tabindex="-1">第 ${index + 1} 题 · ${q.title}</h2><div class="question-prompt">${q.prompt}</div>
        <form class="question-form" novalidate>${fields(q, previousValue)}
          <div class="actions" style="margin-top:10px">
            <button class="button primary" type="submit">${isObjective(q) ? "检查答案" : "保存作答并看解析"}</button>
          </div>
          <p class="feedback" role="status" hidden></p>
        </form>${explanation(q)}
        ${isObjective(q) ? "" : `<div class="actions self-actions" hidden style="margin-top:10px">
          <button type="button" class="button primary" data-self="correct">已掌握</button><button type="button" class="button secondary" data-self="incorrect">加入错题</button></div>`}
        ${lessonLink(q)}<p class="question-source muted">${sourceLine(q)}</p>${pager(index, pool.length)}
      </article>`;
      const form = slot.querySelector("form");
      const feedback = form.querySelector(".feedback");
      const details = slot.querySelector("details");
      const selfActions = slot.querySelector(".self-actions");
      function reveal() {
        details.open = true;
        if (selfActions) selfActions.hidden = false;
      }
      function apply(status, value) {
        state.answers[q.id] = { value, status };
        save();
        refreshMap();
      }
      if (record?.status === "correct") message(feedback, "上次已掌握。可修改答案再检查。", "correct");
      if (record?.status === "incorrect") message(feedback, "上次待复习。可改答后重新检查。", "incorrect");
      if (record?.status === "pending") message(feedback, "已保存，等待对照解析自评。");
      form.addEventListener("input", () => {
        drafts.set(q.id, readValue(form, q));
        if (!feedback.hidden) message(feedback, "");
      });
      form.addEventListener("submit", event => {
        event.preventDefault();
        const value = readValue(form, q);
        if (!hasAnswer(value)) {
          message(feedback, "先填入答案，或者打开解析对照。");
          return;
        }
        reveal();
        if (!isObjective(q)) {
          apply("pending", value);
          message(feedback, "作答已保存。对照参考要点后标记掌握情况。");
          return;
        }
        const correct = evaluate(q, value);
        apply(correct ? "correct" : "incorrect", value);
        message(feedback, correct ? "回答正确。" : "这次未答对，已加入错题。", correct ? "correct" : "incorrect");
      });
      details.addEventListener("toggle", () => { if (selfActions && details.open) selfActions.hidden = false; });
      selfActions?.addEventListener("click", event => {
        const target = event.target.closest("[data-self]");
        if (!target) return;
        const status = target.dataset.self;
        apply(status, readValue(form, q));
        message(feedback, status === "correct" ? "已标记掌握。" : "已加入错题回顾。", status);
      });
      if (focus) slot.querySelector("h2").focus();
    }

    function move(event, attribute) {
      const button = event.target.closest(`[data-${attribute}]`);
      if (!button) return;
      index = attribute === "jump" ? Number(button.dataset.jump) : index + Number(button.dataset.move);
      index = Math.max(0, Math.min(index, pool.length - 1));
      render(true);
    }

    map.addEventListener("click", event => move(event, "jump"));
    slot.addEventListener("click", event => move(event, "move"));
    filter.addEventListener("submit", event => event.preventDefault());
    filter.addEventListener("change", event => {
      if (event.target === chapterSelect) refreshTopics();
      filterQuestions(pool[index]?.id);
    });
    filter.querySelector("#quiz-clear").addEventListener("click", () => {
      for (const select of filter.querySelectorAll("select")) select.value = "";
      refreshTopics();
      filterQuestions();
    });
    refreshTopics(params.get("topic") ?? "");
    filterQuestions(direct?.id);
  }

  function mock() {
    const exam = N.mock;
    const items = exam.sheet.map(([id, points]) => ({ ...questionById.get(id), points }));
    const privateState = () => state.mock;
    const active = () => privateState() && !privateState().submittedAt;
    let index = 0;
    let tick;
    main.innerHTML = `
      <header class="page-heading"><span class="chapter-marker">闭卷练习 · 第 1 章至 §7.3</span>
      <h1>${exam.title}</h1><p>${items.length} 题 · 100 分 · ${exam.minutes} 分钟。交卷后查看客观题得分，再按参考要点自评主观题。</p></header>
      <div id="mock-summary"></div>${panels()}${footer()}`;
    const info = document.querySelector("#mock-summary");
    const slot = document.querySelector("#question-slot");
    const map = document.querySelector("#question-map");
    const clock = () => document.querySelector(".mock-timer");
    const clearTick = () => { if (tick) clearInterval(tick); tick = null; };
    function answered(question) {
      return hasAnswer(privateState()?.answers[question.id]);
    }

    function score(q) {
      if (isObjective(q)) return answered(q) && evaluate(q, privateState().answers[q.id]) ? q.points : 0;
      return privateState().grades[q.id];
    }

    function savePractice(q, value, status) {
      state.answers[q.id] = { value, status };
    }

    function showReport() {
      const auto = items.filter(isObjective);
      const subjective = items.filter(q => !isObjective(q));
      const autoScore = auto.reduce((sum, q) => sum + score(q), 0);
      const given = subjective.filter(q => score(q) !== undefined);
      const subjectiveScore = given.reduce((sum, q) => sum + score(q), 0);
      info.innerHTML = `<section class="panel mock-summary" aria-label="模拟卷成绩">
        <h2>交卷完成</h2><p>客观题 <strong>${autoScore} / ${auto.reduce((sum, q) => sum + q.points, 0)}</strong> 分。
        主观题已评 ${given.length} / ${subjective.length}，当前自评 ${subjectiveScore} 分。</p>
        <p><strong>${given.length === subjective.length ? "总分" : "已计入分数"} ${autoScore + subjectiveScore} / 100</strong> · 作答 ${items.filter(answered).length} / ${items.length} 题</p>
        <div class="actions"><button type="button" class="button secondary" data-start>重新开卷</button><a class="button secondary" href="quiz.html?mode=missed">重做错题</a></div>
      </section>`;
    }

    function drawMap() {
      const current = privateState();
      const marker = q => {
        if (active()) return answered(q) ? "answered" : "";
        if (!current) return "";
        const value = score(q);
        return value === undefined ? "pending" : value >= q.points ? "correct" : "incorrect";
      };
      navigation(map, items, index, marker, `已作答 ${items.filter(answered).length} / ${items.length} 道`,
        active() ? '<button type="button" class="button primary" data-submit>交卷并查看成绩</button>' : "");
    }

    function fillTimer() {
      if (!active()) return;
      const remaining = Math.max(0, Math.ceil((privateState().end - Date.now()) / 1000));
      if (clock()) clock().textContent = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
      if (remaining <= 0) submit(true);
    }

    function intro() {
      const groups = items.reduce((result, q) => {
        result[q.type] = (result[q.type] ?? 0) + 1;
        return result;
      }, {});
      slot.innerHTML = `<section class="panel quiz-card"><h2>试卷题型</h2>
        <div class="chip-row" style="margin-top:12px">${Object.entries(groups).map(([kind, count]) => `<span class="pill">${label(N.types, kind)} · ${count}</span>`).join("")}</div>
        <p class="muted small" style="margin:12px 0">开始后计时，刷新页面可以继续。120 分钟与题型组合是站内模拟设置。</p>
        <button type="button" class="button primary" data-start>开始计时</button></section>`;
      map.hidden = true;
      info.innerHTML = "";
    }

    function render(focus = false) {
      clearTick();
      const current = privateState();
      if (!current) { intro(); return; }
      map.hidden = false;
      if (!active()) showReport();
      else if (!clock()) {
        info.innerHTML = `<section class="panel mock-summary" aria-label="答题计时"><p class="mock-timer" aria-label="距离结束的剩余时间"></p>
          <p class="small muted">答案自动保存。时间结束时自动交卷。</p></section>`;
      }
      const q = items[index];
      const subjective = !isObjective(q);
      const points = !active() ? score(q) : undefined;
      const result = points === undefined ? "待自评" : `${isObjective(q) ? "得分" : "自评"} ${points} / ${q.points} 分`;
      slot.innerHTML = `<article class="panel quiz-card">
        ${chips(q, q.points)}<h2 tabindex="-1">第 ${index + 1} 题 · ${q.title}</h2><div class="question-prompt">${q.prompt}</div>
        <form class="question-form" id="mock-answer">${fields(q, current.answers[q.id], !active())}</form>
        ${active() ? "" : `<p class="feedback ${points === undefined ? "neutral" : points === q.points ? "correct" : "incorrect"}">${result}${answered(q) ? "" : " · 未作答"}</p>
          ${explanation(q, true)}${lessonLink(q)}<p class="question-source muted">${sourceLine(q)}</p>
          ${subjective ? `<form id="mock-grade" class="mock-score-form" style="margin-top:10px">
            <label class="filter-label">本题自评（满分 ${q.points}）<input class="entry" name="points" type="number" min="0" max="${q.points}" step="1" required value="${points ?? ""}"></label>
            <button type="submit" class="button primary">保存得分</button>
          </form>` : ""}`}
        ${pager(index, items.length)}
      </article>`;
      if (active()) {
        const form = slot.querySelector("#mock-answer");
        form.addEventListener("submit", event => event.preventDefault());
        form.addEventListener("input", () => {
          if (!active()) return;
          if (Date.now() >= current.end) { submit(true); return; }
          const value = readValue(form, q);
          if (hasAnswer(value)) current.answers[q.id] = value;
          else delete current.answers[q.id];
          save(false);
          drawMap();
        });
        tick = setInterval(fillTimer, 500);
      }
      drawMap();
      if (focus) slot.querySelector("h2").focus();
      fillTimer();
    }

    function start() {
      if (privateState()?.submittedAt && !window.confirm("开始新一轮会替换本次模拟成绩。要继续吗？")) return;
      index = 0;
      const startTime = Date.now();
      state.mock = { start: startTime, end: startTime + exam.minutes * 60_000, answers: {}, grades: {}, submittedAt: null };
      save();
      render(true);
    }

    function submit(expired) {
      if (!active()) return;
      const nowAnswered = items.filter(answered).length;
      if (!expired && !window.confirm(`已答 ${nowAnswered} / ${items.length} 题，确定交卷？`)) return;
      privateState().submittedAt = Date.now();
      for (const q of items.filter(isObjective)) {
        if (answered(q)) savePractice(q, privateState().answers[q.id], score(q) === q.points ? "correct" : "incorrect");
      }
      save();
      render(true);
    }

    main.addEventListener("click", event => {
      if (event.target.closest("[data-start]")) { start(); return; }
      if (event.target.closest("[data-submit]")) { submit(false); return; }
      const jump = event.target.closest("[data-jump]");
      const move = event.target.closest("[data-move]");
      if (!jump && !move) return;
      const next = jump ? Number(jump.dataset.jump) : index + Number(move.dataset.move);
      index = Math.max(0, Math.min(next, items.length - 1));
      render(true);
    });
    slot.addEventListener("submit", event => {
      if (event.target.id !== "mock-grade") return;
      event.preventDefault();
      const q = items[index];
      const value = Number(new FormData(event.target).get("points"));
      if (!Number.isInteger(value) || value < 0 || value > q.points) return;
      privateState().grades[q.id] = value;
      savePractice(q, privateState().answers[q.id] ?? "", value === q.points ? "correct" : "incorrect");
      save();
      render(true);
    });
    render();
  }

  if (params.get("mode") === "mock") mock();
  else practice();
})();
