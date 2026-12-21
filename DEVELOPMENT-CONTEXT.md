# Jiebanren 开发交接上下文

这份文档用于把当前项目交给新的开发者或新的编码会话继续开发。文档包含可直接复制的开发提示词、当前目录、产品背景、现有代码状态、开源替代方案、接口契约、验证方式和完成标准。

## 可直接复制的开发提示词

~~~text
你正在继续开发 Jiebanren 接班人项目。

先阅读当前项目根目录的 AGENTS.md 和 DEVELOPMENT-CONTEXT.md。所有操作都在下面的仓库目录中完成：

G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git

用户已经明确要求把当前半成品的自制 ChatGPT 式界面替换成成熟的开源项目。不要继续堆叠自制 UI，不要只做静态仿制，也不要留下只能展示而不能联调的页面。

当前首选开源基线是 Vercel 的 vercel/ai-chatbot。源码已下载到：

G:\Development\Temp\open-source\chatbot-main

该项目带有 Apache-2.0 LICENSE，包含 Next.js、React、Tailwind、shadcn/ui 风格组件、聊天消息、侧栏、会话滚动、建议卡片和输入框等完整实现。使用时保留并随代码分发其 LICENSE。实际接入前要阅读源码和依赖，不能假设默认页面可以直接运行。

请按以下顺序完成工作：

1. 阅读现有实现并保留工作树中已有的修改。不要 reset、clean、覆盖历史功能，也不要修改其他仓库。
2. 运行现有回归，记录基线结果。
3. 以 vercel/ai-chatbot 的真实组件为 UI 基础，建立可维护的前端入口。优先复用其 components/ui、components/ai-elements 和聊天布局组件。
4. 让新前端继续使用 Jiebanren 现有业务接口，重点接通 /api/space/dialogue。不要把 Vercel 项目的登录、数据库、示例账号或默认模型服务直接带入生产代码。
5. 保留 Jiebanren 的企业空间、业务记录、权限、CSRF、会话和现有商品流程。开源项目只替换聊天界面和交互层，不能改变业务数据含义。
6. 对话请求必须传递真实的消息历史，遵守后端对 1 到 16 条消息、单条最多 4000 字、总计最多 12000 字、最后一条必须是 user 的约束。
7. 后端返回的 reply、goal、enterprise、alias、ready、local、model、suggestions、preview 等字段要正确显示。模型未连接、限流、鉴权失败和接口错误要给出明确状态。
8. 注意 /api/space/dialogue 的同源检查。前端最终访问该接口时，浏览器请求必须保持与业务页面同源，并携带现有会话行为。不要把 43823 和 8765 的跨源请求当作已经解决。
9. 不使用虚构商品、虚构订单、虚构价格、虚构 AI 执行结果或示例数据来掩盖接口没有接通。
10. 完成后运行构建、Node 回归、Python 回归和 release 校验，并如实报告哪些场景已经在浏览器和移动端验证，哪些还没有验证。

完成标准：

- 新页面使用来自开源项目的真实聊天组件，而不是手写一个相似外观。
- /space 在现有业务入口下可打开。
- 自然多轮对话可以提交真实消息历史并展示真实服务端响应或明确错误。
- 桌面端和窄屏布局可用，侧栏、会话区、输入区和滚动行为正常。
- 现有市场和企业空间功能没有回归。
- 构建与测试通过，开源 LICENSE 和来源说明保留。
- 最后说明改动文件、启动命令、预览地址、测试结果以及未完成项。
~~~

## 当前开发目录

| 项目 | 路径 |
| --- | --- |
| 当前 Git 仓库 | G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git |
| 当前分支 | codex/onboarding-openmausbot |
| 最近记录的提交 | 8d031f6 Update Site source |
| 已下载的开源候选项目 | G:\Development\Temp\open-source\chatbot-main |
| 当前自制 React 页面 | react-space\ |
| 市场服务和路由 | market\ |
| Worker 端逻辑和回归 | worker\ |
| 构建输出 | dist\ |
| 项目文档 | docs\ |
| 数据库迁移 | drizzle\ |

开发时的工作目录应保持为：

~~~text
G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git
~~~

## 产品背景

Jiebanren 是面向中国供应商与海外经营者的 AI 商业经营和供货分销平台。当前版本重点是一个企业一个 Space，支持企业成员、业务、采购商、跟进记录、报价记录和 AI 经营顾问。

当前仓库的主要约束来自 AGENTS.md：

- 本仓库是接班人唯一开发入口，不要修改其他项目或另建演示商城。
- 先阅读当前实现并运行原回归，保留现有入口、商品、价格、库存、报价和采购记录。
- 以真实货盘和经营者输入为准，不用示例填补空库存，不编造商品、订单、收益或 AI 执行结果。
- 经营者可以配置行业、国家、区域、商品、渠道和规则，不要把示例行业写死。
- 前端开发与真实服务对接优先。
- 新增真实支付、公开部署、外发、数据迁移或其他高影响服务时，需要明确授权和验收方案。
- 不把客户备份、密钥、凭证、真实订单或内部价格数据提交到 Git。
- AI 建议和草稿必须明确标注，真实价格、可售量、交期和支付状态由业务系统确认。
- 功能变更需要通过现有回归和新增针对性测试。浏览器、移动端、跨账号或真实 API 未测的部分必须如实说明。

## 当前前端状态

仓库之前已经做过一轮 @assistant-ui/react 和 shadcn 风格的自制 React 页面：

- react-space/src/main.jsx
- react-space/src/styles.css
- react-space/src/components/ui.jsx
- market/web/factory/react-space.js
- market/web/factory/react-space.css
- market/web/factory/react-space-boot.js
- market/web/factory/factory.html
- market/app.py 中的 /factory-assets/{name} allowlist

这套页面曾经可以构建并显示两栏式 Space，但用户已经明确判断这属于半成品，要求直接使用其他成熟开源项目替代。因此后续开发不要继续扩展这套自制实现，也不要把图标、按钮或布局继续手写成另一个仿制版本。需要逐步迁移到可追溯的开源聊天界面，并明确哪些旧文件仍然保留作为兼容入口，哪些文件会被替换或删除。

根项目的 package.json 当前是 Vite + React 结构：

- pnpm run build 会执行 Vite 构建，再执行 scripts/run-python.mjs build.py
- pnpm run build:react 只构建 React
- pnpm test 当前执行 node --test worker/space.test.mjs
- 主要前端依赖是 @assistant-ui/react、react、react-dom、lucide-react
- 根项目当前没有直接安装 Next.js 运行时

Vercel 项目的默认入口依赖登录、数据库和历史会话。不要把默认的认证和数据库链路未经适配地复制进 Jiebanren。推荐建立一个清晰的独立前端目录，例如 frontend/chatbot，或者在确认现有 Vite 入口可以安全承载源码后再做最小迁移。无论采用哪种方式，都要保留开源来源和 LICENSE，并让最终 /space 入口仍由现有业务服务管理。

## 已选开源替代项目

当前选定的开源基线是：

- 项目：vercel/ai-chatbot
- 本地源码：G:\Development\Temp\open-source\chatbot-main
- 许可证：Apache License 2.0
- 主要技术：Next.js、React、Tailwind CSS、shadcn/ui 风格组件、AI SDK
- 可复用目录：components/ui、components/ai-elements、components/chat、hooks、lib

已确认该源码包含完整聊天界面组件，包括：

- 会话侧栏和会话布局
- 消息展示和滚动容器
- 输入框、附件区域和提交状态
- 建议问题
- shadcn 风格 Button、Textarea、ScrollArea 等组件

当前已完成与 Jiebanren 的正式整合。默认 Vercel 项目的认证、数据库、历史记录和模型供应商链路没有直接搬入，页面保留其开源组件组合，并用薄适配层连接 Jiebanren 现有会话和 /api/space/dialogue。

## 现有对话接口

Python 市场服务在 market/dialogue.py 注册以下接口：

### 服务状态

~~~http
GET /api/space/dialogue/status
~~~

返回：

~~~json
{ "configured": true }
~~~

configured: false 表示服务端还没有配置模型服务，前端必须显示清楚的不可用状态。

### 提交对话

~~~http
POST /api/space/dialogue
Content-Type: application/json
~~~

请求体：

~~~json
{
  "request_id": "uuid",
  "messages": [
    { "role": "user", "content": "我想了解当前业务机会" },
    { "role": "assistant", "content": "请告诉我行业和目标市场" },
    { "role": "user", "content": "我想先看华东区域的真实需求" }
  ]
}
~~~

后端约束：

- 消息数量为 1 到 16 条。
- 每条消息最多 4000 字。
- 全部消息合计最多 12000 字。
- 只接受 user 和 assistant 角色。
- 最后一条消息必须是 user。
- 必须在当前业务页面同源访问。
- 对未配置模型、限流、超时和上游失败返回明确 HTTP 错误。

成功响应可能包含：

~~~json
{
  "reply": "经营顾问的真实回复",
  "goal": "当前识别到的经营目标",
  "enterprise": "企业名称",
  "alias": "空间别名",
  "ready": false,
  "local": false,
  "model": "已配置的模型名称",
  "suggestions": [
    { "title": "查看真实需求", "prompt": "请列出当前可核验的采购需求" }
  ],
  "preview": [
    { "name": "任务名称", "task": "任务说明" }
  ]
}
~~~

前端不能假定所有可选字段一定存在，也不能把 preview 当作已执行结果。服务端没有配置模型时，不要用前端假回复替代。

### 同源和会话注意事项

/api/space/dialogue 会检查请求的 Origin 和 sec-fetch-site。直接把页面放在 http://127.0.0.1:3001，再从浏览器跨源请求 http://127.0.0.1:43823 或 http://127.0.0.1:8765，会触发拒绝。

推荐方案是让最终页面和接口保持同源，或者让现有市场服务提供同源反向代理。独立 Next 开发端口可以用于开发，但必须明确配置代理和会话转发，并在真实业务入口下验证，不能只验证独立端口的视觉效果。

## 推荐实施顺序

1. 阅读 AGENTS.md、README.md、docs/SPACE-V1.4.md 和本文件。
2. 检查当前工作树，不要删除或覆盖已有未提交修改。
3. 运行现有构建和回归，记录基线。
4. 从 G:\Development\Temp\open-source\chatbot-main 复制或抽取真实组件，保留 LICENSE 和来源说明。
5. 建立清晰的 Jiebanren 聊天入口，避免依赖 Vercel 项目的默认用户、数据库和示例数据。
6. 接入同源的 /api/space/dialogue 和 /api/space/dialogue/status。
7. 使用真实消息历史完成自然多轮对话。
8. 验证桌面端、窄屏、键盘输入、滚动、加载中、错误、服务未配置和多轮消息。
9. 运行完整构建和回归。
10. 在交接说明中列出已完成、未完成、启动命令、预览地址和测试结果。

## 构建和验证

根项目常用命令：

~~~powershell
pnpm run build
pnpm run build:react
pnpm test
python -m unittest market.test_factory market.test_market
python -m market.http_test
python verify-release.py
~~~

如果新增了聊天前端独立工作区，还要在该工作区运行：

~~~powershell
pnpm install
pnpm build
~~~

运行本地市场服务时，遵循项目现有启动方式：

~~~powershell
python -m pip install -r requirements-market.txt
python -m market.app
~~~

默认市场服务地址是：

~~~text
http://127.0.0.1:8765/
~~~

之前的临时 React 预览曾经使用过：

~~~text
http://127.0.0.1:43823/space?rev=preview
~~~

这个地址属于临时预览记录。重新开发时先检查端口和当前启动脚本，不要假定旧进程仍在运行。

上一次自制 UI 变更记录中的验证结果是：

- Vite 构建成功。
- Node 测试 92 个，其中 88 个通过，4 个跳过，没有失败。
- Python 测试 36 个通过。
- verify-release.py 通过。

这些结果是历史基线。完成开源项目替换后必须重新执行，不能直接沿用。

## 当前工作树提醒

当前工作树包含大量已有修改和未跟踪文件，涉及：

- market/
- worker/
- react-space/
- dist/
- docs/
- drizzle/
- deploy/
- provisioner/
- shared/
- 测试和构建脚本

这些文件属于当前开发上下文。后续开发应进行定点修改，不要使用 git reset --hard、git clean -fd 或其他会丢失现有工作的操作。

## 完成后必须报告

完成工作时请在最终说明中写清楚：

- 采用了哪个开源项目和版本或提交。
- 开源 LICENSE 放在哪里。
- 新增、替换和保留了哪些文件。
- /space 的真实访问地址。
- 业务接口的实际联调地址。
- 是否完成自然多轮对话。
- 桌面端和移动端是否验证。
- 构建、Node、Python 和 release 校验结果。
- 仍然存在的限制，尤其是模型服务、认证、数据库、跨源和未覆盖的浏览器场景。

## 本次接入结果

本次已完成 Vercel AI Chatbot 风格的 /space 接入：

- react-space/src/vendor/vercel-ai-chatbot/ 保存开源组件适配层、来源说明和 Apache-2.0 LICENSE。
- react-space/src/main.jsx 使用开源的 Button、Textarea、Message、Conversation、Suggestion 和 AuthForm 组件组合页面。
- 登录和注册界面使用开源 AuthForm 结构，提交到 Jiebanren 现有的 /api/login 和 /api/register。
- 对话请求继续提交到同源 /api/space/dialogue，前端不会编造 AI 回复。
- market/web/factory/react-space-boot.js 让 /space 在旧工厂渲染器之前接管页面。
- 旧 assistant-ui 入口已经从前端源码移除，根项目直接依赖也已清理。
- pnpm run build 已通过，Node、Space UI、Python、HTTP 和 release 回归均已通过。
- 无头 Edge 已检查桌面和移动端页面。移动端默认收起侧栏，桌面端显示 ChatGPT 式工作区侧栏。
- 使用不含业务数据的两轮同源测试消息验证了 /api/space/dialogue，返回 HTTP 200、真实 reply 和模型字段。
