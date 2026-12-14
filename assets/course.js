(() => {
  "use strict";

  const chapters = [
    { id: 0, title: "课程导论", english: "Course Overview", icon: "◈", tone: "blue", tags: ["期末范围", "课程项目", "网络史"], summary: "确认考核范围，理解互联网如何发展到云、物联网与 AI。", file: "Chapter0 About this course.pdf", pages: 29, start: 4 },
    { id: 1, title: "计算机网络与因特网", english: "Networks & the Internet", icon: "⌁", tone: "sky", tags: ["分组交换", "时延与吞吐", "协议栈"], summary: "跟踪分组穿越链路，拆开时延、吞吐与封装。", file: "Chapter1 ComNet and Internet.pdf", pages: 53, start: 3, assignmentPage: 3, homework: [6, 7, 8, 9, 10, 13, 14, 20, 25, 27, 29, 31, 33], required: [6, 8, 9, 13, 20, 25, 27, 31] },
    { id: 2, title: "应用层", english: "Application Layer", icon: "⊞", tone: "violet", tags: ["HTTP", "DNS", "套接字"], summary: "从 URL、邮件和视频请求追到应用协议与套接字。", file: "Chapter2 Application Layer.pdf", pages: 77, start: 2, assignmentPage: 2, homework: [4, 7, 8, 10, 13, 15, 18, 23, 24, 26, 27] },
    { id: 3, title: "运输层", english: "Transport Layer", icon: "⇄", tone: "teal", tags: ["TCP / UDP", "可靠传输", "拥塞控制"], summary: "追踪 ACK、序号与窗口，理解可靠性和拥塞反馈。", file: "Chapter3 Transport Layer.pdf", pages: 80, start: 2, assignmentPage: 2, homework: [3, 4, 7, 14, 15, 20, 22, 27, 32, 36, 40, 43, 48, 52, 56, 58] },
    { id: 4, title: "网络层 · 数据平面", english: "Network Data Plane", icon: "↦", tone: "orange", tags: ["IPv4 / IPv6", "CIDR", "NAT"], summary: "从目的地址确定出端口，再处理分片、子网和地址转换。", file: "Chapter4 Network Layer-1.pdf", pages: 53, start: 2, assignmentPage: 2, homework: [1, 4, 6, 11, 14, 15, 18, 21, 23, 24] },
    { id: 5, title: "网络层 · 控制平面", english: "Network Control Plane", icon: "⑂", tone: "blue", tags: ["Dijkstra", "距离向量", "OSPF / BGP"], summary: "逐步求最短路径，比较域内度量与域间策略。", file: "Chapter5 Network Layer-2.pdf", pages: 63, start: 2, assignmentPage: 2, homework: [3, 7, 11, 14, 16, 18, 19] },
    { id: 6, title: "链路层与局域网", english: "Link Layer & LANs", icon: "▤", tone: "teal", tags: ["CRC", "ARP", "交换机 / VLAN"], summary: "计算差错校验，跟踪 ARP、MAC 学习与帧的转发。", file: "Chapter 6 Link Layer.pdf", pages: 67, start: 2, assignmentPage: 2, homework: [2, 5, 11, 13, 14, 15, 17, 18, 21, 26, 29, 31, 32] },
    { id: 7, title: "无线与移动网络", english: "Wireless & Mobile", icon: "◉", tone: "rose", tags: ["CDMA", "802.11", "CSMA/CA"], summary: "观察隐藏终端、无线退避，再延伸到蜂窝网和移动性。", file: "Chapter7 Wireless and Mobile Networks.pdf", pages: 48, start: 3, assignmentPage: 3, homework: [1, 5, 8, 11, 12] },
    { id: 8, title: "网络安全", english: "Network Security", icon: "⬡", tone: "violet", tags: ["机密性", "完整性", "TLS"], summary: "教材拓展。用安全目标解释 TLS、IPsec 与接入认证。" }
  ];

  const types = {
    single: "单选", multi: "多选", judge: "判断", fill: "填空", calc: "计算",
    short: "简答", diagram: "作图 / 读图", table: "表格推演", design: "综合分析"
  };
  const kinds = { slide: "课件例题", book: "指定作业变式", past: "历年题改编", classic: "经典练习", project: "课程项目" };
  const archive = "https://github.com/ConstHall/SYSU_SDCS_Final_Exams/tree/master/" + encodeURIComponent("计算机网络 期末试卷");
  const examFile = (group, file) => "https://github.com/ConstHall/SYSU_SDCS_Final_Exams/blob/master/" + ["计算机网络 期末试卷", group, file].map(encodeURIComponent).join("/");
  const exams = {
    "2009B": { label: "中大软件学院 2009 B 卷", url: examFile("07-10级计网", "07级2009年计算机网络期末考试B卷_题目.pdf"), answers: examFile("07-10级计网", "07级2009年计算机网络期末考试B卷_答案.pdf"), topics: "交换开销、CIDR、TCP Reno、CRC、CSMA/CA" },
    "2010B": { label: "中大软件学院 2010 B 卷", url: examFile("07-10级计网", "08级2010年计算机网络期末考试B卷_题目.pdf"), answers: examFile("07-10级计网", "08级2010年计算机网络期末考试B卷_答案.pdf"), topics: "路由排队、分层封装、无线接入、浏览器流程" },
    "2011A": { label: "中大软件学院 2011 A 卷", url: examFile("07-10级计网", "09级2011年计算机网络期末考试A卷_题目.pdf"), answers: examFile("07-10级计网", "09级2011年计算机网络期末考试A卷_答案.pdf"), topics: "语音时延、电子邮件、TCP 序号、RIP、无线链路" },
    "2012A": { label: "中大软件学院 2012 A 卷", url: examFile("07-10级计网", "10级2012年计算机网络期末考试A卷_题目.pdf"), answers: examFile("07-10级计网", "10级2012年计算机网络期末考试A卷_答案.pdf"), topics: "电路交换、DNS/HTTP、IP 分片、逐跳转发、退避" },
    "2012B": { label: "中大软件学院 2012 B 卷", url: examFile("07-10级计网", "10级2012年计算机网络期末考试B卷_题目.pdf"), answers: examFile("07-10级计网", "10级2012年计算机网络期末考试B卷_答案.pdf"), topics: "瓶颈吞吐、最长前缀匹配、CRC、Dijkstra" },
    "2014A": { label: "中大软件学院 2014 A 卷", url: examFile("12级计网", "期末考试试题-2014计算机网络A.pdf"), answers: examFile("12级计网", "期末考试答案-2014计算机网络A.pdf"), topics: "四类时延、路由推演、差错检测、以太网与 Wi-Fi" },
    "2014B": { label: "中大软件学院 2014 B 卷", url: examFile("12级计网", "期末考试试题-2014计算机网络B.pdf"), answers: examFile("12级计网", "期末考试答案-2014计算机网络B.pdf"), topics: "Cookie、AIMD、距离向量、NAT、跨层网页请求" },
    "stanford23": { label: "Stanford CS144 2023 春季期末", url: "https://cs144.github.io/exams/sp23_final.pdf", answers: "https://cs144.github.io/exams/sp23_final-ans.pdf", topics: "分层服务、校验与完整性、排队、公平性、路由" }
  };

  const sources = {
    bookName: "计算机网络：自顶向下方法（原书第8版）.pdf",
    projectName: "课程作业.pdf",
    answers: "https://blog.jackeylea.com/book/compute-networking-8th-top-down-mothed-answer/",
    publisher: "https://www.pearson.com/en-us/subject-catalog/p/digital-image-processing/P200000003334/9780135928615",
    syllabus: "https://gaia.cs.umass.edu/kurose_ross/Kurose_Ross_TOC_8E.pdf",
    companion: "https://gaia.cs.umass.edu/kurose_ross/ppt.php",
    exercises: "https://gaia.cs.umass.edu/kurose_ross/interactive/",
    traces: "https://gaia.cs.umass.edu/kurose_ross/wireshark.php",
    archive,
    standards: [
      ["HTTP/3", "https://www.rfc-editor.org/rfc/rfc9114.html"],
      ["QUIC", "https://www.rfc-editor.org/rfc/rfc9000.html"],
      ["TCP", "https://www.rfc-editor.org/info/rfc9293/"],
      ["CIDR", "https://www.rfc-editor.org/info/rfc4632/"],
      ["IPv6", "https://www.rfc-editor.org/info/rfc8200/"],
      ["OSPFv2", "https://www.rfc-editor.org/info/rfc2328/"],
      ["BGP-4", "https://www.rfc-editor.org/info/rfc4271/"],
      ["TLS 1.3", "https://www.rfc-editor.org/info/rfc8446/"]
    ]
  };

  window.NetReview = { chapters, types, kinds, sources, exams };
})();
