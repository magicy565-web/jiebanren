# Business App Schema 验证切片

当前工程已有 Space、机会市场、Onboarding、Native Agent 和 OpenMausBot 控制面。这份切片增加 Business App 协议层和商品、库存、报价服务路径，保留现有 Space 与 Agent 控制面。

## 目录

- `packages/business-schema/index.mjs` 保存可持久化的 Business App 规范和严格校验。
- `packages/component-registry/index.mjs` 保存 ProductGallery、LiveInventory、QuoteBuilder 的可序列化组件契约。
- `packages/business-api/index.mjs` 连接同源 Space API 和商品、库存、报价路径，并校验租户范围与响应字段。
- `packages/business-compiler/index.mjs` 负责 Puck Data、Business App 和 A2UI v1.0 `createSurface` 之间的静态转换。
- `packages/business-runtime/index.mjs` 提供受限的渲染和动作分发边界，动作只能交给服务端注入的处理器。
- `packages/business-compiler/compile.test.mjs` 覆盖转换、旧 `zones`、稳定 ID、绑定、动作、未知组件和不可序列化值。
- `packages/business-runtime/runtime.test.mjs` 覆盖数据模型、权限和幂等动作回执。

## 中间规范

Business App 至少包含以下字段：

```json
{
  "type": "BusinessApp",
  "schemaVersion": 1,
  "businessId": "business_001",
  "version": 1,
  "rootId": "root",
  "nodes": [
    { "id": "root", "type": "Root", "props": {}, "slots": { "children": ["gallery"] } }
  ],
  "bindings": [],
  "actions": [],
  "editorSource": { "type": "puck", "data": {} },
  "compiler": { "schemaVersion": 1, "a2uiVersion": "1.0", "registryVersion": "business-v1" }
}
```

`nodes` 是有稳定 ID 的组件图。`slots` 保存父子关系，`bindings` 保存业务数据来源，`actions` 保存后端动作和授权描述。编辑器原始数据与编译版本分别保存，避免把 Puck 的编辑器信息混入运行时组件树。

## Puck 到 A2UI

- Puck `content` 和 Slot 字段会被展平为 Business App 节点图。
- 旧 Puck `zones` 仍可读取，新的 Slot 数据优先使用父组件 `props` 中的嵌套组件数组。
- `{$binding: "/catalog/products"}` 会生成 A2UI `{"@path":"/catalog/products"}`。
- `{$action: "request_quote"}` 会生成 A2UI `action.event`。
- `createSurface` 始终包含唯一的 `root` 组件和扁平 adjacency list。
- 未注册组件、查询绑定和函数值会在编译阶段失败，不进入发布产物。

## A2UI 到 Puck

静态 `createSurface` 可以按注册表恢复为 Puck Data。未知组件默认拒绝，导入选项可以显式允许锁定占位组件。A2UI 中的动作事件和数据绑定可以恢复，业务权限仍以 Business App 中的动作描述和服务端授权为准。

## 组件注册表与 Business API

第一批组件的契约集中在 `packages/component-registry/index.mjs`。ProductGallery 读取 `catalog.read`，LiveInventory 读取 `inventory.read`，QuoteBuilder 使用 `quote.preview` 和需要审批的 `quote.submit`。

`packages/business-api/index.mjs` 先请求当前会话的 `/api/space`，用服务端返回的 Space 业务列表复核 `businessId`。通过复核后，商品读取使用 `/api/space/{spaceToken}`，库存读取使用 `/api/space/{spaceToken}/inventory`，供货摘要使用 `/api/space/{spaceToken}/supply`，报价预览调用 `/api/space/{spaceToken}/quote-ticket`，提交采购申请调用 `/api/space/{spaceToken}/checkout`，申请状态使用 `/api/space/{spaceToken}/quote-requests/{id}`。这些路径同时由本地 `market` 服务和 Worker 端 Business API 提供。

`spaceToken` 使用现有 `jbr_spaces.id`。一个 Space 有多个未归档业务时必须传 `business_id`，服务端会再次校验当前成员与业务范围。适配器只返回组件公开字段，不把原始成本字段或采购商列表放入组件数据模型，也不会回退到 `fixtures/` 或浏览器账本。

`0006_business_commerce.sql` 只创建商品、库存、设置、报价票据和报价申请表，不写入示例商品。真实商品和库存需要由后续导入或管理流程写入这些表。

报价提交会创建 `jbr_approvals` 中的 `kind='quote'` 审批，审批来源在 Space 快照中标为 `business_api`。当前业务必须有已就绪的 onboarding run 和已问候、绑定该业务的 Agent。负责人继续使用现有 `/api/space/approvals/{approval_id}/decision` 决策，批准后报价申请状态变为 `approved`。

## 当前边界

这一步还没有接入 Puck Editor、A2UI React Renderer 或 AG-UI 流式事件。QuoteBuilder 提交先进入现有 Space 审批表，由负责人决策，提交路径不会直接调用模型或 OpenMausBot，也不会创建支付、订单或履约记录。运行时的动作处理器仍由调用方注入，报价申请的幂等键由服务端按 Space 持久化。

## 验证

```sh
pnpm test:business-app
pnpm test
py -3 -m unittest market.test_business_api market.test_space
```

当前 `pnpm test` 包含原有 Space 回归、Worker Business API 回归和这组 Business App 转换测试。
