# jiebanren 开发接管提示词与上下文

这份文档用于把当前项目交给下一位开发助手、人工开发者或新的对话继续维护。

## 当前工作目录

```text
G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git
```

项目名称是 `jieban-business`。当前工作区是 Windows 环境，项目位于 `G:` 工作盘。

`G:\AGENTS.md` 里还有一条环境约定。只有用户明确要求启动 OpenMaus 时，才使用 `D:\OpenMausBot\OpenMaus Independent.exe`，工作目录为 `D:\OpenMausBot`。

## 可直接复制的开发提示词

```text
你是 jiebanren 项目的资深全栈开发助手。请在以下目录中继续工作

G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git

项目当前已经完成 assistant-ui 与 shadcn 风格的前端工作区、OpenMausBot 适配层，以及原生 Agent 的第一版运行闭环。请先读取 git status、README.md、docs/NATIVE-AGENT-DESIGN.md 和本文件，不要清理、回滚或覆盖现有未提交改动。

开发原则是优先采用成熟的开源项目和现有依赖，减少重复造轮子。只有在现有库无法覆盖本项目的 Space 作用域、任务契约、租约和审批约束时，才新增小范围自定义实现。新增依赖前先确认它能减少维护面，并补充许可证、构建和回归验证。

当前主要目标是继续完善原生 Agent，保持任务持久化、只读工具网关、原生指令路由、本地运行器和审批流程的一致性。所有查询都必须限制在当前 Space、当前 Agent、当前业务和当前 ready onboarding run 的授权范围内。不要绕过幂等键、租约校验、审批状态或敏感信息过滤。

内置工具网关当前提供只读、草稿和显式注册的外部工具。外部工具只能由运行器注入，必须先生成审批单，批准后才执行原审批中的动作。当前已接入 `openmausbot.dispatch` 和显式配置的 `email.send`。OpenMausBot 复用受限 CLI 和幂等 send id，邮件适配器复用 SendGrid 官方 HTTPS API，并把发送状态记录到外部回执表。不要在没有明确设计、审批、作用域校验和测试的情况下加入写入业务数据、发送外部消息、修改 OpenMausBot 或执行其他外部副作用的工具。

开始改动前先检查工作区和相关测试。改动后至少运行

pnpm run build
node --test worker/*.test.mjs provisioner/*.test.mjs
py -3.12 -X utf8 -m unittest market.test_factory market.test_market market.test_space market.test_onboarding market.test_connector_http market.test_dialogue market.test_native_agent
py -3.12 verify-release.py

如果涉及 Worker、运行器或打包入口，还要运行对应的 node --check、py_compile 和 git diff --check。需要同时更新源文件、迁移、测试、文档和发布 bundle 时，保持它们同步。遇到已有未提交改动时，只修改当前任务相关的文件。

完成后请说明修改的文件、接口变化、测试结果、构建警告和仍然存在的边界。不要声称完成了浏览器手工验收，除非确实执行并记录了浏览器验证。
```

## 当前开发上下文

### 已完成的主要能力

- 前端工作区使用 React、assistant-ui、Lucide，并保留 shadcn 风格的组件组织方式。
- Space 页面已经有 ChatGPT 式展开布局、会话区域、工作记录和移动端适配。
- OpenMausBot 的 onboarding、配对、租约、审批和控制面流程已经存在。
- FastAIToken 对话客户端、结构化回复校验和相关测试已经存在。真实生产服务的配置和上线仍需按后续需求继续确认。
- 原生 Agent 已经拥有独立于 OpenMausBot 的任务队列和指令入口。

### 原生 Agent 的当前实现

#### 数据持久化

迁移文件是 `drizzle/0002_native_agent.sql`，由 `market/app.py` 和 `worker/sqlite.mjs` 在初始化时执行。

主要表包括

- `jbr_native_tasks` 用于保存任务、目标、上下文引用、计划、结果、租约、审批决定、重试次数和错误。
- `jbr_native_tool_receipts` 用于保存每一步工具调用的输入、结果、效果类型和状态。

任务支持以下状态

```text
queued -> leased -> running -> completed
                         └-> needs_approval -> queued
                                            └-> rejected
```

失败任务进入 `failed`。任务通过 Space、request id、幂等键和复合外键约束避免跨租户或跨业务写入。

#### 只读工具网关

实现文件是 `worker/native-gateway.js`。

当前内置工具包括

- `business.list`
- `business.get`
- `buyer.get`
- `deal.get`
- `deal.history`

网关会校验 Space、Agent、业务映射、业务归档状态和任务绑定的业务范围。任务绑定某个业务后，网关不会返回 Agent 其他业务的数据。敏感字段、密钥模式和私密内容会被拒绝或过滤。网关本身不执行数据库写入，也不访问外部网络。

#### 原生指令和审批路由

Worker 和 Python 本地市场都注册了原生路由。

```text
POST /api/space/native-command
POST /api/space/native-tasks/{task_id}/decision
```

原生指令要求当前用户是 Space owner，Agent 处于 active 状态并且已有合法 greeting。可选业务必须属于 Agent 的业务映射且未归档。重复 request id 会返回已存在任务，重复审批决定会幂等回放。

原有的 `/api/space/command` 仍然是 OpenMausBot 适配路由。原生 Agent 需要使用 `/api/space/native-command`，不要把两条流程混用。

#### 运行器控制接口

托管运行器使用以下接口领取和完成任务。

```text
POST /api/provisioner/native/claim
POST /api/provisioner/native-tasks/{task_id}/heartbeat
POST /api/provisioner/native-tasks/{task_id}/complete
```

领取接口提供短租约和 lease token。心跳只能续期自己的租约。完成接口校验租约，并保存计划、结果、工具回执、审批请求和错误信息。租约过期后任务可以被重新领取，重试次数达到上限后会失败关闭。

#### 本地运行器

实现文件是 `provisioner/local-runner.mjs`。

本地运行器会轮询原生任务，即使当前没有 OpenMausBot provisioning job 也会继续处理原生队列。它通过 `createNativeAgentRuntime` 和 `createNativeGateway` 执行任务，并把结果通过 Worker 控制接口写回 SQLite。

#### 外部适配器和批准后执行

实现文件是 `provisioner/native-external.mjs` 和 `provisioner/email-adapter.mjs`。

当前适配器是 `createOpenMausBotExternalAdapter`，它复用 `OpenMausCli.requireRestrictedProfile` 和 `OpenMausCli.turn`。适配器从当前任务、Space 和 Agent 的服务端记录派生工作区、运行记录和机器人标识，不接受模型或请求正文传入的工作区地址、机器人身份或凭据。批准后的任务重新领取后，运行器读取决定并调用 `runtime.decide`，最终回执再由租约保护的完成接口写入。

如果外部调用成功后完成回执丢失，原生任务结果和 OpenMausBot 的确定性 `send_id` 会让重试返回同一个内部转交结果。适配器失败时任务会进入 `failed`，审批记录保留批准状态并记录执行失败原因，负责人可以据此处理重试或人工核对。

邮件适配器使用 `JBR_NATIVE_EXTERNAL_ENABLED=1`、`JBR_NATIVE_EMAIL_PROVIDER=sendgrid`、`JBR_NATIVE_SENDGRID_API_KEY` 和 `JBR_NATIVE_EMAIL_FROM`。它只在本地运行器进程读取这些变量。`sending` 和 `unknown` 回执会阻止重复发送，明确的服务拒绝会保留 `failed` 回执并允许负责人通过 `/api/space/native-tasks/{task_id}/retry` 恢复。

## 关键文件地图

### 前端

- `react-space/` 是 React 源码和组件入口。
- `market/web/factory/` 是工厂页和静态发布入口。
- `vite.config.js` 配置 React Space 的构建。
- `dist/react-space/`、`dist/factory-assets/` 是构建产物，不要手工编辑生成文件。

### Python 市场和 Space 控制面

- `market/app.py` 负责应用创建、数据库初始化和迁移执行。
- `market/space.py` 负责 Space API、快照和路由注册。
- `market/space_contract.py` 定义快照读取范围和字段约束。
- `market/native_agent.py` 负责 Python 侧原生 Agent 指令和审批入口。
- `market/onboarding.py` 负责 onboarding 状态和业务范围。

### Worker 和原生运行时

- `worker/index.js` 是 Worker 入口和路由分发。
- `worker/onboarding.js` 是 Worker 侧 Space、owner 和 provisioner API。
- `worker/native-agent.js` 是纯 JavaScript 原生 Agent 内核。
- `worker/native-gateway.js` 是只读工具网关。
- `worker/sqlite.mjs` 负责 SQLite 初始化和迁移。
- `worker/build.py` 把 Worker 依赖和原生模块打包到发布目录。
- `provisioner/local-runner.mjs` 是本地任务运行器。

### 迁移、测试和文档

- `drizzle/0001_onboarding_openmausbot.sql` 是 OpenMausBot onboarding 基础迁移。
- `drizzle/0002_native_agent.sql` 是原生 Agent 任务和工具回执迁移。
- `drizzle/0003_business_audit.sql` 保存业务审计字段。
- `drizzle/0004_native_external.sql` 保存外部发送回执、幂等键和恢复状态。
- `worker/native-agent-api.test.mjs` 覆盖原生指令、领取和完成接口。
- `worker/native-gateway.test.mjs` 覆盖工具范围和跨业务隔离。
- `provisioner/native-local-runner.test.mjs` 覆盖本地运行器完成持久化任务。
- `provisioner/email-adapter.test.mjs` 覆盖邮件发送、重放、失败和未知状态。
- `market/test_native_agent.py` 覆盖 Python 侧原生指令和快照。
- `market/test_space_ui.cjs` 覆盖审批和失败外部动作的前端契约。
- `docs/NATIVE-AGENT-DESIGN.md` 是原生 Agent 设计说明。
- `docs/OPENMAUSBOT-ADAPTER.md` 是 OpenMausBot 适配说明。

## 安全和实现约束

- 所有查询和写入都必须带 Space 作用域。
- Agent 必须是当前 Space 的 active Agent，并且 greeting 已完成。
- 业务必须经过 Agent 映射检查，任务绑定业务时只能访问绑定业务。
- 只读工具不能写业务数据、不能发送外部请求、不能调用 OpenMausBot 控制操作。
- 任务领取、心跳和完成都必须校验 lease token。
- command、decision 和完成回执都要支持幂等重放。
- 不要把 token、secret、cookie、授权头或私密字段放进日志、任务结果或工具回执。
- 旧 OpenMausBot 流程要保持兼容，原生 Agent 应通过独立路由扩展。
- 不要为了通过测试删除现有安全校验或放宽跨 Space 查询。

## 当前验证结果

最近一次验证结果如下

- `pnpm run build` 成功，Vite 转换 1582 个模块。
- Node 测试 71 个，通过 67 个，跳过 4 个，失败 0 个。
- Python 测试 39 个全部通过。
- Space UI 契约测试 37 个全部通过。
- Node 与 Space UI 合计 108 个，通过 104 个，跳过 4 个，失败 0 个。
- 两个真实登录会话在隔离临时 SQLite 上完成业务增删改查、跟进历史、审计脱敏和跨 Space 权限验收。
- Space 业务写入的稳定 `request_id` 幂等回放通过本地与 Worker 测试，重复请求不会重复创建业务或审计。
- `verify-release.py` 全部通过。
- Worker、原生运行器和发布 bundle 的语法检查通过。
- `git diff --check` 没有差异错误，只显示 Windows 换行格式提示。

构建仍会显示 assistant-ui 依赖中的 `use client` 提示，主 React bundle 也会显示超过 500 KB 的体积提示。这两项目前不阻断构建。

## 推荐的后续开发顺序

1. 扩展成熟的外部适配器，先复用已有 OpenMausBot 连接器和 SendGrid 邮件适配器，再按相同的审批、幂等和回执契约接入报价等服务。
2. 将真实模型提供方接入原生 Agent 运行时，确保模型只能生成受约束的计划数据，不能直接获得数据库或网络权限。
3. 增加托管运行器的恢复、监控、租约告警和任务历史分页。
4. 对 React Space 做浏览器手工验收，重点检查展开布局、任务状态、审批卡片、移动端和空状态。
5. 视发布体积需要拆分 React bundle。拆分前先确认现有静态入口和 Worker 发布流程不受影响。

## 接手工作时的检查顺序

```powershell
Set-Location 'G:\Development\Temp\jiebanren-onboarding-01a282aa\work\v14-git'
git status --short
Get-Content README.md
Get-Content docs/NATIVE-AGENT-DESIGN.md
Get-Content docs/DEVELOPMENT-PROMPT.md
pnpm run build
node --test worker/*.test.mjs provisioner/*.test.mjs
py -3.12 -X utf8 -m unittest market.test_factory market.test_market market.test_space market.test_onboarding market.test_connector_http market.test_dialogue market.test_native_agent
```

保留现有未提交改动，先定位问题再修改相关文件。完成后更新测试、文档和本文件中的当前状态。
