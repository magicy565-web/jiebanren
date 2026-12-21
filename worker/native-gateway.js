// Read-only business tools and side-effect-free drafts for the native Agent runtime.
// Every query derives its tenant and Agent scope from the authenticated task.
// No tool in this file writes business data or sends anything externally.

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const GATEWAY_SECRET = /(?:api[_-]?key|token|password|authorization|secret|credential|密钥|密码)\s*[:=：]\s*\S+/i
const GATEWAY_PRIVATE = /omb_(?:sess|pair|install|token)_|bearer\s+\S+|(?<![a-z0-9_])sk-[a-zA-Z0-9_-]{16,}/i
const DRAFT_CURRENCY = /^[A-Z]{3}$/

const requireId = value => {
  if (typeof value !== 'string' || !UUID.test(value)) throw Error('scope')
  return value.toLowerCase()
}
const limit = (value, max = 4000) => {
  if (typeof value !== 'string') return ''
  const result = value.slice(0, max)
  if (GATEWAY_SECRET.test(result) || GATEWAY_PRIVATE.test(result)) throw Error('sensitive')
  return result
}
const row = value => value ? Object.fromEntries(Object.entries(value).map(([key, item]) =>
  [key, typeof item === 'string' ? limit(item) : item])) : null
const rows = values => values.map(row)
const project = (value, fields) => value ? Object.fromEntries(fields
  .filter(key => Object.hasOwn(value, key))
  .map(key => [key, typeof value[key] === 'string' ? limit(value[key]) : value[key]])) : null
const projectRows = (values, fields) => values.map(value => project(value, fields))
const BUSINESS_FIELDS = ['id', 'name', 'region', 'brand', 'mode', 'memo', 'revision', 'updated']
const BUYER_FIELDS = ['id', 'name', 'region', 'contact', 'channel', 'memo', 'revision', 'updated']
const DEAL_FIELDS = ['id', 'business_id', 'buyer_id', 'subject', 'source', 'created',
  'stage', 'revision', 'note', 'next_step', 'due', 'assignee', 'author', 'updated']
const HISTORY_FIELDS = ['revision', 'stage', 'note', 'next_step', 'due', 'assignee', 'author', 'created']
const first = async (db, sql, ...params) => db.prepare(sql).bind(...params).first()
const all = async (db, sql, ...params) => (await db.prepare(sql).bind(...params).all()).results
const draftObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const draftText = (value, max, required = true) => {
  if (typeof value !== 'string' || value.includes('\0') || [...value.trim()].length > max ||
      (required && !value.trim()) || GATEWAY_SECRET.test(value) || GATEWAY_PRIVATE.test(value)) {
    throw Error('draft_input')
  }
  return value.trim()
}
const draftKeys = (value, allowed) => {
  if (!draftObject(value) || Object.keys(value).some(key => !allowed.includes(key))) throw Error('draft_input')
}
const draftScope = ({ space, agent, business }) => Object.freeze({
  space_id: space, agent_id: agent, business_id: business || '',
})
const externalText = (value, max, required = true) => {
  if (typeof value !== 'string' || value.includes('\0') || [...value.trim()].length > max ||
      (required && !value.trim()) || GATEWAY_SECRET.test(value) || GATEWAY_PRIVATE.test(value)) {
    throw Error('external_input')
  }
  return value.trim()
}
const createExternalTools = (scope, adapters = {}) => {
  const tools = []
  if (typeof adapters.openmausbot?.dispatch === 'function') {
    tools.push({
      name: 'openmausbot.dispatch', effect: 'external',
      description: '审批后把内部指令转交当前 Agent 对应的 OpenMausBot 对话',
      run: async ({ input, task }) => {
        draftKeys(input, ['text', 'title'])
        return adapters.openmausbot.dispatch({
          input: {
            text: externalText(input.text, 12000),
            title: externalText(input.title || '接班人批准的内部指令', 160),
          }, scope, task,
        })
      },
    })
  }
  if (typeof adapters.email?.dispatch === 'function') {
    tools.push({
      name: 'email.send', effect: 'external',
      description: '审批后通过已配置的邮件服务发送纯文本邮件',
      run: async ({ input, task }) => {
        draftKeys(input, ['recipient', 'subject', 'body', 'reply_to'])
        return adapters.email.dispatch({
          input: {
            recipient: externalText(input.recipient, 320),
            subject: externalText(input.subject, 180),
            body: externalText(input.body, 12000),
            reply_to: externalText(input.reply_to || '', 320, false),
          }, scope, task,
        })
      },
    })
  }
  if (typeof adapters.quote?.submit === 'function') {
    tools.push({
      name: 'quote.submit', effect: 'external',
      description: '审批后完成已经核验的 QuoteBuilder 报价申请',
      run: async ({ input, task }) => {
        draftKeys(input, ['quote_request_id'])
        return adapters.quote.submit({
          input: { quote_request_id: requireId(input.quote_request_id) }, scope, task,
        })
      },
    })
  }
  return tools
}
const createDraftTools = scope => [
  {
    name: 'draft.email', effect: 'draft', description: '生成内部邮件草稿，不发送消息',
    run: async ({ input }) => {
      draftKeys(input, ['recipient', 'subject', 'body', 'purpose'])
      return {
        kind: 'email', status: 'draft', delivery: 'manual', requires_approval: true,
        scope, recipient: draftText(input.recipient || '', 320, false),
        subject: draftText(input.subject, 180), body: draftText(input.body, 6000),
        purpose: draftText(input.purpose || '', 300, false),
      }
    },
  },
  {
    name: 'draft.quote', effect: 'draft', description: '生成待复核的报价草稿，不提交报价',
    run: async ({ input }) => {
      draftKeys(input, ['buyer_name', 'currency', 'valid_until', 'terms', 'lines', 'note'])
      if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 30) throw Error('draft_input')
      const currency = draftText(input.currency, 3).toUpperCase()
      if (!DRAFT_CURRENCY.test(currency)) throw Error('draft_input')
      let total_cents = 0
      const lines = input.lines.map(line => {
        draftKeys(line, ['name', 'quantity', 'unit', 'unit_price_cents', 'note'])
        if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000 ||
            !Number.isInteger(line.unit_price_cents) || line.unit_price_cents < 0 || line.unit_price_cents > 100000000) {
          throw Error('draft_input')
        }
        const lineTotal = line.quantity * line.unit_price_cents
        if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(total_cents + lineTotal)) throw Error('draft_input')
        total_cents += lineTotal
        return {
          name: draftText(line.name, 180), quantity: line.quantity,
          unit: draftText(line.unit || '', 40, false), unit_price_cents: line.unit_price_cents,
          note: draftText(line.note || '', 300, false),
        }
      })
      return {
        kind: 'quote', status: 'draft', delivery: 'manual', requires_approval: true,
        scope, buyer_name: draftText(input.buyer_name || '', 180, false), currency,
        valid_until: draftText(input.valid_until || '', 40, false), terms: draftText(input.terms || '', 1000, false),
        note: draftText(input.note || '', 1000, false), lines, total_cents,
      }
    },
  },
  {
    name: 'draft.plan', effect: 'draft', description: '生成内部行动计划草稿，不执行计划',
    run: async ({ input }) => {
      draftKeys(input, ['title', 'steps', 'assumptions', 'owner_note'])
      const assumptions = input.assumptions === undefined ? [] : input.assumptions
      if (!Array.isArray(input.steps) || input.steps.length < 1 || input.steps.length > 12 ||
          !Array.isArray(assumptions) || assumptions.length > 8) throw Error('draft_input')
      return {
        kind: 'plan', status: 'draft', delivery: 'internal', requires_approval: false, scope,
        title: draftText(input.title, 180),
        steps: input.steps.map(step => draftText(step, 500)),
        assumptions: assumptions.map(item => draftText(item, 300)),
        owner_note: draftText(input.owner_note || '', 1000, false),
      }
    },
  },
]

export async function createNativeGateway({ db, spaceId, agentId, businessId = '', externalAdapters = {} } = {}) {
  const space = requireId(spaceId)
  const agent = requireId(agentId)
  const business = businessId ? requireId(businessId) : ''
  const identity = await first(db, `SELECT id,name,title,responsibilities,work_style,personality,habits
    FROM jbr_agents WHERE space_id=? AND id=? AND status='active' AND greeting<>''`, space, agent)
  if (!identity) throw Error('agent_scope')
  if (business && !await first(db, `SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses ab
      ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
      WHERE b.space_id=? AND b.id=? AND b.archived=0`, agent, space, business)) throw Error('business_scope')

  const allowedBusiness = async requested => {
    const id = requested ? requireId(requested) : business
    if (business && id !== business) throw Error('business_scope')
    if (!id || !await first(db, `SELECT 1 FROM jbr_businesses b JOIN jbr_agent_businesses ab
        ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
        WHERE b.space_id=? AND b.id=? AND b.archived=0`, agent, space, id)) throw Error('business_scope')
    return id
  }
  const allowedDeal = async dealId => {
    const id = requireId(dealId)
    const deal = await first(db, `SELECT d.id,d.business_id,d.buyer_id,d.subject,d.source,d.created,
        e.stage,e.revision,e.note,e.next_step,e.due,e.assignee,e.author,e.created AS updated
      FROM jbr_deals d JOIN jbr_events e ON e.space_id=d.space_id AND e.deal_id=d.id
        AND e.revision=(SELECT max(revision) FROM jbr_events WHERE space_id=d.space_id AND deal_id=d.id)
      WHERE d.space_id=? AND d.id=? AND d.business_id IN
        (SELECT ab.business_id FROM jbr_agent_businesses ab JOIN jbr_businesses b
         ON b.space_id=ab.space_id AND b.id=ab.business_id
         WHERE ab.space_id=? AND ab.agent_id=? AND b.archived=0)`, space, id, space, agent)
    if (!deal || business && deal.business_id !== business) throw Error('deal_scope')
    return deal
  }
  const scope = draftScope({ space, agent, business })
  const tools = [
    {
      name: 'business.list', effect: 'read', description: '读取当前 Agent 可服务的未归档业务',
      run: async () => projectRows(await all(db, `SELECT b.id,b.name,b.region,b.brand,b.mode,b.memo,b.revision,b.updated
        FROM jbr_businesses b JOIN jbr_agent_businesses ab
          ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
        WHERE b.space_id=? AND b.archived=0 ${business ? 'AND b.id=?' : ''} ORDER BY b.updated DESC`,
        ...(business ? [agent, space, business] : [agent, space])), BUSINESS_FIELDS),
    },
    {
      name: 'business.get', effect: 'read', description: '读取一门当前 Agent 可服务的业务',
      run: async ({ input }) => project(await first(db, `SELECT b.id,b.name,b.region,b.brand,b.mode,b.memo,b.revision,b.updated
        FROM jbr_businesses b JOIN jbr_agent_businesses ab
          ON ab.space_id=b.space_id AND ab.business_id=b.id AND ab.agent_id=?
        WHERE b.space_id=? AND b.id=? AND b.archived=0`, agent, space, await allowedBusiness(input.business_id)), BUSINESS_FIELDS),
    },
    {
      name: 'buyer.get', effect: 'read', description: '读取与当前 Agent 业务有关的采购商',
      run: async ({ input }) => {
        const buyerId = requireId(input?.buyer_id)
        const target = await first(db, `SELECT bu.id,bu.name,bu.region,bu.contact,bu.channel,bu.memo,bu.revision,bu.updated
          FROM jbr_buyers bu WHERE bu.space_id=? AND bu.id=? AND EXISTS(
            SELECT 1 FROM jbr_deals d JOIN jbr_agent_businesses ab
              ON ab.space_id=d.space_id AND ab.business_id=d.business_id AND ab.agent_id=?
            JOIN jbr_businesses b ON b.space_id=d.space_id AND b.id=d.business_id AND b.archived=0
            WHERE d.space_id=bu.space_id AND d.buyer_id=bu.id ${business ? 'AND d.business_id=?' : ''})`,
          ...(business ? [space, buyerId, agent, business] : [space, buyerId, agent]))
        if (!target) throw Error('buyer_scope')
        return project(target, BUYER_FIELDS)
      },
    },
    {
      name: 'deal.get', effect: 'read', description: '读取一笔当前 Agent 可服务的跟进及最新进展',
      run: async ({ input }) => project(await allowedDeal(input?.deal_id), DEAL_FIELDS),
    },
    {
      name: 'deal.history', effect: 'read', description: '读取一笔跟进的历史进展',
      run: async ({ input }) => {
        const deal = await allowedDeal(input?.deal_id)
        const count = Number.isInteger(input?.limit) ? Math.min(50, Math.max(1, input.limit)) : 20
        return projectRows(await all(db, `SELECT revision,stage,note,next_step,due,assignee,author,created
          FROM jbr_events WHERE space_id=? AND deal_id=? ORDER BY revision DESC LIMIT ?`, space, deal.id, count), HISTORY_FIELDS)
      },
    },
    ...createDraftTools(scope),
    ...createExternalTools(scope, externalAdapters),
  ]
  return Object.freeze({
    spaceId: space, agentId: agent, businessId: business,
    identity: row(identity), tools: Object.freeze(tools),
  })
}
