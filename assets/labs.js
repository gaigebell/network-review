(() => {
  "use strict";

  const width = 768;
  const height = 300;
  const blue = "#2b59dc";
  const navy = "#162a4c";
  const muted = "#526987";
  const line = "#d6e1f4";
  const cyan = "#008e83";
  const red = "#c64757";
  const colors = [blue, "#7654c6", cyan, "#b4712c", "#32799d"];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const fmt = (number, digits = 2) => Number(number.toFixed(digits)).toLocaleString("zh-CN");
  const $ = (root, selector) => root.querySelector(selector);
  const button = (name, label, tone = "secondary") => `<button type="button" class="button ${tone}" data-action="${name}">${label}</button>`;
  const number = (id, label, value, min, max) => `<label>${label}<input id="${id}" type="number" value="${value}" min="${min}" max="${max}" required></label>`;
  const select = (id, label, options) => `<label>${label}<select id="${id}">${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select></label>`;
  const canvas = label => `<canvas class="lab-plot" width="${width}" height="${height}" role="img" aria-label="${label}">${label}。下面提供文字结果。</canvas>`;
  const output = '<output class="lab-readout" aria-live="polite"></output>';

  function lineTo(ctx, x1, y1, x2, y2, color = line, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function label(ctx, value, x, y, { color = navy, size = 16, align = "center", bold = false } = {}) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 700 : 500} ${size}px "Microsoft YaHei", "PingFang SC", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function pill(ctx, x, y, w, h, color, border = null, radius = 8) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(w, 1), h, radius);
    ctx.fillStyle = color;
    ctx.fill();
    if (border) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = border;
      ctx.stroke();
    }
  }

  function clear(ctx) {
    ctx.clearRect(0, 0, width, height);
  }

  function animate(draw, duration = 1500) {
    if (reducedMotion.matches) {
      draw(1);
      return () => {};
    }
    let frame;
    const begin = performance.now();
    const tick = now => {
      const fraction = Math.min(1, (now - begin) / duration);
      draw(fraction);
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }

  function resultTable(head, rows) {
    const tr = (tag, cells) => `<tr>${cells.map(cell => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
    return `<div class="table-wrap"><table><thead>${tr("th", head)}</thead><tbody>${rows.join("")}</tbody></table></div>`;
  }

  function layers(root) {
    const stack = [
      ["应用层", "HTTP", "请求路径与首部", "浏览器生成 HTTP 请求，由应用约定消息格式。"],
      ["运输层", "TCP", "源 / 目的端口", "TCP 利用端口将数据交给接收进程。序号指向字节，ACK 表明下一字节。"],
      ["网络层", "IPv4", "源 / 目的 IP", "路由器依目的 IP 查转发表，再选到下一跳的输出接口。"],
      ["链路层", "Ethernet", "本跳 MAC + FCS", "此帧只穿越当前链路，路由器到下一跳会用新的 MAC 首部。"],
      ["物理层", "光纤", "光信号或电信号", "物理层将比特转换成链路上传播的信号。"]
    ];
    root.innerHTML = `<p class="small">点击一层，观察一个 HTTP/1.1 请求所用的封装字段。</p>
      <div class="lab-steps">${stack.map(([name, protocol, field], i) => `<button class="flow-layer" type="button" data-layer="${i}" aria-pressed="false"><strong>${name}</strong><span>${protocol}</span><small>${field}</small></button>`).join("")}</div>
      <div class="lab-packet" aria-label="已封装的报文"></div>${output}`;
    const buttons = [...root.querySelectorAll("[data-layer]")];
    function show(i) {
      buttons.forEach((entry, index) => entry.setAttribute("aria-pressed", String(index === i)));
      const end = Math.min(i, 3);
      const header = ["HTTP 请求", "TCP 首部", "IP 首部", "链路首部"].slice(0, end + 1).reverse();
      $(root, ".lab-packet").innerHTML = `<div class="protocol-strip">${header.concat(end === 3 ? ["FCS"] : []).map(part => `<span>${part}</span>`).join("")}</div>`;
      $(root, "output").textContent = stack[i][3];
    }
    buttons.forEach((entry, index) => entry.addEventListener("click", () => show(index)));
    show(0);
  }

  function pipeline(root) {
    root.innerHTML = `<p class="small">两段链路、一个存储转发路由器。每段同距离，传播速度取 2×10⁸ m/s，忽略处理时延。</p>
      <div class="lab-controls">${number("size", "包长（B）", 1500, 64, 9000)}${number("first", "链路 1（Mb/s）", 6, 1, 100)}
      ${number("second", "链路 2（Mb/s）", 3, 1, 100)}${number("distance", "每段距离（km）", 120, 0, 2000)}
      ${select("packets", "分组数", [[3, "3"], [1, "1"], [2, "2"], [4, "4"], [5, "5"]])}
      ${button("go", "播放传输", "primary")}</div>
      ${canvas("两条链路按时间排列的分组发送进程，横向表示毫秒")}${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const controls = [...root.querySelectorAll("input, select")];
    let stop = () => {};

    function plot(play = false) {
      stop();
      if (!controls.every(input => input.checkValidity())) {
        $(root, "output").textContent = "输入超出范围，请改用输入框允许的数值。";
        clear(ctx);
        return;
      }
      const [size, first, second, distance, count] = controls.map(input => Number(input.value));
      const send1 = size * 8 / (first * 1000);
      const send2 = size * 8 / (second * 1000);
      const prop = distance / 200;
      const blocks = [];
      let available2 = 0;
      for (let i = 0; i < count; i++) {
        const entry1 = i * send1;
        const entry2 = Math.max(entry1 + send1 + prop, available2);
        blocks.push([entry1, entry2]);
        available2 = entry2 + send2;
      }
      const total = available2 + prop;
      const x = time => 122 + time / total * 591;
      const draw = fraction => {
        clear(ctx);
        for (let i = 0; i <= 4; i++) {
          const loc = x(total * i / 4);
          lineTo(ctx, loc, 60, loc, 222);
          label(ctx, fmt(total * i / 4), loc, 247, { size: 16, color: muted });
        }
        label(ctx, "时间（ms）", 424, 275, { color: muted });
        label(ctx, "主机 → 路由器", 108, 105, { size: 14, align: "right" });
        label(ctx, "路由器 → 主机", 108, 172, { size: 14, align: "right" });
        const t = total * fraction;
        blocks.forEach(([a, b], i) => {
          for (const [start, duration, y] of [[a, send1, 85], [b, send2, 152]]) {
            const w = x(start + duration) - x(start);
            pill(ctx, x(start), y, w, 39, "#edf2fc", "#d8e4fc");
            if (start < t) {
              const filled = x(Math.min(t, start + duration)) - x(start);
              pill(ctx, x(start), y, filled, 39, colors[i]);
              if (filled > 25) label(ctx, "P" + (i + 1), x(start) + filled / 2, y + 19, { color: "white", bold: true });
            }
          }
        });
        lineTo(ctx, x(t), 60, x(t), 215, navy, 2);
      };
      $(root, "output").textContent = `首包 ${fmt(send1 + send2 + 2 * prop)} ms 到达；全部 ${count} 包 ${fmt(total)} ms 到达。链路发送时间分别为 ${fmt(send1)}、${fmt(send2)} ms，每段传播 ${fmt(prop)} ms。`;
      if (play) stop = animate(draw, 2050);
      else draw(1);
    }
    controls.forEach(input => input.addEventListener("input", () => plot()));
    $(root, "[data-action=go]").addEventListener("click", () => plot(true));
    plot();
  }

  function http(root) {
    root.innerHTML = `<p class="small">忽略 TLS、传输和处理开销。先下载 HTML，才知道还要请求几个对象。并行选项最多 3 条连接，流水线为理想模型。</p>
      <div class="lab-controls">${select("http-mode", "连接方式", [["serial", "非持续 · 串行"], ["parallel", "非持续 · 3 路并行"], ["persistent", "持续 · 串行"], ["pipeline", "持续 · 理想流水线"]])}
      ${number("rtt", "HTTP RTT（ms）", 40, 1, 500)}${number("dns", "DNS 总时延（ms）", 25, 0, 500)}
      ${number("objects", "额外对象", 5, 0, 12)}${button("play", "播放时间线", "primary")}</div>
      ${canvas("DNS、主文档、额外对象的 HTTP 时间线")}${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const controls = [...root.querySelectorAll("select, input")];
    let stop = () => {};
    function plot(play = false) {
      stop();
      if (!controls.every(input => input.checkValidity())) {
        clear(ctx);
        $(root, "output").textContent = "请检查 RTT、DNS 时延和对象数量。";
        return;
      }
      const [mode, rawRTT, rawDNS, rawCount] = controls.map(input => input.value);
      const rtt = Number(rawRTT);
      const dns = Number(rawDNS);
      const count = Number(rawCount);
      const extra = { serial: 2 * count, parallel: 2 * Math.ceil(count / 3), persistent: count, pipeline: Number(count > 0) }[mode];
      const items = [[dns, "DNS", "#7654c6"], [rtt, "TCP 握手", blue], [rtt, "HTML 请求", "#417da7"], [extra * rtt, "额外对象", cyan]];
      const total = dns + (2 + extra) * rtt;
      const x = time => 52 + time / total * 662;
      const draw = progress => {
        clear(ctx);
        for (let i = 0; i <= 4; i++) {
          const t = i * total / 4;
          lineTo(ctx, x(t), 77, x(t), 166);
          label(ctx, fmt(t), x(t), 189, { size: 16, color: muted });
        }
        label(ctx, "时间（ms）", 389, 220, { color: muted });
        let start = 0;
        items.forEach(([duration, name, color], index) => {
          pill(ctx, 58 + index * 177, 260, 14, 14, color, null, 3);
          label(ctx, name, 78 + index * 177, 268, { align: "left", size: 15 });
          if (!duration) return;
          const available = Math.min(duration, Math.max(0, total * progress - start));
          pill(ctx, x(start), 105, x(start + duration) - x(start), 48, "#edf2fc");
          if (available > 0) pill(ctx, x(start), 105, x(start + available) - x(start), 48, color);
          start += duration;
        });
      };
      $(root, "output").textContent = `总时延 ${fmt(total)} ms = DNS ${dns} ms + HTML 阶段 2 RTT + 额外对象 ${extra} RTT。`;
      if (play) stop = animate(draw);
      else draw(1);
    }
    controls.forEach(control => control.addEventListener("input", () => plot()));
    $(root, "[data-action=play]").addEventListener("click", () => plot(true));
    plot();
  }

  function reno(root) {
    root.innerHTML = `<p class="small">以 RTT 为步长，以 MSS 为单位。第 8 轮末对比两种丢包反馈。图上使用快速恢复结束后的窗口。</p>
      <div class="lab-controls">${select("reno-event", "丢包事件", [["dups", "3 个重复 ACK"], ["timeout", "重传超时"], ["none", "无丢包"]])}
      ${button("next", "下一轮", "primary")}${button("all", "显示全部")}${button("reset", "回到首轮")}</div>
      ${canvas("TCP Reno 的拥塞窗口折线和对应阈值")}${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const chooseEvent = $(root, "select");
    let current = 0;
    const end = 14;
    function curve() {
      const steps = [{ window: 1, threshold: 8, note: "慢启动" }];
      for (let i = 1; i <= end; i++) {
        const last = steps.at(-1);
        const event = i === 8 ? chooseEvent.value : "none";
        const threshold = event !== "none" ? Math.max(2, Math.floor(last.window / 2)) : last.threshold;
        if (event === "dups") steps.push({ window: threshold, threshold, note: "三次重复 ACK，快速恢复后回到阈值" });
        else if (event === "timeout") steps.push({ window: 1, threshold, note: "超时，重进慢启动" });
        else if (last.window < threshold) steps.push({ window: Math.min(threshold, last.window * 2), threshold, note: "慢启动" });
        else steps.push({ window: last.window + 1, threshold, note: "拥塞避免" });
      }
      return steps;
    }
    function plot() {
      const steps = curve();
      const x = i => 65 + i * 47;
      const y = value => 243 - value * 10.9;
      clear(ctx);
      label(ctx, "cwnd（MSS）", 117, 27, { color: muted });
      label(ctx, "轮次（RTT）", 670, 279, { color: muted });
      for (let k = 0; k <= 20; k += 4) {
        lineTo(ctx, 65, y(k), 723, y(k));
        label(ctx, k, 50, y(k), { size: 14, color: muted });
      }
      for (let i = 0; i <= end; i += 2) label(ctx, i + 1, x(i), 257, { size: 14, color: muted });
      if (chooseEvent.value !== "none" && current >= 8) lineTo(ctx, x(8), 47, x(8), 244, "#efadb8", 2);
      steps.slice(0, current + 1).forEach((step, i) => {
        if (i > 0) {
          lineTo(ctx, x(i - 1), y(steps[i - 1].window), x(i), y(step.window), blue, 3);
          lineTo(ctx, x(i - 1), y(steps[i - 1].threshold), x(i), y(step.threshold), "#aa75b4", 1.4);
        }
        pill(ctx, x(i) - 4, y(step.window) - 4, 8, 8, i === current ? cyan : blue, null, 4);
      });
      const step = steps[current];
      $(root, "output").textContent = `第 ${current + 1} 轮 · cwnd=${step.window} MSS（蓝线），ssthresh=${step.threshold} MSS（紫线）。${step.note}。`;
      $(root, "[data-action=next]").disabled = current >= end;
    }
    chooseEvent.addEventListener("change", plot);
    $(root, "[data-action=next]").addEventListener("click", () => { current = Math.min(end, current + 1); plot(); });
    $(root, "[data-action=all]").addEventListener("click", () => { current = end; plot(); });
    $(root, "[data-action=reset]").addEventListener("click", () => { current = 0; plot(); });
    plot();
  }

  function prefix(root) {
    const routes = [
      ["10.24.45.0", 24, "以太口 3"], ["10.24.32.0", 19, "以太口 2"], ["10.24.0.0", 16, "以太口 1"],
      ["10.0.0.0", 8, "以太口 0"], ["0.0.0.0", 0, "默认出口"]
    ];
    const bits = address => address.split(".").map(x => Number(x).toString(2).padStart(8, "0")).join("");
    root.innerHTML = `<p class="small">输入一个 IPv4 地址。绿色行是所有匹配项中前缀最长的一行。</p>
      <div class="lab-controls"><label>目的 IPv4<input type="text" value="10.24.45.77" maxlength="21" spellcheck="false"></label>
      ${button("one", "试 .45.77")}${button("two", "试 .54.2")}${button("three", "试外部地址")}</div>
      <div class="bit-group" aria-hidden="true"></div><div class="lab-routing-table"></div>${output}`;
    const input = $(root, "input");
    function refresh() {
      const value = input.value.trim();
      const octets = value.split(".");
      const valid = octets.length === 4 && octets.every(x => /^\d{1,3}$/.test(x) && Number(x) < 256);
      const address = valid ? bits(value) : "";
      const matches = routes.map(([network, prefix, port]) => [prefix, port, address.startsWith(bits(network).slice(0, prefix)) && valid]);
      const chosen = matches.find(([, , match]) => match);
      $(root, ".bit-group").innerHTML = address.split("").map((bit, i) => `<span class="bit${i < chosen[0] ? " prefix" : ""}${i > 0 && i % 8 === 0 ? " bit-start" : ""}">${bit}</span>`).join("");
      $(root, ".lab-routing-table").innerHTML = resultTable(["规则", "输出", "匹配结果"], routes.map(([network, p, port], i) => `<tr${matches[i] === chosen ? ' class="match-row"' : ""}><td>${network}/${p}</td><td>${port}</td><td>${matches[i][2] ? (matches[i] === chosen ? "✓ 选中" : "匹配") : valid ? "不匹配" : "—"}</td></tr>`));
      $(root, "output").textContent = chosen ? `${value} 匹配 ${matches.filter(row => row[2]).length} 条规则。最长 /${chosen[0]} → ${chosen[1]}。` : "请输入四个 0–255 的整数，以点号分隔。";
      $(root, "output").classList.toggle("error-text", !valid);
      input.setAttribute("aria-invalid", String(!valid));
    }
    input.addEventListener("input", refresh);
    for (const [name, address] of [["one", "10.24.45.77"], ["two", "10.24.54.2"], ["three", "192.0.2.15"]]) {
      $(root, `[data-action=${name}]`).addEventListener("click", () => { input.value = address; refresh(); });
    }
    refresh();
  }

  function shortestPaths(nodes, edges, source) {
    const distance = Object.fromEntries(nodes.map(node => [node, node === source ? 0 : Infinity]));
    const previous = {};
    const fixed = [];
    const log = [];
    while (fixed.length < nodes.length) {
      const current = nodes.filter(node => !fixed.includes(node)).reduce((best, node) => distance[node] < distance[best] ? node : best);
      if (!Number.isFinite(distance[current])) break;
      fixed.push(current);
      for (const [a, b, weight] of edges) {
        const next = a === current ? b : b === current ? a : null;
        if (next === null || fixed.includes(next)) continue;
        const trial = distance[current] + weight;
        if (trial < distance[next]) {
          distance[next] = trial;
          previous[next] = current;
        }
      }
      log.push({ current, fixed: [...fixed], distance: { ...distance }, previous: { ...previous } });
    }
    return log;
  }

  function dijkstra(root) {
    root.innerHTML = `<p class="small">从 A 出发，逐轮固定最便宜的候选点。调整 C–D 权重，观察前驱和下一跳是否改变。代价相同按字母顺序。</p>
      <div class="lab-controls"><label>C–D 代价<input type="range" min="1" max="12" value="8"></label>
      ${button("next", "固定下一点", "primary")}${button("all", "显示结果")}${button("reset", "重置步骤")}</div>
      ${canvas("六个路由器及链路代价，蓝色表示已确定的路径树")}<div class="lab-routing-table"></div>${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const pos = { A: [80, 150], B: [235, 58], C: [235, 240], D: [485, 64], E: [485, 231], F: [681, 148] };
    const nodes = Object.keys(pos);
    const slider = $(root, "input");
    let step = 0;
    function plot() {
      const cd = Number(slider.value);
      const edges = [["A", "B", 4], ["A", "C", 2], ["B", "C", 1], ["B", "D", 5], ["C", "D", cd], ["C", "E", 10], ["D", "E", 2], ["D", "F", 6], ["E", "F", 3]];
      const frame = shortestPaths(nodes, edges, "A")[step];
      clear(ctx);
      for (const [a, b, weight] of edges) {
        const [x1, y1] = pos[a];
        const [x2, y2] = pos[b];
        const fixed = frame.fixed.includes(a) && frame.fixed.includes(b) && (frame.previous[a] === b || frame.previous[b] === a);
        lineTo(ctx, x1, y1, x2, y2, fixed ? blue : "#aebeda", fixed ? 4 : 2);
        const x = (x1 + x2) / 2;
        const y = (y1 + y2) / 2;
        pill(ctx, x - 17, y - 12, 34, 25, a === "C" && b === "D" ? "#efe9ff" : "#f4f7fc", line);
        label(ctx, weight, x, y + 1, { size: 16 });
      }
      for (const node of nodes) {
        const [x, y] = pos[node];
        const fixed = frame.fixed.includes(node);
        pill(ctx, x - 21, y - 21, 42, 42, node === frame.current ? cyan : fixed ? blue : "#edf3ff", "#b6c7ec", 21);
        label(ctx, node, x, y, { bold: true, size: 21, color: fixed ? "white" : navy });
      }
      function hop(node) {
        if (node === "A" || !frame.fixed.includes(node)) return "—";
        let first = node;
        while (frame.previous[first] !== "A") first = frame.previous[first];
        return first;
      }
      $(root, ".lab-routing-table").innerHTML = resultTable(["目的", "当前代价", "前驱", "已确定下一跳"],
        nodes.map(node => `<tr${node === frame.current ? ' class="match-row"' : ""}><td>${node}</td><td>${Number.isFinite(frame.distance[node]) ? frame.distance[node] : "∞"}</td><td>${frame.previous[node] ?? "—"}</td><td>${hop(node)}</td></tr>`));
      $(root, "output").textContent = `已确定 {${frame.fixed.join("、")}}。本轮固定 ${frame.current}，C–D 代价 ${cd}。`;
      $(root, "[data-action=next]").disabled = step === nodes.length - 1;
    }
    slider.addEventListener("input", () => { step = 0; plot(); });
    $(root, "[data-action=next]").addEventListener("click", () => { step = Math.min(nodes.length - 1, step + 1); plot(); });
    $(root, "[data-action=all]").addEventListener("click", () => { step = nodes.length - 1; plot(); });
    $(root, "[data-action=reset]").addEventListener("click", () => { step = 0; plot(); });
    plot();
  }

  function switching(root) {
    const hosts = ["A", "B", "C", "D"];
    root.innerHTML = `<p class="small">交换机初始表为空。先发 A→D，再发 D→A；观察第二帧为什么只走一个端口。</p>
      <div class="lab-controls">${select("src", "源 MAC", hosts.map(host => [host, host]))}
      ${select("dst", "目的 MAC", ["D", "A", "B", "C", "*"].map(host => [host, host === "*" ? "广播" : host]))}
      ${button("send", "发送帧", "primary")}${button("clear", "清空交换表")}</div>
      ${canvas("四台主机与一台交换机。亮线显示收到或转发帧的链路")}<div class="lab-routing-table"></div>${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const positions = [[130, 65], [130, 236], [640, 65], [640, 236]];
    const center = [384, 150];
    const macs = new Map();
    let stop = () => {};
    function draw(source = -1, exits = [], t = 1) {
      clear(ctx);
      positions.forEach(([x, y], index) => {
        const color = index === source ? cyan : exits.includes(index) ? blue : "#bccce7";
        lineTo(ctx, x, y, ...center, color, index === source || exits.includes(index) ? 4 : 2);
        const packet = index === source ? Math.min(t * 2, 1) : exits.includes(index) ? Math.max(0, (1 - t) * 2) : -1;
        if (packet > 0 && packet < 1) {
          pill(ctx, x + (center[0] - x) * packet - 6, y + (center[1] - y) * packet - 6, 12, 12, color, null, 3);
        }
        pill(ctx, x - 27, y - 23, 54, 46, index === source ? "#daf8ef" : "#eaf0ff", color);
        label(ctx, hosts[index], x, y, { size: 22, bold: true });
        label(ctx, `端口 ${index + 1}`, x, y + 36, { size: 13, color: muted });
      });
      pill(ctx, center[0] - 62, center[1] - 24, 124, 48, navy);
      label(ctx, "交换机", ...center, { color: "white", size: 17 });
    }
    function updateTable() {
      $(root, ".lab-routing-table").innerHTML = resultTable(["已学习源 MAC", "入端口"],
        macs.size ? [...macs].map(([src, port]) => `<tr><td>${src}</td><td>${port + 1}</td></tr>`) : ['<tr><td colspan="2">交换表为空</td></tr>']);
    }
    $(root, "[data-action=send]").addEventListener("click", () => {
      const from = $(root, "#src").value;
      const to = $(root, "#dst").value;
      if (from === to) {
        $(root, "output").textContent = "请为这次实验选择不同的源与目的主机。";
        return;
      }
      const incoming = hosts.indexOf(from);
      macs.set(from, incoming);
      const dest = macs.get(to);
      const exits = dest === undefined ? hosts.map((_, index) => index).filter(index => index !== incoming) : [dest];
      updateTable();
      $(root, "output").textContent = `从端口 ${incoming + 1} 学到 ${from}。${to === "*" ? "广播帧" : dest === undefined ? "目的未知，泛洪" : "目的已知，单播"} → 端口 ${exits.map(port => port + 1).join("、")}。`;
      stop();
      stop = animate(progress => draw(incoming, exits, progress), 1100);
    });
    $(root, "[data-action=clear]").addEventListener("click", () => {
      stop(); macs.clear(); draw(); updateTable();
      $(root, "output").textContent = "已清空交换表。";
    });
    draw();
    updateTable();
    $(root, "output").textContent = "等待发送第一帧。";
  }

  function wireless(root) {
    root.innerHTML = `<p class="small">A 与 C 互相听不到，但都能与 AP 通信。切换竞争条件观察碰撞位置和预约效果。</p>
      <div class="lab-controls">${select("wifi-mode", "发送条件", [["data", "不开 RTS/CTS · 同时发送"], ["reserve", "开 RTS/CTS · A 先预约"], ["rts", "开 RTS/CTS · 同时发 RTS"]])}
      ${button("play", "播放争用", "primary")}</div>
      ${canvas("两个隐藏终端、一个 AP 与发送信号示意图")}${output}`;
    const ctx = $(root, "canvas").getContext("2d");
    const options = {
      data: "两个长 DATA 在 AP 重叠。没有收到 ACK 后，两端各自退避再尝试。",
      reserve: "A 的 RTS 成功。AP 回 CTS 后，C 听到 CTS 并设置 NAV。A 随后发 DATA，AP 回 ACK。",
      rts: "两个短 RTS 仍然会碰撞。失败在发送长 DATA 前发生，两端随后退避。"
    };
    let stop = () => {};
    const mode = $(root, "select");
    function draw(progress) {
      const choice = mode.value;
      clear(ctx);
      lineTo(ctx, 128, 145, 640, 145, "#c8d7ed", 3);
      const reserve = choice === "reserve";
      const error = !reserve;
      const stage = Math.min(3, Math.floor(progress * 4));
      const partial = progress === 1 ? 1 : (progress * 4) % 1;
      if (error || stage === 0 || stage === 2) lineTo(ctx, 128, 145, 384, 145, blue, 4);
      if (error || stage === 1) lineTo(ctx, 640, 145, 384, 145, "#7654c6", 4);
      if (!error && stage !== 0 && stage !== 2) lineTo(ctx, 128, 145, 384, 145, cyan, 4);
      const move = (start, end, text, color, part) => {
        const x = start + (end - start) * part;
        pill(ctx, x - 29, 111, 58, 25, color);
        label(ctx, text, x, 124, { size: 13, color: "white", bold: true });
      };
      if (error) {
        if (progress < .76) {
          const type = choice === "data" ? "DATA" : "RTS";
          move(128, 384, type, blue, progress / .76);
          move(640, 384, type, "#7654c6", progress / .76);
        } else {
          pill(ctx, 300, 104, 168, 26, "#fff0f2", "#efacb6");
          label(ctx, "在 AP 碰撞", 384, 117, { color: red, bold: true });
        }
      } else if (progress < 1) {
        if (stage === 0) move(128, 384, "RTS", blue, partial);
        if (stage === 1) { move(384, 128, "CTS", cyan, partial); move(384, 640, "CTS", cyan, partial); }
        if (stage === 2) move(128, 384, "DATA", blue, partial);
        if (stage === 3) move(384, 128, "ACK", cyan, partial);
      }
      for (const [x, text, tint] of [[128, "终端 A", blue], [384, "AP", navy], [640, "终端 C", "#7654c6"]]) {
        pill(ctx, x - 47, 148, 94, 46, tint);
        label(ctx, text, x, 171, { color: "white", size: 18, bold: true });
      }
      label(ctx, reserve && stage >= 1 ? "C 等待 NAV 归零，A 使用预约时段" : "A 与 C 互为隐藏终端", 384, 240, { color: muted, size: 18 });
      if (progress === 1) $(root, "output").textContent = options[choice];
    }
    mode.addEventListener("change", () => { stop(); draw(1); });
    $(root, "[data-action=play]").addEventListener("click", () => {
      stop(); $(root, "output").textContent = "正沿链路发送信号…";
      stop = animate(draw, 2100);
    });
    draw(1);
  }

  function integrity(root) {
    root.innerHTML = `<p class="small">发送 <code>10110010</code>，偶校验位为 0。切换传输条件比较接收端的结果。</p>
      <div class="lab-controls">${select("error-mode", "传输条件", [["0", "无位错"], ["1", "一个比特翻转"], ["2", "两个比特翻转"]])}</div>
      <div class="protocol-strip" aria-label="接收端数据"></div>${output}
      <p class="small">完整性认证还要验证消息来源或密钥。TCP 校验和、链路 CRC 和密码学认证各自服务于不同目标。</p>`;
    const input = $(root, "select");
    const data = ["10110010", "11110010", "11100010"];
    function refresh() {
      const option = Number(input.value);
      $(root, ".protocol-strip").innerHTML = `<span>接收 ${data[option]}</span><b aria-hidden="true">+</b><span>校验位 0</span>`;
      $(root, "output").textContent = ["通过偶校验。当前数据与发送端相同。", "检测到错误。1 的个数变成奇数。", "偶校验通过，但两个位已经改变。"][option];
    }
    input.addEventListener("change", refresh);
    refresh();
  }

  NetReview.renderLab = (target, id) => [layers, pipeline, http, reno, prefix, dijkstra, switching, wireless, integrity][id](target);
})();
