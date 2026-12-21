# 接班人项目开发提示词与当前上下文

这份文件用于把当前开发状态交接给下一次开发会话。开发前先读取本文件、仓库根目录的 `AGENTS.md`，再查看当前未提交改动。不要覆盖或回滚已有工作。

## 可直接复制的开发提示词

```text
你正在继续开发“接班人”项目。唯一开发目录是
G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git

请先阅读仓库根目录 AGENTS.md 和 DEVELOPMENT_PROMPT.md，检查 git status、当前实现和既有测试。保留现有未提交改动，不要改 BuyerMCP、其他仓库或另建演示商城。

当前任务优先级
1. 保持 /space 的 assistant-ui + shadcn ChatGPT 式布局，并继续优化真实对话体验。
2. 保持真实 FastAIToken 对话链路可用。市场服务监听 127.0.0.1:8765，Node 对话服务监听 127.0.0.1:8071。前端只能通过市场服务的 /api/space/dialogue 访问模型，不要把 FastAIToken 密钥放进浏览器代码。
3. 保持 assistant-ui 的 `ChatModelAdapter.run` AsyncGenerator 形式和完整消息历史。每次更新都要传递从消息开头累计到当前位置的完整文本。
4. 当前对话接口使用 JSON 响应。若服务端升级为 text/event-stream 或 application/x-ndjson，必须保留明确错误状态和累计文本显示，不要编造 AI 结果、商品、价格、库存、订单、收益或执行结果。
5. 保持消息入场、回复中的 typing 状态、上下文抽屉、对话切换过渡和 reduced-motion 支持。动效要轻量、可中断、移动端可用。
6. 继续验证移动端，至少检查 639×636 和桌面 1280×720。确认无横向溢出、抽屉遮罩可关闭、输入框和发送按钮可操作、对话切换后内容正确恢复。
7. 优先复用已安装的 `@assistant-ui/react` primitives、Radix 组件、shadcn 风格基础组件和 lucide-react。不要重新实现消息运行时，也不要为轻量动效强行引入新的自研库。
8. 尽量采用成熟开源项目和仓库已经使用的组件，先复用 assistant-ui、Radix、shadcn 风格组件、lucide-react、Starlette 和现有测试工具，再考虑新增依赖或自研基础设施。

真实服务配置
- 配置文件目录是 C:\Users\HFCB\AppData\Local\Jiebanren\secrets
- 使用 fastai_api_key、fastai_base_url、fastai_model、dialogue_service_token 和 market_session_key 这些文件
- 读取配置时只传递环境变量或文件路径，绝不打印文件内容、提交到 Git 或写入前端构建产物
- 当前模型为 gpt-6.1-sol。模型是根据当前可用服务和本轮没有指定模型的情况选择的，切换前先做一次真实请求验证

启动完整链路
- 启动 C:\Users\HFCB\AppData\Local\Jiebanren\start-dialogue.ps1
- 启动 C:\Users\HFCB\AppData\Local\Jiebanren\start-market.ps1
- 检查 http://127.0.0.1:8071/health 返回 ok
- 检查 http://127.0.0.1:8765/api/session 能建立会话并返回 csrf
- 浏览器验证地址为 http://127.0.0.1:8765/space

实现后执行
- pnpm run build
- node --test worker/*.test.mjs provisioner/*.test.mjs
- node market/test_space_ui.cjs
- node scripts/run-python.mjs build.py
- py -3 -m unittest discover -s market -t . -p 'test_*.py'
- py -3 verify-release.py
- git diff --check

如果使用浏览器验证，要真实发送三轮连续中文消息，检查三轮完整回复、消息顺序、会话上下文、控制台错误和移动端布局。Worker 预览服务没有 Python 市场服务的 /api/session，不能用它判断真实对话接口已经可用。

最终说明修改文件、测试结果、浏览器验证尺寸、未验证的真实服务范围，以及任何因网络或依赖安装失败而作出的取舍。
```

## 当前开发目录

```text
G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git
```

当前主要入口如下

- `market/` 经营机会市场与 Python 本地服务
- `worker/` Worker 服务端、预览运行时和测试
- `react-space/src/main.jsx` assistant-ui React 入口
- `react-space/src/styles.css` ChatGPT 式布局、移动端和动效样式
- `react-space/src/components/ui.jsx` shadcn 风格基础组件和 Radix 封装
- `market/web/factory/factory.js` 外层工厂壳、侧栏和路由
- `market/web/factory/space.js` 旧版空间服务端渲染回退和历史对话逻辑
- `scripts/run-python.mjs` Windows 下统一调用 Python 的构建封装

## 已完成的前端工作

- `/space` 已接入正式 assistant-ui React 入口，保留旧版空间作为回退路径。
- 已使用 `AssistantRuntimeProvider`、`useLocalRuntime`、`ThreadPrimitive`、`MessagePrimitive`、`ComposerPrimitive` 和 `ActionBarPrimitive`。
- 已接入 shadcn 风格 Button、Card、Badge、Separator、Tabs，底层使用 Radix Slot、Separator 和 Tabs。旧的本地 Vercel 适配目录已移除。
- 已完成 ChatGPT 式消息区、输入区、上下文面板、桌面收起和移动端抽屉。
- 已有消息入场、空状态入场、回复中 typing indicator、状态徽标、上下文抽屉和 reduced-motion 样式。
- 当前新增对话切换器，支持新建本地会话、切换会话、恢复消息快照和切换过渡动画。会话暂存于当前页面内存，尚未接入持久化线程列表服务。
- 当前 `/api/space/dialogue` 使用真实 JSON 请求和响应，assistant-ui 的 `ChatModelAdapter` 保留完整消息历史并显示服务端状态、建议和预览字段。

## 当前真实服务边界

- 当前项目的 `/api/space/dialogue` 仍是完整 JSON 响应。前端的渐进揭示用于验证流式阅读体验，不代表服务端已经实时输出 token。
- FastAIToken 已通过本机 Node 对话服务接入。Node 服务读取安全文件后访问 FastAIToken，浏览器不接触密钥。
- `pnpm dev` 启动的是 Worker 预览。它没有 Python 市场服务提供的 `/api/session`，不能用它判断真实对话接口已经可用。需要验证完整链路时使用本机启动脚本。
- 当前前端的渐进揭示用于验证阅读体验，服务端仍返回完整 JSON。后续接入真正 token 流时，继续输出累计文本。
- 新增 `motion` 包的安装曾因网络获取失败而未完成。当前没有把它作为依赖加入 `package.json`，动效继续使用已有开源组件和轻量 CSS 过渡。

## 本机安全配置

安全文件目录如下

```text
C:\Users\HFCB\AppData\Local\Jiebanren\secrets
```

文件名如下，文件内容不要复制到本文件或任何提交中

```text
fastai_api_key
fastai_base_url
fastai_model
dialogue_service_token
market_session_key
```

启动脚本如下

```text
C:\Users\HFCB\AppData\Local\Jiebanren\start-dialogue.ps1
C:\Users\HFCB\AppData\Local\Jiebanren\start-market.ps1
```

运行日志和数据库位于以下目录

```text
C:\Users\HFCB\AppData\Local\Jiebanren\logs
C:\Users\HFCB\AppData\Local\Jiebanren\data\market.sqlite3
```

不要把安全目录、日志、数据库、客户备份、真实订单、内部价格或令牌复制到 Git。用户曾在对话中提供过真实 API 密钥，后续应在服务商后台轮换该密钥，并继续使用本机安全文件保存新值。

## 当前真实服务链

- 前端入口为 `http://127.0.0.1:8765/space`
- Python 市场服务为 `http://127.0.0.1:8765`
- Node 对话服务只监听回环地址 `http://127.0.0.1:8071`
- FastAIToken 公共接口基址为 `https://www.fastaitoken.com/v1`
- 当前模型为 `gpt-6.1-sol`
- 市场服务把对话请求转发给 Node 服务，Node 服务再访问 FastAIToken
- 浏览器请求需要先取得 `/api/session` 返回的 CSRF 值，并在对话请求中发送 `X-CSRF-Token`
- 服务令牌和 FastAIToken 密钥只存在本机安全文件中，不进入仓库、日志、浏览器或构建产物
- `/api/session.ai_available` 现在与 `/api/space/dialogue/status.configured` 使用同一真实对话服务状态。旧版机会分析入口单独读取 `market_ai_available`，避免在没有旧版直连模型时显示不可用的分析按钮。

## 最近已修复的回归问题

- 修复 `worker/native-gateway.js` 和 `worker/native-agent.js` 打包后重复声明 `SECRET` 导致 `dist/server/index.js` 解析失败的问题。
- 在 `drizzle/0002_native_agent.sql` 增加 `jbr_native_tasks(space_id,id)` 唯一索引，修复旧数据库迁移中的复合外键不匹配。
- 修复 React 入口中预览卡片图标引用，统一使用 lucide 的 `Check`。
- 修复前端请求缺少市场服务 CSRF 令牌的问题。页面加载时先请求 `/api/session`，对话请求带上 `X-CSRF-Token`。
- 合并会话初始化请求，并在服务端返回会话校验失败时刷新 CSRF 后只重试一次，避免旧 Cookie 或初始化竞态阻断后续多轮对话。
- 统一 `/api/session.ai_available` 与 FastAIToken 对话服务状态，并保留 `market_ai_available` 兼容旧版机会分析入口。
- 新增 `drizzle/0003_business_audit.sql` 和 `/api/space/audit`，`/api/space/{action}` 的业务、采购商、跟进、成员及 Space 操作在本地 SQLite 与 Worker 端以 Space 隔离记录审计。审计仅保存服务端生成的实体编号和受控元数据，不保存跟进正文、联系方式或凭据。onboarding 与 Agent 运行过程仍使用各自的事件和回执表。

## 已知测试结果

服务端修复和前端适配器修复后，已完成以下验证

- Worker/Provisioner Node 回归 71 个，67 个通过，4 个跳过，0 个失败
- Space UI 回归 37 个通过
- Node 与 Space UI 合计 108 个，104 个通过，4 个跳过，0 个失败
- Python 回归 40 个通过
- `py -3 verify-release.py` 通过
- `git diff --check` 通过
- `node --test provisioner/fastai.test.mjs` 9 个通过
- Vite 构建和 `node scripts/run-python.mjs build.py` 通过，构建资源已复制到 `market/web/factory/`。本轮使用 `node node_modules/vite/bin/vite.js build` 完成 Vite 构建。
- FastAIToken `/v1/models` 请求成功，当前模型可用
- Node 对话服务真实三轮连续对话请求成功
- Python 市场代理真实三轮连续对话请求成功
- 本轮使用同一 Cookie、CSRF 会话向 `/api/space/dialogue` 发送三轮连续中文请求，三轮均返回 200，模型为 `gpt-6.1-sol`，第二轮和第三轮携带了前文消息历史。
- 使用两个真实登录后的 Cookie 会话和隔离临时 SQLite 完成业务 Space HTTP 验收。业务增删改查、跟进历史、审计脱敏、跨 Space 读取隔离和跨 Space 写入拒绝均通过。
- Space 业务写入支持稳定 `request_id` 幂等回放。重复请求不会重复创建业务、跟进或审计，编号复用但内容变化会返回 409。
- 浏览器自动化通道本轮未恢复，真实 FastAIToken 的浏览器三轮操作仍需在浏览器通道可用后补验。
- 移动端浏览器已设置为 639×636，实际页面宽度为 639、高度为 636，文档宽度为 624，无横向溢出。抽屉点击和遮罩关闭尚未在这次回合完成，需要下一轮补验。
- 本轮已完成 UI 质感调整。默认以聊天画布为主，背景面板按需打开，去掉对话外框、厚重阴影和装饰性英文标签，输入区和消息区使用更克制的中性层次。

市场服务首次启动时曾因本机缺少 `itsdangerous` 依赖失败，已根据 `requirements-market.txt` 补齐依赖并重新启动。旧 traceback 仍可能留在历史日志中，不代表当前进程状态。

## 交互验证清单

- 桌面 1280×720，确认上下文面板展开与收起、主内容宽度变化和无横向滚动。
- 移动端 639×636，确认输入区不被遮挡、上下文抽屉有遮罩、点击遮罩或 Escape 可关闭。
- 发送一条真实用户输入，确认用户消息入场、发送按钮禁用状态、typing indicator、状态徽标和回复渐进显示。
- 新建第二个对话，确认切换动画、标题更新和第一条对话内容恢复。
- 切回第一条对话，确认消息顺序和上下文没有串线。
- 浏览器控制台无新增 error 或 warning。
- `prefers-reduced-motion: reduce` 下不应保留明显位移动效。

## 前端真实对话适配要点

当前前端通过同源请求 `/api/session` 和 `/api/space/dialogue`，每轮都会提交当前对话的完整消息历史。接口仍返回完整 JSON。后续接入真实流式响应时，继续传递累计文本，避免只显示最后一个增量。

页面会先请求 `/api/session`，保存 CSRF 值和 Cookie，再发送 `/api/space/dialogue`。连续对话必须复用同一个页面会话，第二轮和第三轮才能使用前文中的行业、国家和目标。

## 开发约束提醒

- 先读当前实现再动手，不要重写已经完成的开源聊天适配结构。
- 不要提交密钥、凭证、客户备份、真实订单或内部价格数据。
- AI 建议、草稿、规则检查和真实业务确认必须区分显示。
- 真实价格、可售量、交期和支付状态以业务系统为准。
- 公开部署、真实支付、外发消息、数据迁移和新增后端需要单独授权和验收方案。
- 浏览器、移动端、跨账号和真实 API 未测的部分必须在交付说明中如实标注。
