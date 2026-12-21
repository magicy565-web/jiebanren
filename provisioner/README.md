# 接班人和 OpenMausBot 租户连接器

连接器运行在平台的 Linux Fleet 主机上。接班人服务保存业务线、组织、审批与任务回执。OpenMausBot 保存真实的团队、机器人、模型连接和对话。两边通过受租约保护的任务和独立工作区的授权协作。连接器不监听公网端口。

## 经营者会看到什么

1. 负责人在接班人提交经营想法、企业名称、称呼和管理员邮箱。接班人记录申请并分配稳定的企业编号。这个邮箱仍是用户填写的信息。
2. 连接器向本机 Fleet Agent 申请独立的 OpenMausBot 工作区。只有在 Fleet 报告服务处于 `active` 状态后，页面才会出现企业专属地址。此时尚未配置任何业务机器人。
3. 负责人用同一邮箱在专属地址完成 OpenMausBot 邮箱验证码登录，在“设置 → 设备”中生成一次性完整访问配对码，回到接班人提交。接班人服务直接向该企业的 HTTPS 地址交换会话。连接器验证管理员权限及 OpenMausBot 环境编号。**配对允许管理这个工作区**。负责人可从 OpenMausBot 设备管理撤销授权。配对成功仅说明控制权已授予，不能替代企业资质核验。
4. 负责人在 OpenMausBot 连接自己的模型账号或 API，选好默认模型、供应商计费和限额。在接班人明确点击开始 AI 组建后，连接器才会发起规划。接班人不提供模型额度。一次成功初始化通常需要一次组织规划任务和每位新成员各一次自我介绍，模型服务按经营者的账户规则计费。
5. 连接器创建组织规划师。规划师根据实际目标返回结构化方案。接班人保存方案和摘要值，随后逐人写入部门、岗位、职责、工作方式、性格与习惯。每位成员在同一次对话中返回自我介绍与首份内部工作草案，接班人先记录这份回执，再配置下一位成员。只有招呼的历史对话按原文呈现，缺失结果不补写。组织规划师保留在独立的组织协调部门，在配置记录中可查。
6. 团队全部核验完成后，负责人可进入经营空间，也可进入专属 OpenMausBot。经营指令只交给一个明确指定的已配置机器人。审批表明负责人对内部提案的决定。连接器不会替人点击 OpenMausBot 的工具授权卡，也不会把内部讨论自动变成付款、发信、采购或库存变更。

## 原生 Agent 批准后执行

本地运行器会复用现有的 OpenMausBot 连接器执行原生 Agent 的 `openmausbot.dispatch`。负责人批准后，运行器按当前任务的 Space、Agent 和 onboarding run 查找真实机器人，重新核对机器人仍处于受限配置，再通过 `OpenMausCli.turn` 转交内部指令。任务使用确定性的 `send_id`，完成回执丢失时重试不会创建第二条相同的内部转交。

适配器不会接受模型返回的工作区地址、机器人编号或会话凭据，也不会恢复浏览器、电脑或其他工具权限。工作区授权失效、受限配置被修改或回执无法核对时，任务会失败并保留错误，审批记录会保留已批准状态供负责人核对。

邮件动作使用 `email.send`，由本地运行器通过 SendGrid 官方 HTTPS API 发送纯文本邮件。只有同时设置 `JBR_NATIVE_EXTERNAL_ENABLED=1`、`JBR_NATIVE_EMAIL_PROVIDER=sendgrid`、`JBR_NATIVE_SENDGRID_API_KEY` 和 `JBR_NATIVE_EMAIL_FROM` 时才注册该工具。每个任务在发送前写入外部回执围栏，服务拒绝可通过原生任务重试路由恢复，网络结果不确定时保持 `unknown` 并要求人工核对。

## 部署前提

- 使用 Node.js 24 或更新版本。当前 Windows 安装版 OpenMausBot CLI 为 0.1.213，已用该版本核对命令契约。连接器仅依赖 Node 内置模块。
- 由平台运维准备好 OpenMausBot Fleet 服务、通配符 DNS、HTTPS、租户邮箱登录、工作区隔离和 Fleet Agent 套接字。初始化 Fleet 时使用专用 operator。不要把套接字、管理员凭据或临时目录暴露给浏览器或租户进程。连接器只使用 `GET /health`、`GET /workspaces?statusOnly=true`、`POST /workspaces`，但持有套接字的系统账号本身仍具备更大的运维权限，需要独立保护。
- 接班人服务须已安装同一版本的迁移和受控接口。接班人服务与连接器使用相同的 Fleet 根域名、服务鉴权秘密和 32 字节加密密钥。仅开放授权的服务端路由。Sites 分发器如统一拦截匿名请求，需为 `/api/provisioner/*` 提供保留 Bearer 的服务到服务入口，不能把真人登录 Cookie 转给连接器。
- 建议专用运行目录使用仅属主可读写的临时文件系统。连接器在每次领取后都能从已授权的加密会话恢复。目录不可放在静态站点、代码库或用户上传目录中。进程执行时使用 Unix 权限 0700 的目录和 0600 的文件，Linux 临时会话文件打开后立即解除目录链接。传给 CLI 的是只读描述符路径 `/proc/self/fd/3`。CLI 不继承平台密钥或平台环境。
- **模型兼容性** 由 OpenMausBot 的工具限制能力决定。初始机器人关闭电脑和浏览器、使用 `approval: ask`、`tools.allow: []`。当前 0.1.213 的安装版在本机隔离测试中接受该受限配置，`openai-compat` 可以完成团队同步和指令回执。其他引擎仍需逐项核对是否能关闭全部原生工具。选用不支持的默认引擎时，系统停在“设置模型”，由负责人改选兼容引擎。连接器不会自行放宽权限。升级前在隔离租户复核引擎权限表和 CLI 回执格式。

## 首轮对话的 FastAIToken 服务

匿名首轮对话由单独的 Node 服务处理。Python 市场服务只向容器共享网络中的 `127.0.0.1:8071/dialogue` 转发经过校验的消息。对话服务默认使用 `https://api.fastaitoken.com/v1/chat/completions`。运维可通过 `FASTAI_BASE_URL` 选择 `fastaitoken.com`、`www.fastaitoken.com` 或 `api.fastaitoken.com` 的 HTTPS `/v1` 或 `/api/v1` 端点，服务端会拒绝其他域名、协议和路径。API 凭据只进入对话容器。容器不挂载市场数据库、OpenMausBot 会话凭据或 Fleet 套接字。

部署通过只读秘密文件注入 `JBR_DIALOGUE_SERVICE_TOKEN_FILE` 和 `FASTAI_API_KEY_FILE`。本机调试可分别使用 `JBR_DIALOGUE_SERVICE_TOKEN` 与 `FASTAI_API_KEY`，同一项不能同时配置文件和明文环境变量。必须设置 `FASTAI_MODEL`，并确认它对该 FastAIToken API 密钥可用。模型名称会随账号权限变化，因此 Compose 不提供默认模型。`GET /health` 只报告服务进程可用，不会调用模型或产生费用。

## 环境变量

| 变量 | 内容 |
| --- | --- |
| `JBR_PROVISIONER_URL` | 接班人服务端 HTTPS 源地址，不含路径。仅隔离测试允许 HTTP 回环地址。 |
| `JBR_PROVISIONER_TOKEN` | 平台服务鉴权秘密，32 至 512 个非空白可打印 ASCII 字符。通过主机秘密管理服务注入。 |
| `JBR_OMB_TOKEN_KEK` | 使用标准 Base64 编码的随机 32 字节 AES 密钥。由部署的密钥管理系统提供。 |
| `OPENMAUSBOT_FLEET_DOMAIN` | 连接器和接班人服务的 Fleet 根域名，必须和 Fleet 返回的域名一致。连接器也接受 `OMB_FLEET_DOMAIN`，同时配置时两者须一致。 |
| `OMB_FLEET_SOCKET` | Fleet Agent 的 Unix 套接字绝对路径。 |
| `OMB_CLI_PATH` | 受信任的 `openmausbot.js` 文件的绝对路径。 |
| `JBR_PROVISIONER_DATA_DIR` | 专用私有目录的绝对路径。Linux operator 必须拥有该目录，其他账号不得读取。 |
| `JBR_PROVISIONER_WORKER_ID` | 可选的工作进程标识。 |
| `JBR_PROVISIONER_POLL_MS` | 可选的空闲轮询间隔。默认 2500 毫秒，允许范围 500 至 30000 毫秒。 |
| `FASTAI_BASE_URL` | 可选的 FastAIToken HTTPS API 根地址。默认 `https://api.fastaitoken.com/v1`，仅允许三个 FastAIToken 域名和 `/v1`、`/api/v1` 路径。 |
| `JBR_NATIVE_EXTERNAL_ENABLED` | 可选。设置为 `1` 才会注册本地原生 Agent 的真实外部工具。 |
| `JBR_NATIVE_EMAIL_PROVIDER` | 可选。当前支持 `sendgrid`。 |
| `JBR_NATIVE_SENDGRID_API_KEY` | 可选。SendGrid 服务端 API 密钥，只注入本地运行器进程。 |
| `JBR_NATIVE_EMAIL_FROM` | 可选。已在 SendGrid 验证的发信地址。 |

生产环境使用专门的秘密管理服务或受限的服务管理器注入秘密。不要把用户的配对码、模型凭据或会话粘到命令行、服务定义、日志或代码库。AES-GCM 的关联数据包含企业编号和初始化编号。单独加密的本地凭据使用不同的关联数据。密钥轮换须协调服务端与连接器，切换前确认能解密历史记录或安排重新配对。

## 运行和验证

在已完成以上平台配置的受限 Linux operator 环境进入接班人仓库。

```sh
node provisioner/service.mjs --check
node provisioner/service.mjs --once
node provisioner/service.mjs
```

- `--check` 只检查本机运行限制、CLI 路径、私有文件描述符读写、Fleet 健康与域名，不领取任务，不会产生模型调用。
- `--once` 会真实领取并执行至多一项已授权的工作。首次上线请针对隔离租户验收。
- 无参数时常驻领取。收到 SIGTERM 后完成当前租约再停止领取。主机服务管理器应为正在运行的任务预留足够停止时间。
- 启动前还应检查同名部门或人员冲突。工作区地址只由可信域名与 `jbr-` 加企业编号 SHA-256 前 16 位小写十六进制生成。每次通过当前配对的 HTTPS 会话向租户直接核实管理员身份。连接器不会使用运维账号的桌面登录。
- `--check` 不代表生产网站、D1、邮箱验证码、真实模型与权限全链路已验收。验收时应至少使用两个测试企业，在各自的工作区检查独立的组织、回执和经营指令。切换模型、服务故障、重新登录后分别重试，核对已有企业编号、工作区及机器人均未重复。

## 幂等与恢复

平台每次分配临时租约，连接器每 60 秒续约。续约失败会停止新的写入，并终止本地等待的 CLI。已经提交给 OpenMausBot 的任务可能仍在运行。重新领取后按同一工作区、事件键、用户授权和 `send_id` 恢复已完成步骤。计划正文按严格字段、名称、业务归属、职责和长度逐项校验，并对规范化的 JSON 计算摘要。缺少任何真实介绍或回执时，不报告团队就绪。

| 情形 | 行为与恢复方式 |
| --- | --- |
| Fleet 创建超时 | 重新查询相同标识。没有确定回执时停止，由平台核查原实例，避免再次开通。 |
| 配对权限失效 | 回到授权步骤，使用本企业的新配对码。不同环境编号会停止执行。 |
| 引擎未就绪或不兼容 | 保留工作区，请负责人在 OpenMausBot 设置默认模型后再次点击组建。 |
| OpenMausBot 需要确认 | 由负责人在专属空间原对话处理，之后继续，连接器不代答。 |
| 方案格式无效 | 不创建方案中的部门与机器人。负责人显式重试时才会另行请求规划。 |
| 首份工作草案格式无效 | 保留已核实的工作和成员，重试时只为缺失的介绍另发一次请求。 |
| 机器人权限超出范围 | 每次发起新任务前回读原机器人设置。若权限不符就停止分派，不覆盖经营者对机器人的修改。 |
| 配置冲突 | 新建前核对名称、生成标记和既有回执，已登记的配置有变化则停止。连接器不会清理或批量删除用户的机器人、会话或房间。 |
| 刚创建机器人时中断 | 仅当同一初始化的专用标记、部门与预设检查相符且未记录完成时，允许补齐尚未写完的配置。 |
| 完成请求响应丢失 | 尝试相同请求。已关闭租约返回 409 时转为重新轮询，不向租户重发业务消息。 |

## 本机协议测试

```sh
node --test provisioner/connector.test.mjs
JBR_TEST_OMB_CLI=/absolute/path/to/openmausbot.js node --test provisioner/cli-contract.test.mjs
```

第一组覆盖本地套接字传输、租约、凭据隔离、真实子进程输入输出处理、计划校验、授权门槛和恢复。第二组要求显式提供 CLI 路径，启动实际 OpenMausBot 命令行程序，对接仅监听回环地址的本机 HTTP 测试服务。两个测试均使用临时凭据，不连接个人账号、真实模型或 Fleet 主机。Linux 运行时另有私有文件描述符启动自检。

要复验安装版 OpenMausBot 的 Windows 连接、独立工作区配对和接班人端到端 onboarding，运行：

```powershell
$env:JBR_TEST_OMB_CLI = 'G:\OpenMausBot\resources\server\openmausbot.js'
pnpm run test:openmaus
```

该命令只创建临时 OpenMausBot 工作区和本地模型回环，不读取桌面账号、现有工作区或个人模型凭据。它覆盖 CLI 协议、工作区配对重启、两部门与两位成员的团队同步、首轮工作草案、经营指令和负责人审批回执。

## 生产 operator 自检

Fleet 连接器运行在 Linux Fleet operator 上，和市场、对话 Compose 服务分开部署。它需要访问 OpenMausBot Fleet Agent Unix socket 和安装版 CLI，不能把这两个资源挂到公开的市场容器里。仓库提供 `deploy/provisioner.env.example` 和 `deploy/jiebanren-provisioner.service` 作为 systemd 模板。

首次准备 operator 时，先使用 `deploy/bootstrap-fleet.sh --dry-run` 查看 OpenMausBot Fleet 计划，再由 root 明确运行 `--apply`。Fleet 初始化完成后使用 `deploy/install-provisioner.sh` 安装连接器，配置好 secret 文件后再加 `--start`。两个脚本默认不生成密钥，也不会在 dry run 中创建工作区。

也可以使用统一入口：

```sh
sudo ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env
sudo ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env --apply
sudo ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env --apply --start --model-call
```

在配置好服务域名、服务令牌、AES 密钥、Fleet socket 和 CLI 路径后，先运行只读自检：

```sh
pnpm run check:production
```

自检会核对平台配置、OpenMausBot CLI 版本、Fleet 健康和工作区列表，以及 FastAIToken 的真实模型列表。需要明确验证一次模型补全时再运行：

```sh
pnpm run check:production -- --model-call
```

`--model-call` 只发送无业务内容的短测试请求。自检不会创建 Fleet 工作区、领取接班人任务或修改租户数据。

## 生产配置项

`deploy/production.env.example` 是统一模板。上线前需要填写这些值：

- `OPENMAUSBOT_FLEET_DOMAIN` 是 Fleet 的 DNS 根域名
- `OPENMAUSBOT_FLEET_OPERATOR` 是 Linux 上运行 Fleet Agent 和连接器的非 root 用户
- `JBR_PROVISIONER_URL` 是 Jiebanren 控制平面的 HTTPS 根地址
- `JBR_PROVISIONER_TOKEN_FILE` 是与市场服务相同的 provisioner token 文件
- `JBR_OMB_TOKEN_KEK_FILE` 是与控制平面相同的 32 字节 AES 密钥文件
- `OMB_FLEET_SOCKET` 是 Fleet Agent Unix socket 的绝对路径。OpenMausBot Fleet 默认使用 `/run/openmausbot/fleet.sock`
- `OMB_CLI_PATH` 是安装版 `openmausbot.js` 的绝对路径。使用 `--install-cli` 时统一部署脚本会在安装后自动解析它
- `JBR_PROVISIONER_DATA_DIR` 是连接器的私有数据目录
- `FASTAI_API_KEY_FILE` 是 FastAIToken API 密钥文件
- `FASTAI_MODEL` 是该密钥可用的模型标识
- `FASTAI_BASE_URL` 通常使用 `https://api.fastaitoken.com/v1`

这些值由 `setup-production.sh` 统一读取。只做计划时运行 `--dry-run`，初始化并安装时使用 `--apply`，预检通过后再使用 `--start`。模板仍含有 Fleet 域名、控制平面地址或密钥路径占位项时，统一入口只列出缺项并停止，不会调用 `fleet init`、安装 systemd 服务或启动连接器。使用 `--install-cli` 时可以保留 CLI 路径占位项，脚本会在安装后自动解析路径。
