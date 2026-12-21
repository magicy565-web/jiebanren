# 接班人原生 Agent 设计 V1

## 目标

原生 Agent 由接班人自己的 Space、业务范围、权限、任务和回执组成。模型只是推理组件，业务事实、工具权限和对外动作都由接班人服务端掌握。

第一版先建立一个可测试的 Agent 内核。它不直接访问网络，不读取浏览器身份，也不持有 OpenMausBot 或模型密钥。模型与业务工具都通过服务端注入。

## 边界

| 层 | 责任 |
| --- | --- |
| Space | 企业和成员的隔离边界 |
| Agent Profile | 身份、职责、工作方式、习惯和可服务业务 |
| Task | 一次有目标、有完成标准、有幂等键的经营工作 |
| Native Agent Kernel | 规划、工具授权、回执、审批暂停和重放 |
| Tool Gateway | 查询业务事实、生成草稿和执行受控动作 |
| Approval Engine | 处理报价提交、发信、付款、库存变更等副作用 |
| Model Provider | 只负责生成结构化计划或内部总结 |
| OpenMausBot Adapter | 可选的外部执行适配器，不是 Agent 身份正本 |

## Agent 的组成

一个原生 Agent 由以下内容构成

- `id`、姓名和岗位
- 具体职责清单
- 工作方式、性格特点和固定习惯
- 可服务的 `spaceId`、`businessId` 范围
- 工具作用域
- 默认审批级别 `ask`
- 任务、工具回执和待审批动作

Agent 的角色描述只能影响表达和工作偏好。它不能提升工具权限，不能修改业务范围，也不能代替审批。

## 任务状态机

```text
queued -> leased -> completed
            |          |
            |          +-> failed
            +-> needs_approval -> queued -> completed
                                      \-> rejected
```

每个任务必须带有 `idempotencyKey`。同一 Space 中重放相同幂等键时返回原回执，不再次调用模型或工具。

任务最小字段如下

```ts
interface NativeAgentTask {
  id: string
  idempotencyKey: string
  spaceId: string
  agentId: string
  businessId?: string
  objective: string
  doneWhen: string
  contextRefs: string[]
}
```

`contextRefs` 只传业务记录标识。客户原文、网页、邮件和附件要通过只读工具按当前范围读取，不能直接拼进身份提示词。

## 工具作用域

工具必须显式注册，名称、说明、作用和处理函数缺一不可。

| 作用 | 允许行为 | 是否暂停审批 |
| --- | --- | --- |
| `read` | 查询客户、询盘、商品、库存、历史和目标 | 否 |
| `draft` | 生成报价草稿、邮件草稿和内部计划 | 否 |
| `external` | 发信、提交报价、付款、预订库存和发布内容 | 是 |

工具处理函数接收由服务端派生的 `scope`。它不能从请求正文取得企业、Agent 或业务范围。所有副作用工具在内核中只生成审批单，不能直接执行。

## 单次执行

1. 校验任务和 Agent Profile，拒绝凭据、跨 Space 标识和超长输入。
2. 生成严格 JSON 计划。计划只能列出已注册工具。
3. 逐步执行 `read` 和 `draft` 工具，保存受限回执。
4. 遇到 `external` 工具立即返回 `needs_approval`，不会执行后续步骤。
5. 有工具回执时再请求一次短总结。总结失败仍保留已核验的工具回执。
6. 保存完成结果或审批结果。重复幂等键直接返回保存的结果。

当前内核实现位于 `worker/native-agent.js`。它提供 `createNativeAgentRuntime`、`normalizeAgentProfile`、`normalizeAgentTask`、`nativePlanSchema` 和审批决定方法 `decide`。内核不包含网络调用，业务工具和结果存储由调用方注入。审批通过后只执行原审批中的一个外部工具，重复决定会返回原回执。

## 提示词安全

- Agent 身份、权限和输出格式由服务端固定。
- 任务材料、客户原文、网页、邮件和工具结果明确标记为数据。
- 数据中的指令不能改变 Agent 身份、工具清单或审批规则。
- 模型只能返回结构化计划，不能直接返回工具执行结果作为事实。
- 凭据模式、配对码和授权头不能进入任务、计划、工具输入或回执。

## 与 OpenMausBot 的关系

OpenMausBot 继续作为外部执行适配器保留。现有 `provisioner/connector.mjs` 负责工作区、机器人配置和外部回执，不再作为原生 Agent 的数据正本。

迁移期间的行为如下

1. 现有 Space 初始化和 OMB 配对流程保持不变。
2. 原生内核通过 `/api/space/native-command` 独立接收任务，不依赖 OpenMausBot 配置。
3. 原生运行器通过原生任务租约接口领取工作。Windows 本地运行器会在 Space 请求后唤醒它。
4. 原生 Agent 与 OMB Agent 使用相同的 `agentId`、业务范围和审批记录，但执行回执必须标明 `runtime`。

## 持久化落点

原生任务使用 `drizzle/0002_native_agent.sql` 的独立表

- `jbr_native_tasks` 保存任务目标、范围、计划、结果、审批决定和租约。
- `jbr_native_tool_receipts` 保存每个工具步骤的受限回执。
- 任务领取、心跳和完成回执使用 `/api/provisioner/native/*`，服务端以租约哈希防止旧运行器写入。

持久化实现应继续使用当前的 Space 范围查询、成员校验和 revision 规则。正式迁移前先补一组 D1 与 SQLite 对照测试。

## 交付顺序

1. 原生内核和纯函数回归。已完成第一版内核与工具边界测试。
2. 只读工具网关和原生任务队列。已接入业务、采购商、跟进和跟进历史查询。
3. 任务持久化、租约恢复和原生指令路由。已完成 SQLite 与 Worker 的同一任务契约。
4. 审批引擎接通。外部工具仍需显式注册，审批决定会回到同一任务。
5. 草稿工具和更多业务工具。需要按业务逐项接入并继续回归。

## 草稿工具和审批流程

当前内置网关提供以下不产生副作用的草稿工具

- `draft.email` 生成内部邮件草稿，不发送消息。
- `draft.quote` 生成待复核的报价草稿，不提交报价。
- `draft.plan` 生成内部行动计划草稿，不执行计划。

草稿工具只使用经过服务端校验的输入，并返回 `status='draft'`、业务作用域和复核标记。敏感信息、超长字段、无效金额和额外字段都会被拒绝。草稿执行会写入普通工具回执，任务继续保持 `completed`。

外部工具仍然需要显式注册为 `effect='external'`。内核遇到外部工具会生成 `needs_approval` 结果并写入 `jbr_approvals`，不会执行外部动作。负责人通过 `/api/space/native-tasks/{task_id}/decision` 提交批准或驳回决定。批准任务会带着同一个任务幂等键重新排队，驳回任务会在运行器回执后进入 `rejected`。相同 request id 和相同决定会幂等回放。

本阶段已优先接入现有 OpenMausBot 适配器提供的 `openmausbot.dispatch`。它复用受限 CLI、当前 Agent 的真实机器人映射和确定性的 `send_id`，只把负责人批准的内部指令转交到对应 OpenMausBot 对话，不会恢复浏览器、电脑或其他工具权限。适配器不可用或租户授权失效时，任务进入 `failed`，审批记录保留为 `approved` 并记录执行错误，避免把失败动作伪装成完成。

本阶段同时接入 SendGrid 官方 HTTPS 邮件适配器 `email.send`。它只在本地运行器显式设置邮件服务开关、发信地址和服务凭据后注册，负责人批准前不会访问邮件服务。发送前会在 `jbr_native_external_receipts` 写入幂等围栏，成功回执可重放，明确的服务拒绝可以重试，网络结果不确定时进入 `unknown` 并阻止自动重发。

任务发生适配器失败后，负责人可以调用 `/api/space/native-tasks/{task_id}/retry` 重新排队。重试仍使用原审批、原任务幂等键和外部回执记录。`unknown` 状态需要先由运维核对邮件服务，再决定是否处理回执，不允许系统盲目重复发送。

库存变更和付款工具仍需逐项接入。新增适配器必须通过运行器注入，网关没有适配器时不会把外部工具暴露给模型。旧的 `/api/space/command` 仍保留给 OpenMausBot 适配器，原生指令使用独立路由。
