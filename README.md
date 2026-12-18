# 学径 · 个人学习与校园信息导航

> **在线访问**：<https://ruisnowcode.github.io/campus-compass/>
>
> GitHub 仓库：<https://github.com/RuiSnowCode/campus-compass>

面向档案学专业的学弟学妹，把三件事收在一条安静的小径上：

- **个人笔记**：按课程与学习方向整理的 **18 份个人笔记 PDF**（共 564 页）。桌面端在站内直接翻阅，手机端提供真实封面与打开 / 下载按钮。
- **攻略指南**：选课、项目申报等校园事务的实操卡片，按固定字段说明对象、时间、门槛与常见坑。
- **链接索引**：按用途分组的常用公开入口；网址在新标签页打开，公众号名称可以一键复制。

外加一个**全站搜索**：在页面顶部一次搜索笔记标题与元信息、攻略内容和链接名称。

> **内容状态**
> - **个人笔记**：已替换成你指定的 `档案学全资源2.0_主包\01 课程笔记资料` 里的 **18 份“个人笔记”PDF 原件**，逐字节复制并做了 SHA-256 核对；不是示例、不是 Markdown。PDF 里的内容（包括封面上的姓名、考试信息等）会随原文件一起公开，请确认这正是你愿意对外分享的范围。
> - **攻略指南、链接索引**：仍各保留 2 条示例数据，用来先跑通版式与交互。它们**不构成真实政策、截止时间或官方入口**；公众号名称也是占位。正式公开前请替换成已核对的信息，详见 [内容更新手册](./内容更新手册.md)。

![学径 · 18 份 PDF 笔记列表桌面端预览](./preview/desktop-notes.png)

## 技术方案

选择 **VitePress 1.x + Markdown + PDF 原文件 + 少量 Vue 自定义组件**，不选纯手写 HTML：

| 部分 | 作用 |
| --- | --- |
| GitHub 仓库 | 保存全部文字、PDF、配置和代码；每次提交都有记录，可回退 |
| VitePress | 把 Markdown 构建成纯静态网页；攻略正文继续使用 Markdown 渲染 |
| 少量自定义主题 | 负责「学径」的版式、PDF 文献库、PDF 阅读页、攻略卡片、链接卡片、筛选与全站搜索 |
| `scripts/build-content.mjs` | 读取 `content/notes-catalog.md`，核对 PDF 原文件、自动读取页数、生成页面壳、展示数据与搜索索引 |
| GitHub Actions | 每次推送到 `main` 自动构建；内容检查不通过时不会上线坏版本 |
| GitHub Pages | 托管构建产物，不需要服务器、数据库或登录 |

构建完成后是纯静态站点；PDF 就是 `docs/public/files/notes/` 里的原文件，没有转码、没有上传第三方。搜索索引是构建时生成的 JSON，在浏览器本地匹配，不依赖任何搜索服务。**搜索只索引笔记的标题、课程、方向、学期、页数等元信息，不读取 PDF 正文**（原 PDF 多为排版笔记，正文抽取并不可靠）。

## 内容与代码分离

你平时主要和这些内容文件打交道：

| 想改什么 | 改哪里 | 格式 |
| --- | --- | --- |
| 个人笔记：换 PDF / 加 PDF / 删 PDF | `docs/public/files/notes/` 存放 PDF；`docs/public/files/covers/` 放同名第一页封面（可选） | 原 PDF 文件；小写英文、数字、短横线命名 |
| 个人笔记的标题、课程、方向、学期、更新日期 | `content/notes-catalog.md` | 一张 Markdown 表格，一行一份笔记 |
| 攻略指南 | `docs/guides/篇名.md` | 每篇一个 Markdown 文件，顶部固定字段 + 步骤正文 |
| 链接索引 | `docs/links/index.md` | 一张 Markdown 表格，一行一条入口 |

`docs/notes/` 下除了手写的 `index.md` 外，**其他 `.md` 都是构建时按 PDF 目录自动生成的页面壳，不要手动编辑，也不在 git 中**。`docs/.vitepress/`（主题与配置）、`scripts/`、`tests/` 是程序部分，日常更新不需要动。`templates/` 里有可复制的攻略、链接、PDF 笔记条目模板；具体逐步操作见 [内容更新手册](./内容更新手册.md)。

## 个人笔记的实际数据

18 份 PDF 来自：

`C:\Dr.X\Yunnan University\01 对外分享\档案学全资源2.0_主包\01 课程笔记资料`

只选了这 18 个文件名带“个人笔记”的 PDF，**没有复制**同目录里的课件、PPT、试题、作业或其他资料。导入清单（含原始相对路径、页数、大小、SHA-256）保存在 `content/notes-import-manifest.json`。

| 学习方向 | 份数 | 页数 | 包含课程 |
| --- | ---: | ---: | --- |
| 档案学核心 | 9 | 353 | 档案学概论、档案管理学、档案文献编纂学、专门档案管理、科技档案管理学、档案信息化建设、中外档案事业史、保密技术理论与实践、公共文化服务 |
| 信息与数据 | 3 | 74 | 信息管理概论、数据库原理及应用、数据科学导论 |
| 管理与通识 | 6 | 137 | 管理学原理、公文写作与管理、大学生创新创业教育、大学生心理健康教育、军事理论、毛泽东思想和中国特色社会主义理论体系概论 |
| **合计** | **18** | **564** | PDF 原文件合计 54,436,460 字节（约 51.9 MiB），最大单文件 15.3 MB |

元数据说明：课程来自所在文件夹；`学期` 取自 PDF 第一页 / 封面的实际标注（如 `2025 秋`、`2024 秋`、`2025 春`、`大二春季`）；`更新日期` 取自导入时源文件的最后修改日期；`页数` 由 `pdfjs-dist` 在每次构建时从 PDF 自动读取。若某处标注与实际有出入，直接改 `content/notes-catalog.md` 对应字段即可。

第一页真实封面图来自现有作品集里已经生成好的 18 张 WebP（与原 PDF 对应），页面卡片、手机端阅读页会展示它们。封面是 PDF 真实第一页，可能包含姓名、考试地点等原始信息——它们本来就在公开的 PDF 里；如果不希望展示，可删除或替换对应封面图，页面会自动改用墨绿色文字占位封面。

## 项目目录

```text
campus-compass/
├─ content/
│  ├─ notes-catalog.md               ★ 个人笔记目录：标题、课程、方向、学期、更新日期
│  └─ notes-import-manifest.json     18 份 PDF 的来源与 SHA-256 指纹（留档核对用）
├─ docs/
│  ├─ index.md                       首页（版式由主题渲染）
│  ├─ notes/
│  │  ├─ index.md                    笔记列表页
│  │  └─ *.md                        按 PDF 目录自动生成的页面壳（不提交，勿手改）
│  ├─ guides/
│  │  ├─ index.md                    攻略列表页
│  │  ├─ xuan-ke.md                  示例攻略：选课
│  │  └─ xiang-mu-shen-bao.md        示例攻略：项目申报
│  ├─ links/
│  │  └─ index.md                    链接索引表格
│  ├─ public/
│  │  ├─ favicon.svg
│  │  ├─ search-index.json           自动生成，不手改
│  │  └─ files/
│  │     ├─ notes/*.pdf              ★ 18 份个人笔记 PDF 原文件
│  │     └─ covers/*.webp            ★ 对应的 18 张真实第一页封面
│  └─ .vitepress/
│     ├─ config.mts                  站点标题、base、Markdown 设置
│     ├─ data/content.json           自动生成，不手改
│     └─ theme/
│        ├─ Layout.vue               按页面类型切换版式
│        ├─ fonts.css + assets/fonts/ 自托管字体与 OFL 许可证（不请求外部字体服务）
│        ├─ custom.css               基础设计系统、PDF 文献库与阅读页样式、响应式
│        ├─ polish.css               视觉润色层：深苔绿主视觉、圆角卡片、页脚对句等
│        └─ components/              搜索、PDF 列表、PDF 阅读页、攻略、链接等
├─ scripts/
│  └─ build-content.mjs              校验目录与 PDF、统计页数、生成页面与搜索索引
├─ templates/
│  ├─ 笔记条目模板.md                ★ 新增 / 替换 PDF 笔记的三步说明
│  ├─ 攻略模板.md
│  └─ 链接模板.md
├─ tests/
│  ├─ check-content.mjs              内容与 PDF 指纹断言
│  ├─ check-site.mjs                 浏览器端验收与截图
│  └─ check-subpath.mjs              GitHub Pages 子路径验证
├─ preview/                          本地验收截图
├─ .github/workflows/deploy.yml      GitHub Pages 自动部署
├─ 内容更新手册.md                   给自己看的日常更新说明书
├─ package.json / package-lock.json
└─ README.md
```

## 已经实现的功能

### 个人笔记（PDF）

- **18 份真实 PDF**：列表显示封面第一页、标题、学习方向、`PDF · 页数 · 文件大小`、更新日期。可按 `档案学核心 / 信息与数据 / 管理与通识` 筛选，数量与页数统计自动更新。
- **阅读页顶部固定信息**：所属课程、整理学期、最后更新日期；并显示方向标签、PDF 页数、文件大小。
- **桌面端（≥820px）**：用 VitePress 页面内的浏览器原生 PDF 阅读器直接翻阅（工具栏可缩放、打印、下载）；上方另有「在新标签页打开」「下载 PDF」。若内嵌区域没显示，页面也给出了兜底文字。
- **手机端（<820px）**：不强行塞入内嵌 PDF（微信内置浏览器对 iframe / PDF 支持不稳定），而是显示真实第一页封面 + 「打开 PDF 阅读」（新标签页）+ 「下载到本机」（下载属性为中文文件名），并明确提示在微信内打不开时如何查看。
- PDF 地址、封面地址、下载属性都经过真实浏览器测试；18 份详情页逐份检查可访问且元数据对应。
- 无封面时自动使用墨绿色文字占位，不会出现破图。

### 攻略指南（Markdown，仍为 2 条示例）

- 每篇固定字段：适用对象、往年大致时间、提前准备、操作门槛、常见坑、最后核对日期、信息来源。
- 列表页既有完整卡片，也可点击「查看完整步骤」进入正文页；正文支持标题、列表、表格、引用块、代码块。
- 分类筛选自动从攻略的 `category` 字段生成；页面上方与每张卡片都明确提示“时间仅为往年参考”。

### 链接索引（仍为 2 条示例）

- 按表格里的 `分组` 自动分组展示卡片：名称、用途、访问条件标签、核对日期。
- `入口` 以 `http://` / `https://` 开头：判定为网址，标题和「打开网站」都以 `target="_blank" rel="noopener noreferrer"` 在新标签页打开。
- 非网址入口：判定为公众号名称，显示「一键复制名称」；成功/失败都有文字反馈，并带 `execCommand` 降级。

### 全站搜索

- 顶部搜索按钮，桌面端显示为搜索框样式；移动端是紧凑图标，点开是全屏搜索层。
- 快捷键：`/` 或 `Ctrl+K` 打开，`Esc` 关闭，`↑` `↓` 选择，`Enter` 打开。
- 构建时把 **18 份 PDF 笔记的标题 / 课程 / 方向 / 学期 / 页数等元信息**、攻略固定字段与步骤、链接名称/用途/访问条件统一编入 `search-index.json`；首次打开搜索时才加载。
- 客户端匹配、分组（个人笔记 / 攻略指南 / 链接索引）、关键词高亮、上下文摘要、无结果空状态、加载失败可重试。
- 中文无需分词也能做包含匹配；多个关键词用空格分开时要求同时出现。例如搜 `档案学核心` 一次命中 9 份笔记，搜 `培养方案` 命中选课攻略，搜 `中国大学MOOC` 命中链接。

### 体验与可维护性

- **移动端优先**：在 320 / 360 / 375 / 390 / 768 / 1024 / 1440 px 下逐一验收，无页面级横向溢出，长标题、PDF 卡片、阅读器、攻略表格都能收好。
- **「静谧档案室」视觉**：暖纸底上是一块深苔绿渐变的主视觉卡，左文右「馆藏速览」玻璃索引；三张入口卡各有书页 / 指南针 / 链接图标与很淡的苔绿、麦金、青灰渐变；页脚以深绿收官，加一句「知所从来，方明所往。」。
- **自托管字体**：Cormorant Garamond（拉丁标题与大数字）、Noto Serif SC（中文标题，按当前全站用字生成的子集）、Manrope（拉丁正文/数字）、Noto Sans SC（中文正文子集）、IBM Plex Mono（编号与元信息）。字体文件全部在仓库内，不向 Google Fonts 等外部服务发请求；新内容若出现子集外汉字会自动回退到系统字体，不会缺字。
- 档案学核心 / 信息与数据 / 管理与通识使用三种低饱和标签色；卡片是柔和圆角与浅层次阴影，悬停只有 220ms 的轻微抬升；`prefers-reduced-motion` 时关闭位移。
- 列表页有与各板块主题色呼应的手写体页眉水印（Notebook / Field Notes / Directory），筛选条是玻璃质感胶囊；PDF 卡片封面有纸页叠层感，手机端保留同一套色彩但收紧留白。
- 搜索弹层打开锁定背景滚动、关闭后焦点回到触发按钮；筛选按钮有 `aria-pressed`，当前导航有 `aria-current`，有跳过导航链接和可见焦点环。
- 内容校验：PDF 缺失、文件名不合规、目录缺列、方向写错、日期格式错误、PDF 损坏/非 PDF、攻略必填字段为空都会在构建前报出**中文可定位的错误**，不会发布坏版本。
- 网站最近更新日期自动取全部内容的笔记 `更新日期`、攻略 `checked`、链接核对日期中的最大值；底部固定免责声明原文。
- 当攻略仍有 `sample: true` 时，首页显示“攻略与链接中的示例条目”提示，攻略卡片显示“示例模板”；全部去掉后自动消失。真实 PDF 笔记没有示例标记。

## 本地运行

需要 Node.js 18+（本项目用 Node 22 / 26 验证过）。

```powershell
npm install
npm run dev       # 本地实时预览，默认 http://127.0.0.1:5173
npm run build     # 校验 PDF 目录与内容 + 生成静态文件到 docs/.vitepress/dist
npm run preview   # 预览构建结果，默认 http://127.0.0.1:4173
npm test          # 构建 + 内容与 PDF 指纹断言 + 无头 Chrome/Edge 验收
npm run test:subpath  # 模拟 GitHub Pages 的 /仓库名/ 子路径部署；结束后恢复根路径构建
```

`npm run dev` / `npm run build` 会自动先执行 `npm run content`：读取目录表、验证 PDF、统计页数（约 1–2 秒）、生成页面壳 `docs/notes/*.md`、`content.json` 与 `search-index.json`。本地预览时如果换了 PDF 或改了目录表，重新运行 `npm run dev` 让生成数据刷新；在 GitHub 网页上提交后由 Actions 自动构建，不用手动执行任何命令。

`npm test` 的浏览器检查需要本机有 Chrome 或 Edge，也可以用环境变量 `CHROME_PATH` 指定路径。它会真实打开内嵌 PDF 阅读器、点击打开/下载按钮、搜索并核对 18 份 PDF 阅读页；截图写入 `preview/`。`npm run test:subpath` 会临时用 `BASE_PATH=/campus-compass/` 构建并检查 PDF、封面、搜索索引、复制按钮都在子路径下正常工作，最后恢复根路径构建。

## 发布到 GitHub Pages

这一步只需做一次：

1. 在 GitHub 新建一个**公开的空仓库**，建议名字就叫 `campus-compass`。不要勾选自动添加 README、.gitignore 或 License，避免和本地第一次推送冲突。
2. 把本地仓库推到 GitHub 的 `main` 分支：

   ```powershell
   git remote add origin https://github.com/<你的 GitHub 用户名>/campus-compass.git
   git push -u origin main
   ```

   （如果已经配置了 `origin`，改用 `git remote set-url origin ...`，或直接 `git push -u origin main`。）
3. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**（不是 Deploy from a branch）。
4. 之后每次推送 `main`，`.github/workflows/deploy.yml` 都会自动安装依赖、校验构建并部署。在仓库顶部的 **Actions** 页可以看进度；绿色对勾后访问：

   `https://<你的 GitHub 用户名>.github.io/campus-compass/`

工作流会自动把 `BASE_PATH` 设置为 `/<仓库名>/`，所以仓库改名也能适配；只有当你把仓库建成了 `<用户名>.github.io` 这种个人主页仓库时，请按工作流里的注释把 `BASE_PATH` 改为 `/`。以后也可以把同一仓库接到 Cloudflare Pages：构建命令 `npm run build`，输出目录 `docs/.vitepress/dist`，环境变量 `BASE_PATH=/`。

> 首次公开前：把攻略、链接里的示例替换成已核对的真实信息并去掉 `sample: true`；检查 PDF 与封面里包含的姓名、考试信息等是否适合公开；确认没有不适合公开的个人信息、课件、试题或他人版权材料。

## 视觉预览

| PDF 笔记列表（桌面） | PDF 阅读页（桌面） | PDF 阅读页（手机） | 全站搜索（手机） |
| --- | --- | --- | --- |
| ![PDF 笔记列表](./preview/desktop-notes.png) | ![桌面端原生 PDF 阅读器](./preview/desktop-note.png) | ![手机端 PDF 封面与打开按钮](./preview/mobile-note.png) | ![手机端全站搜索](./preview/mobile-search.png) |

更多截图在 `preview/`。
