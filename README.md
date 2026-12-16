# NetLab · 计算机网络复习指南

[打开复习网站](https://gaigebell.github.io/network-review/)

网站依照中山大学课程课件与 Kurose、Ross《计算机网络：自顶向下方法》第 8 版编写。课程涵盖导论和第 1–7 章，教材第 8 章列为拓展。课件导论 PDF 第 4 页给出的期末范围为第 1 章至 §7.3（含）。

- 每章开头列出学习目标，正文按小节提供定义、考点、易错提示、例题与随堂自测。交互实验放在对应概念之后，章末可翻术语卡、读小结并做练习。
- 146 道题全部关联到讲解小节，涵盖课件指定的 75 个作业题号，以及课件例题、公开历年题改编、经典题和课程项目题。题目出处链接到页码、教材题号或公开原卷。
- 模拟卷包含 9 种题型，满分 100 分，限时 120 分钟。交卷后客观题自动判分，主观题可按给分要点自评。复习进度、错题和模拟作答保存在当前浏览器。

## 本地预览

在本目录执行以下命令，然后打开 [localhost:8000](http://localhost:8000/)。

```text
python -m http.server 8000
```

可直接在浏览器打开 `index.html`。若本项目与原始 `network/` 课件目录并列，直接打开 HTML 时资料索引可以跳转到本地 PDF 页码。通过本地 HTTP 或 GitHub Pages 使用时，可以在站内查看文件名、页码及公开资料入口。MathML 使用浏览器原生渲染。

## 资料与插图

- 课程内容参考随课授课 PDF 与教材，题目、解析和交互图按来源重新编写。作者资料见 [Kurose & Ross 配套课件](https://gaia.cs.umass.edu/kurose_ross/ppt.php) 与 [交互习题](https://gaia.cs.umass.edu/kurose_ross/interactive/)，原课件版权属于 J. F. Kurose 与 K. W. Ross。
- 历年题查阅 [中大公开试卷目录](https://github.com/ConstHall/SYSU_SDCS_Final_Exams/tree/master/%E8%AE%A1%E7%AE%97%E6%9C%BA%E7%BD%91%E7%BB%9C%20%E6%9C%9F%E6%9C%AB%E8%AF%95%E5%8D%B7) 与 [Stanford CS144 2023 年春季期末](https://cs144.github.io/exams/sp23_final.pdf)。详细出处见站内资料索引。
- 章节编排参考数据库系统原理复习站的术语卡与考点提示，结合 MDN 的节后自测和 OpenStax 的解题步骤。 [数据库系统原理复习](https://gaigebell.github.io/db-review/) · [MDN Learn](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content#test_your_skills) · [OpenStax](https://openstax.org/books/college-physics-2e/pages/2-5-motion-equations-for-constant-acceleration-in-one-dimension)
- 首页插图 `assets/network-hero.webp` 使用内置 ImageGen 生成。生成提示词如下。

> Use case: stylized-concept. Wide 3:2 hero illustration for a Chinese computer networking study dashboard. Create a premium dark navy isometric 3D scientific miniature of a connected computer network. One central square router chip on layered floating dark steel hexagonal pedestals, connected by clean thin glowing electric blue circuit routes to small neatly differentiated computer terminal, two mini server racks, and a Wi-Fi emitter with three crisp luminous arcs. A few tiny bright data packets along the lines and electric violet highlights, faint fine technical grid on the floor. Use rich deep midnight navy edging to #081426 at ALL edges, glow concentrated in the central and right area, crisp dimensional silicon, deliberately sparse and legible with four main objects, cinematic yet restrained, professional network engineering visual. Full bleed, leave the leftmost 15 percent subdued for soft integration. No written words, no labels, no letters, no logo, no badge, no interface buttons, no human figures. The most attractive luminous structure should be within the central region so it works with slight cropping on desktop.
