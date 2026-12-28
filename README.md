# 七维观察室 · SEVEN Q LAB

[打开测试网站](https://ruynol.github.io/seven-quotients/)

面向日常自我探索的中文问卷。42 道题，回顾过去四周的行为，分别观察 **IQ 认知习惯、EQ 情绪觉察与调节、SQ 沟通与协作、AQ 应对挫折、MQ 原则与责任、PQ 身心照护习惯、TQ 技术使用与判断**。

## 如何使用

1. 逐组完成 42 题。答题进度在当前标签页刷新后可恢复。
2. 查看七项 0–100 分、雷达图、频率参照和各维度的练习建议。
3. 如需 AI 解读，复制只含七项分数及频率标签的提示词，粘贴到自己选择的 AI；网站不会自动上传分数或答案。

每组 6 题，单题 0–4 分，其中 1 道反向题。组得分为 `round(组原始分 ÷ 24 × 100)`。参考区间按作答频率划分，无人口常模、信效度检验或临床意义。IQ 项不是标准化智力测试，不能把结果当作 IQ 值；不建议用分数进行筛选、诊断或人群排名。

## 本地运行

无需构建或后端。运行 `python -m http.server 8080 --directory docs` 后访问 `http://localhost:8080/`。由于使用 JavaScript 模块，请通过本地服务器访问，不要直接用 `file://` 打开。

测试需要 Node.js 22 或更新版本。计分测试用 `npm test`（不必先安装依赖）。浏览器测试需先运行 `npm ci`，然后 `npx playwright install chromium` 和 `npm run test:browser`。也可以将环境变量 `CHROME_PATH` 指向本机 Chromium 或 Chrome 程序，跳过下载浏览器。

## GitHub Pages

在仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支 `main`，目录 `/docs`。页面在浏览器内计分，不需要配置任何 API 密钥。题库及评分逻辑在 `docs/model.mjs`，成品页面在 `docs/`。

可设置 `TEST_SITE_URL=https://ruynol.github.io/seven-quotients/` 再运行浏览器测试，验证已部署页面。
