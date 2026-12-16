# 接班人 · 经营机会市场 V1.1

本轮仅交付一个模块。沿用 V6.1 Git 基线，旧货盘、商城和 Sales Desk 保留，但新版入口不展示。未修改原 Sites、未导入客户数据、未对外部署。用户本轮明确同意前后端共同开发。

## 运行

需要 Python 3.12 或 3.13。安装依赖后在工程根目录启动：

```sh
python -m pip install -r requirements-market.txt
python -m market.app
```

访问 http://127.0.0.1:8765/ 。Windows 可将 `python` 改为 `py -3`；也可安装依赖后双击 `start-market.cmd`。数据库自动创建，默认空市场。旧站启动仍使用原 `build.py` 和 `start-local.py`，不要在同一端口同时运行。

服务端保存于 `local-data/market/market.sqlite3`（SQLite WAL）；`session.key` 为本机自动生成的签名密钥。该目录不得提交到 Git，也不要将密钥或真实客户资料写入前端。备份请停止服务后复制整个数据目录，或者使用 SQLite 在线备份 API。删除目录将清除本地数据。

默认仅绑定回环地址。仅在有明确授权、独立私密测试环境及可信网络时，可设置 `JBR_ALLOW_NETWORK=1` 并通过 `--host` 指定内网地址；此选项不是公网生产部署方案。

## 三角色验收

1. 注册发布方（海外仓、采购商或供货方）。填写实际国家、品类、合作形式、公开摘要、完整条件、授权联系方式、来源和有效期；明确同意公开及授权分享，保存草稿。
2. 草稿仅本人可见，提交后等待人工审核。先使用本地 CLI `python -m market.moderator <审核员邮箱>` 创建独立账号，登录后在「我的业务 → 机会审核」阅读证据、填写理由，批准或退回。批准后另一浏览器可见摘要；退回可修改再提交，已产生历史解锁的机会不可改写；可关闭并另发新版本。旧 V1 已发布但未审核的机会会暂停公开，需重新提交审核，不删除历史。
3. 独立注册经营者账号。试点自动发放 20 测试 Credits。选择国家、行业、类型、关键词；查看摘要及规则检查。
4. 解锁 RFQ 扣 3 Credits，供货或寻找经销商扣 5 Credits；每个账号每条机会只扣一次。完整条款、证据和联系方式通过服务端授权后返回。关闭/过期后不能新解锁或新申请；原解锁者可回看历史内容。
5. 提交合作申请，发布者在自己的业务空间接受或拒绝；经营者可以撤回待处理申请。双方可查看实际状态。
6. 重启服务，核对账号、记录与余额仍存在。没有真实发布时页面显示空状态，不自动填充任何示例。

## 接口与数据

- `GET /api/session`：当前账号、CSRF、模型配置状态、试用额度。
- `POST /api/register`、`/login`、`/logout`：账号认证；账号分为 publisher / operator。
- `GET /api/opportunities`：有效公开摘要，类型/国家/行业/关键字筛选及分页。
- `GET /api/opportunities/{id}`：根据权限返回摘要或完整资料。
- `POST /api/opportunities`、`PATCH /api/opportunities/{id}`、`POST /api/opportunities/{id}/status`：发布方创建、修改草稿、提交审核（`review`，旧 `published` 请求兼容为提交审核）及关闭。
- `GET /api/admin/reviews`、`POST /api/admin/reviews/{id}`：管理员审阅、批准、退回、暂停及查看审阅历史。
- `GET/POST /api/admin/credits`：管理员测试积分流水及带唯一请求编号的增减调整。
- `POST /api/opportunities/{id}/unlock`：事务内检查余额，扣减并写入唯一解锁记录及 Credit 流水。
- `POST /api/opportunities/{id}/apply`、`POST /api/applications/{id}/status`：申请及处理。唯一键防重复申请。
- `GET /api/my/{opportunities,unlocks,credits,applications}`：本人工作空间。
- `POST /api/opportunities/{id}/analysis`：规则检查；明确传入 `model:true` 才请求已配置模型。

所有写操作接受 JSON 并要求会话内 CSRF；密码使用随机盐 scrypt；角色及所有权在后端判断，Cookie 设置 HttpOnly/SameSite。Credit 不是现金、代币或已充值金额，不开放用户自行加余额。应用只信任服务端数据。

## 模型配置（可选）

仅服务端设置，不能写入浏览器或仓库：

- `JBR_AI_URL`：OpenAI-compatible chat completions 的完整 URL。
- `JBR_AI_MODEL`：模型名。
- `JBR_AI_KEY`：模型密钥。

未配置时只提供明确标注的规则检查。模型只在用户主动选择后请求，发送公开摘要（不含独立存储的联系方式、私密条款和证据）。模型不执行外发、下单、扣费或核验。发布方必须避免在公开摘要内填入个人或敏感资料。模型请求失败返回明确错误。此次仅用 mock 验证请求/响应与失败路径，未连接实际模型。

## 测试

```sh
python -m pip install -r requirements-market-test.txt
python -m unittest market.test_market -v
python -m market.http_test
node --check market/web/app.js
python -X utf8 verify-release.py
```

现有 7 组 API 回归：角色和私密数据隔离、发布/申请、并发 Credit、余额不足、有效期、CSRF、重启持久化及模型 mock。独立真实 HTTP 联调通过（前端静态资源可访问及发布方、审核员、经营者独立 cookie 会话贯通）。原四组回归通过。测试数据只写临时数据库，不进入正式数据。

可选浏览器回归：安装 `playwright` 并安装 Chromium 后运行 `python -m market.browser_test`。本轮环境 Chromium 访问本地 HTTP 被管理员策略拦截，不能宣称页面交互、响应式布局已实测通过。脚本保留用于后续独立浏览器验收。

## 上线前缺口

- 海外发布工作台 `/publish-en` 已支持英文表单、提交审核、处理申请；服务端错误仍可能包含中文。阿语、德语、完整国际化尚未实现。
- 自助注册未验证邮箱及企业资质；发布者自述，不属于核验 RFQ。人工资料审核已接入；仍需要邮箱/企业身份核验、举报、风险管理、隐私政策与账户恢复/禁用。
- 试点 Credit 固定 20，不是订阅。正式价格、月度发放、支付服务、退款、发票及防刷需另行定义。现有并发事务与账本可继续复用。
- AI 可选适配器已实现；未实测真实模型。没有后台采集、广告、站外通知、交易支付及履约能力，也不保证成交。
- SQLite 单实例适用于早期试点。公网需 HTTPS、生产进程、可信反向代理、持久数据库/备份、共享限流、会话吊销、可观测性、渗透与隐私合规测试。生产正式部署前必须另行验收。
- 原 V6.1 浏览器账本没有自动迁移；机会市场为独立模块，不会把旧演示商品当成真实机会。

## V1.1 运营边界

管理员必须为单独创建的受控账号（禁止注册者自选审核权限）。审核决定及理由服务端记录。暂停后禁止新解锁、新申请；已解锁用户保留旧资料及历史，不能撤回已经交付的联系方式。测试积分的人工调整可为正或负，禁止负余额和自调；请求编号重放不会重复记账。真实退款政策和自动退款仍未实现。数据库新增表采用 IF NOT EXISTS，旧记录不删除；升级前备份数据目录。
