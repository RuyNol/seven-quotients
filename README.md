# 七维观察室 · SEVEN Q LAB

[打开测试网站](https://ruynol.github.io/seven-quotients/) · [研究来源](https://ruynol.github.io/seven-quotients/references.html)

面向年轻人的中文行为自评。42 道原创题覆盖学习、实习、朋友相处和数字生活，观察 **IQ 日常认知习惯、EQ 情绪觉察与调节、SQ 沟通与协作、AQ 受阻后的应对、MQ 原则与责任、PQ 身体照护习惯、TQ 数字工具与判断**。

## 如何使用

1. 按过去四周回答行为题，并选择遇到假设情境时最可能的做法。选完自动进入下一题，可回上一题改答。测验内不显示维度，题目与情境选项混排；同一标签页刷新保留顺序和已答进度。
2. 查看七项 0–100 分、行为标签、作答线索和一周小实验。「没遇到 / 不适用」不按零分处理；证据不足的维度不出分。
3. 如需 AI 解读，可以选优先场景和时间预算，预览并复制提示词，粘贴到自己选择的 AI。提示词含分数与标签，不含逐题答案，网站不自动上传。

每维 4 道行为题（含 2 道反向题）和 2 道情境题，单题换算为 0–4 分。每个维度至少 4 道有效题，维度得分为 `round(有效题均分 × 25)`。区间与行为标签是站内解释，不是人群常模；本问卷未经过信效度检验。IQ 项不是标准化智力测试，不能把结果当作 IQ 值，也不要用于筛选、诊断或人群排名。

## 独立的 “yin”商测试（18+）

24 道混排情境题。确认年满 18 岁后开始，选完自动进入下一题，题目可跳过或返回改答。报告给出娱乐风格标签和四项反馈；风格标签取前三维，不把大胆、拒绝或边界表现混成能力总分。该页不接 AI，答案仅在打开的页面内存中使用。

## 本地运行

无需构建或后端。运行 `python -m http.server 8080 --directory docs` 后访问 `http://localhost:8080/`。由于使用 JavaScript 模块，请通过本地服务器访问，不要直接用 `file://` 打开。

测试需要 Node.js 22 或更新版本。计分测试用 `npm test`（不必先安装依赖）。浏览器测试需先运行 `npm ci`，然后 `npx playwright install chromium` 和 `npm run test:browser`。也可以将环境变量 `CHROME_PATH` 指向本机 Chromium 或 Chrome 程序，跳过下载浏览器。

## GitHub Pages

在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支 `main`，目录 `/docs`。页面在浏览器内计分，不需要配置任何 API 密钥。题库在 `docs/questionnaire.mjs`，计分、混排和 AI 提示词逻辑在 `docs/model.mjs`。

页脚访问量通过 [Abacus](https://jasoncameron.dev/abacus) 累计。七商和研究来源页共用计数，18+ 页面独立计数。只统计正式网址的完整页面加载，不统计独立访客或标签内导航。请求仅使用固定计数编号，不附带答题数据、Cookie 或来源页面地址；开启 DNT 或 GPC 时不发送。服务不可用时不影响问卷。迁移域名时需要同步更新 `docs/visits.mjs` 的线上判定和页面内容安全策略。

可设置 `TEST_SITE_URL=https://ruynol.github.io/seven-quotients/` 再运行浏览器测试，验证已部署页面。
