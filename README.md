# 接班人 · Jiebanren

面向中国供应商与海外经营者的 AI 商业经营和供货分销平台。优先打磨线上产品，不限定行业，不要求购买硬件。

## V1.4 · 一个企业一个 Space

[我的生意](https://jiebanren-business.workspace-617491.chatgpt.site/space) 管理多门业务、多位采购商和独立跟进历史。支持企业成员邀请、分配负责人、日期筛选和业务归档。原申请列表改名「报价记录」。线上企业数据由登录身份和 D1 保存，原生意大厅中的示例数据不会写入企业。原独立市场服务也支持同一套业务操作，使用自己的 SQLite 及原账号。详见 [使用与测试](docs/SPACE-V1.4.md)。

AI 员工执行引擎 OpenMausBot 的接入已经落在 `market/onboarding.py`、`worker/onboarding.js` 和 `provisioner/connector.mjs`。接口约束与部署说明见 [OpenMausBot 适配层设计](docs/OPENMAUSBOT-ADAPTER.md)。

原生 Agent 的身份、只读工具网关、持久化任务、租约和审批回执见 [原生 Agent 设计](docs/NATIVE-AGENT-DESIGN.md)。原生指令走独立路由，旧经营指令继续由 OpenMausBot 适配器处理。

以下为历史版本记录。V1.3 的静态页面说明和早期访问范围不适用于 V1.4 的企业数据。

## 国内工厂前端 V1.3

私密站可在「生意大厅」录入收到的询盘，选品后填写报价。系统按单价和报价数量计算货款，提示单位、数量、起订量、产能及备货期差异。自录询盘支持 Excel 导出、改价留版和本机跟进记录，报价单需要自行发送。示例数据与自录询盘均不写入市场数据库。报价以单品、整数数量、至多两位小数单价计算。每次选择一款，运费和税费由双方另行约定。清除浏览器存储将丢失本地记录。用 `node market/test_offer.cjs` 测试报价规则。

在市场服务中打开 <http://127.0.0.1:8765/factory>。工厂浏览审核通过且仍有效的采购需求，使用经营者账号解锁条件、提交供货方案。在「我的生意」查看处理进度或撤回待确认申请。发布者在原工作台处理申请。每份申请对应一条 RFQ，尚无跨多条需求的长期合作数据库。

私密静态站使用同一套工厂界面，首页加载六条示例，示例申请不会发往市场。原经营台保留在 /owner.html。静态站可从同一浏览器的原货盘选品，导入只更新本地供货资料。两种模式的草稿、收藏、目录及跟进备注均保存在当前浏览器中。在线服务不会加载静态示例。

执行 `python build.py` 构建。安装市场测试依赖后运行 `python -m unittest market.test_factory market.test_market`、`python -m market.http_test` 和 `python verify-release.py`。

## 经营机会市场 V1.1（前后端）

第一阶段仅做真实经营机会市场：发布采购需求、供货合作及经销机会，浏览筛选、规则检查、Credit 解锁、申请及处理。数据由服务端 SQLite 保存；初始市场为空。默认不接外部模型或支付，所有 Credits 为测试积分，新增人工资料审核、英文发布工作台及测试 Credit 调整。审核通过才公开；并非企业身份或需求真实性认证。

```sh
python -m pip install -r requirements-market.txt
python -m market.app
```

打开 <http://127.0.0.1:8765/>。海外发布入口为 <http://127.0.0.1:8765/publish-en>。先用 `python -m market.moderator reviewer@example.invalid` 创建自己控制的审核管理员（交互输入独立密码，示例邮箱可替换），登录后在「我的业务」审核。Windows 安装依赖后也可双击 `start-market.cmd`。旧版入口与代码保留，不自动迁移原浏览器账本。请先阅读 [经营机会市场启动、接口与验收](docs/OPPORTUNITY-MARKET.md)。

## 历史基线：V6.1 Sales Desk

从原接班人 V6.1 导出源码继承，不重建商城、不复制货盘、不修改其他项目。原始 Git 历史未随 Sites 导出，因此这是独立仓库的初始提交，并非原 Sites 提交历史。

| 模块 | 实际状态 |
| --- | --- |
| 商品、分仓库存、分销规则、导入及备份 | 前端本地账本 |
| 英文供货商城、采购申请、预留与出库登记 | 同浏览器业务流程 |
| Sales Desk 选品、组合、报价草稿与原采购篮联动 | 前端实现 |
| 生意地图、Agentive Mail、经营项目 | 保留原有页面；部分使用示例 |
| 跨设备账号鉴权、共享库存、支付、真实物流、模型调用 | 未接通或待核验 |

本版本不是可供真实经销商使用的生产系统。当前本地账本不能作为生产权限隔离或跨设备库存一致性的依据。未授权不得迁移客户信息或对外部署。

## 历史 V6.1 本地运行

需要 Python 3.12+（构建）和 Node.js 24（自动化回归）。

```sh
python3 -X utf8 build.py
python3 -X utf8 start-local.py
```

Windows 使用 `py -3` 替代 `python3`。构建后也可双击 `start-windows.cmd`。本地服务仅绑定 `127.0.0.1:8765`。

- 供应商：<http://127.0.0.1:8765/#stock>
- 分销：<http://127.0.0.1:8765/#distribution>
- 英文商城：<http://127.0.0.1:8765/store.html>
- Sales Desk：<http://127.0.0.1:8765/store.html#sales>

## 回归测试

```sh
python3 -X utf8 verify-release.py
```

临时目录独立构建，校验脚本语法，运行经营、货盘、采购和 Sales Desk 四组测试。此 Git 版本忽略生成的 `dist/` 和原站部署绑定；原交接文档的 `--original` 校验仅适用于原始 ZIP 发行包，不能用于 Git 工作树。

## 历史开发顺序（暂缓，新版优先经营机会市场）

1. 统一供应商货盘、经销商授权与真实服务契约。
2. 实现跨设备读价、下单、预留与履约状态的闭环，保留本地备份和测试。
3. 在原商城内改进海外经营者体验、数字商品盒子与独立商品目录。
4. 接入实时 AI 导购、报价工具、RFQ 及营销事务。
5. 在前述业务成立后，再验证智能样品盒与实体终端。

请先读 [AGENTS.md](AGENTS.md)、[初始开发路线](docs/ROADMAP.md) 和 [V6.1 历史](docs/V6.1-history.md)。原始交接文件见 [V6.1 handoff](docs/V6.1-handoff.md)；其中的文件路径、旧部署地址和归档校验描述属于原发行包，现行启动步骤以本 README 为准。
