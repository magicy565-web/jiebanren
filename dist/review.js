const SEED={
  "/api/session": {
    "authenticated": true
  },
  "/api/admin/dashboard": {
    "dealers": [
      {
        "id": "eed4efa6ad26e772790cc8e6",
        "name": "Tampa Outdoor Supply (demo)",
        "region": "Tampa Bay, Florida",
        "website": "https://tampa-outdoor.example.invalid",
        "contact": "Category buyer (fictional)",
        "email": "buyer@example.invalid",
        "profile": "Fictional pool and outdoor living retailer. Explore case-based stone fulfillment.",
        "stage": "first_order",
        "created": 1797159033,
        "suppressed": false,
        "evidence": [
          {
            "id": "a40c8e3ce1cf6cf4a492beb0",
            "dealer": "eed4efa6ad26e772790cc8e6",
            "url": "https://tampa-outdoor.example.invalid/catalog",
            "excerpt": "DEMO FIXTURE: sells pool equipment and patio products; complementary stone products are a hypothesis. No real buyer research.",
            "verified": 1,
            "created": 1797159033
          }
        ]
      },
      {
        "id": "6d0de1c57ab5db12a9c59092",
        "name": "Gulf Patio (demo)",
        "region": "St. Petersburg",
        "website": "https://gulf-patio.example.invalid",
        "contact": "",
        "email": "",
        "profile": "Fictional candidate. No verified buying intent.",
        "stage": "invited",
        "created": 1797159033,
        "suppressed": false,
        "evidence": [
          {
            "id": "3f1df4aa65958df25fa33cd7",
            "dealer": "6d0de1c57ab5db12a9c59092",
            "url": "https://gulf-patio.example.invalid/catalog",
            "excerpt": "Fictional sample: patio furniture and outdoor living retail.",
            "verified": 1,
            "created": 1797159033
          }
        ]
      },
      {
        "id": "909b58e7b0f984448304a015",
        "name": "Clearwater Garden (demo)",
        "region": "Clearwater",
        "website": "https://clearwater-garden.example.invalid",
        "contact": "",
        "email": "",
        "profile": "Fictional candidate. No verified buying intent.",
        "stage": "discovered",
        "created": 1797159033,
        "suppressed": false,
        "evidence": []
      },
      {
        "id": "18adf183a6ca72e3941e9915",
        "name": "Lakeland Outdoor (demo)",
        "region": "Lakeland",
        "website": "https://lakeland-outdoor.example.invalid",
        "contact": "",
        "email": "",
        "profile": "Fictional candidate. No verified buying intent.",
        "stage": "discovered",
        "created": 1797159033,
        "suppressed": false,
        "evidence": []
      }
    ],
    "offers": [
      {
        "id": "8f85719752d13cccdcf5b46d",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "token": "982NDy3JPFRGCZXz3SFfN4PTyhejNmIZscf6tq3sQus",
        "state": "published",
        "proposal": {
          "evidence_ids": [
            "a40c8e3ce1cf6cf4a492beb0"
          ],
          "generator": "rules",
          "headline": "Expand your product range, not your inventory.",
          "rationale": "Explore complementary natural stone products with a proposed local, per-case fulfillment model. Product fit and commercial terms require confirmation.",
          "skus": [
            "coping",
            "pavers",
            "tiles"
          ]
        },
        "created": 1797159033,
        "expires": 1799751033,
        "mail_state": "ready"
      },
      {
        "id": "4adc0fddd4adbdd5433743a8",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "token": "QyzI1aKp0GLo4LMt477xN8GgDERl8Q6P15Tt1HiMvtM",
        "state": "published",
        "proposal": {
          "evidence_ids": [
            "3f1df4aa65958df25fa33cd7"
          ],
          "generator": "rules",
          "headline": "Expand your product range, not your inventory.",
          "rationale": "Explore complementary natural stone products with a proposed local, per-case fulfillment model. Product fit and commercial terms require confirmation.",
          "skus": [
            "pavers",
            "tiles"
          ]
        },
        "created": 1797159033,
        "expires": 1799751033,
        "mail_state": "ready"
      }
    ],
    "intents": [
      {
        "id": "territory-fixture-act",
        "offer": "8f85719752d13cccdcf5b46d",
        "payload": {
          "action": "activation",
          "quantity": 1,
          "question": "",
          "retail_price": 120,
          "sku": "coping",
          "zip": "33602"
        },
        "quote": {
          "currency": "USD",
          "estimated": true,
          "freight_cents": 2300,
          "goods_cents": 6500,
          "margin_cents": 3200,
          "name": "Limestone pool coping",
          "quantity": 1,
          "retail_price": 120.0,
          "revenue_cents": 12000,
          "sku": "coping",
          "total_cents": 8800,
          "zip": "33602"
        },
        "created": 1797159033,
        "processed": 1,
        "dealer": "eed4efa6ad26e772790cc8e6",
        "automatic": "Your request to explore dealer activation is recorded. Identity and channel terms require supplier review.",
        "reviewed": ""
      }
    ],
    "tasks": [
      {
        "id": "1add30b748b6d4f716c0367f",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "source": "intent:territory-fixture-act",
        "kind": "activation",
        "state": "pending",
        "detail": "Verify dealer identity and approve channel terms before opening a space. Limestone pool coping / 1 case(s), ZIP 33602. Estimated wholesale + freight: $88.00.",
        "due": 1797159033,
        "created": 1797159033
      },
      {
        "id": "3dbdf74410dc2de22412a4f9",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "source": "order:territory-fixture-order",
        "kind": "order_review",
        "state": "pending",
        "detail": "Review simulated order territory-fixture-order before reserving stock.",
        "due": 1797159033,
        "created": 1797159033
      },
      {
        "id": "037d1f62419a2c33aa80f44f",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "source": "delivered:territory-fixture-order",
        "kind": "aftercare",
        "state": "pending",
        "detail": "Check simulated delivery outcome and identify useful replenishment support.",
        "due": 1797159033,
        "created": 1797159033
      },
      {
        "id": "00c1d9e01e0f73d5b85d1834",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "source": "conversation:ops-ui-message-1",
        "kind": "conversation_review",
        "state": "pending",
        "detail": "Review card conversation message; verify identity, relevance and actual cooperation intent.",
        "due": 1797159033,
        "created": 1797159033
      }
    ],
    "followups": [
      {
        "id": "3e30a033df2259ee6dc04a64",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "source": "unanswered:territory-fixture-act",
        "kind": "unanswered_request",
        "state": "scheduled",
        "detail": "Review unresolved activation request; prepare a verified answer. No automatic outbound contact.",
        "due": 1797245433,
        "created": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "c22ba0873ddbbe22886228df",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "source": "conversation-unanswered:ops-ui-message-1",
        "kind": "conversation_review",
        "state": "scheduled",
        "detail": "Review unanswered conversation message; do not send automatic email.",
        "due": 1797245433,
        "created": 1797159033,
        "updated": 1797159033
      }
    ],
    "spaces": [
      {
        "id": "370005cef00edc965dff8ac0",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "token": "PqrR7omA33F6zavSg7-ZWi3ZY6VN1rYjeG_pqSLBxiQ",
        "state": "active",
        "created": 1797159033
      }
    ],
    "orders": [
      {
        "id": "territory-fixture-order",
        "space": "370005cef00edc965dff8ac0",
        "quote": {
          "currency": "USD",
          "estimated": true,
          "freight_cents": 2300,
          "goods_cents": 6500,
          "margin_cents": 3200,
          "name": "Limestone pool coping",
          "quantity": 1,
          "retail_price": 120.0,
          "revenue_cents": 12000,
          "sku": "coping",
          "total_cents": 8800,
          "zip": "33602"
        },
        "state": "delivered",
        "created": 1797159033,
        "dealer": "eed4efa6ad26e772790cc8e6",
        "fulfillment_mode": null
      }
    ],
    "inventory": [
      {
        "category": "Pool edge",
        "cost": 65,
        "default_sale": 120,
        "description": "A complementary product line for pool contractors and outdoor living retailers.",
        "id": "coping",
        "name": "Limestone pool coping",
        "shipping_per_unit": 8,
        "stock": 47,
        "unit": "case / 4 pieces"
      },
      {
        "category": "Outdoor paving",
        "cost": 85,
        "default_sale": 145,
        "description": "Extend a landscape or patio catalog with natural stone finishes.",
        "id": "pavers",
        "name": "Natural stone pavers",
        "shipping_per_unit": 12,
        "stock": 36,
        "unit": "case"
      },
      {
        "category": "Patio surfaces",
        "cost": 45,
        "default_sale": 120,
        "description": "A smaller pack format for outdoor surface projects and repairs.",
        "id": "tiles",
        "name": "Outdoor stone tiles",
        "shipping_per_unit": 6,
        "stock": 72,
        "unit": "case"
      }
    ],
    "audit": [
      {
        "id": 23,
        "kind": "category.assessed",
        "subject": "301035a4b08670e09f0c8cb1",
        "detail": "Reviewed evidence only; intent unknown",
        "created": 1797159033
      },
      {
        "id": 22,
        "kind": "category.assessed",
        "subject": "45acdd7e499196e8f59a1df5",
        "detail": "Reviewed evidence only; intent unknown",
        "created": 1797159033
      },
      {
        "id": 21,
        "kind": "conversation.received",
        "subject": "ops-ui-message-1",
        "detail": "card",
        "created": 1797159033
      },
      {
        "id": 20,
        "kind": "offer.published",
        "subject": "4adc0fddd4adbdd5433743a8",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 19,
        "kind": "offer.drafted",
        "subject": "4adc0fddd4adbdd5433743a8",
        "detail": "rules",
        "created": 1797159033
      },
      {
        "id": 18,
        "kind": "evidence.imported",
        "subject": "6d0de1c57ab5db12a9c59092",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 17,
        "kind": "territory.dealer_assigned",
        "subject": "9aaf3e156f2587136823bf11",
        "detail": "18adf183a6ca72e3941e9915",
        "created": 1797159033
      },
      {
        "id": 16,
        "kind": "dealer.created",
        "subject": "18adf183a6ca72e3941e9915",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 15,
        "kind": "territory.dealer_assigned",
        "subject": "50ab62ff36f63e5c1c21f5eb",
        "detail": "909b58e7b0f984448304a015",
        "created": 1797159033
      },
      {
        "id": 14,
        "kind": "dealer.created",
        "subject": "909b58e7b0f984448304a015",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 13,
        "kind": "territory.dealer_assigned",
        "subject": "5d69029b6e480f5936aeab03",
        "detail": "6d0de1c57ab5db12a9c59092",
        "created": 1797159033
      },
      {
        "id": 12,
        "kind": "dealer.created",
        "subject": "6d0de1c57ab5db12a9c59092",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 11,
        "kind": "order.delivered",
        "subject": "territory-fixture-order",
        "detail": "SIMULATION",
        "created": 1797159033
      },
      {
        "id": 10,
        "kind": "order.shipped",
        "subject": "territory-fixture-order",
        "detail": "SIMULATION",
        "created": 1797159033
      },
      {
        "id": 9,
        "kind": "order.reserved",
        "subject": "territory-fixture-order",
        "detail": "SIMULATION",
        "created": 1797159033
      },
      {
        "id": 8,
        "kind": "order.requested",
        "subject": "territory-fixture-order",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 7,
        "kind": "space.activated",
        "subject": "370005cef00edc965dff8ac0",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 6,
        "kind": "agent.planned",
        "subject": "territory-fixture-act",
        "detail": "activation",
        "created": 1797159033
      },
      {
        "id": 5,
        "kind": "intent.explicit",
        "subject": "8f85719752d13cccdcf5b46d",
        "detail": "activation",
        "created": 1797159033
      },
      {
        "id": 4,
        "kind": "offer.published",
        "subject": "8f85719752d13cccdcf5b46d",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 3,
        "kind": "offer.drafted",
        "subject": "8f85719752d13cccdcf5b46d",
        "detail": "rules",
        "created": 1797159033
      },
      {
        "id": 2,
        "kind": "evidence.imported",
        "subject": "eed4efa6ad26e772790cc8e6",
        "detail": "",
        "created": 1797159033
      },
      {
        "id": 1,
        "kind": "dealer.created",
        "subject": "eed4efa6ad26e772790cc8e6",
        "detail": "",
        "created": 1797159033
      }
    ],
    "metrics": {
      "explicit_requests": 1,
      "active_spaces": 1,
      "delivered_orders": 1
    }
  },
  "/api/admin/operations": {
    "mode": "local rule-based pilot; internal plans only",
    "as_of": 1797159033,
    "policy": {
      "id": 1,
      "goal": "建立区域经销网络，推进已明确的合作请求",
      "capacity": 6,
      "interval_minutes": 15,
      "state": "running",
      "next_run": 1797159933,
      "revision": 1
    },
    "latest": {
      "id": "b3249d81e84ea54c2a009155",
      "created": 1797159033,
      "trigger": "manual",
      "revision": 1,
      "goal": "建立区域经销网络，推进已明确的合作请求",
      "capacity": 6,
      "available": 8
    },
    "plan": [
      {
        "actions": [
          {
            "detail": "Review card conversation message; verify identity, relevance and actual cooperation intent.",
            "due": 1797159033,
            "id": "00c1d9e01e0f73d5b85d1834",
            "kind": "conversation_review",
            "label": "处理商业对话",
            "page": "conversations",
            "priority": 91,
            "reason": "已记录客户主动消息或对话复核；不能仅凭打开邮件认定意向。",
            "source": "task",
            "current": true
          }
        ],
        "dealer": "6d0de1c57ab5db12a9c59092",
        "due": 1797159033,
        "key": "dealer:6d0de1c57ab5db12a9c59092",
        "name": "Gulf Patio (demo)",
        "priority": 91,
        "region": "St. Petersburg",
        "territory": "5d69029b6e480f5936aeab03",
        "current_count": 1
      },
      {
        "actions": [
          {
            "detail": "Check simulated delivery outcome and identify useful replenishment support.",
            "due": 1797159033,
            "id": "037d1f62419a2c33aa80f44f",
            "kind": "aftercare",
            "label": "复核模拟履约与销售支持",
            "page": "commerce",
            "priority": 78,
            "reason": "已记录模拟签收；不是实际销售证明。",
            "source": "task",
            "current": true
          },
          {
            "detail": "Verify dealer identity and approve channel terms before opening a space. Limestone pool coping / 1 case(s), ZIP 33602. Estimated wholesale + freight: $88.00.",
            "due": 1797159033,
            "id": "1add30b748b6d4f716c0367f",
            "kind": "activation",
            "label": "复核已激活合作的待办结案",
            "page": "followups",
            "priority": 58,
            "reason": "合作空间已经激活；不要重复开通，复核原待办。",
            "source": "task",
            "current": true
          },
          {
            "detail": "Review simulated order territory-fixture-order before reserving stock.",
            "due": 1797159033,
            "id": "3dbdf74410dc2de22412a4f9",
            "kind": "order_review",
            "label": "复核订单待办结案",
            "page": "followups",
            "priority": 58,
            "reason": "订单状态已变化；不要重复提交、预留或发货。",
            "source": "task",
            "current": true
          }
        ],
        "dealer": "eed4efa6ad26e772790cc8e6",
        "due": 1797159033,
        "key": "dealer:eed4efa6ad26e772790cc8e6",
        "name": "Tampa Outdoor Supply (demo)",
        "priority": 78,
        "region": "Tampa",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "current_count": 3
      },
      {
        "actions": [
          {
            "detail": "核验企业与品类证据：Lakeland Outdoor (demo)。仅生成内部经营行动，不自动对外触达。",
            "due": 1797159033,
            "id": "d3dfd85070727052901310e4",
            "kind": "research",
            "label": "核验目标企业",
            "page": "research",
            "priority": 42,
            "reason": "现有企业资料尚不足以确定合作意向。",
            "source": "territory",
            "current": true
          }
        ],
        "dealer": "18adf183a6ca72e3941e9915",
        "due": 1797159033,
        "key": "dealer:18adf183a6ca72e3941e9915",
        "name": "Lakeland Outdoor (demo)",
        "priority": 42,
        "region": "Lakeland",
        "territory": "9aaf3e156f2587136823bf11",
        "current_count": 1
      },
      {
        "actions": [
          {
            "detail": "核验企业与品类证据：Clearwater Garden (demo)。仅生成内部经营行动，不自动对外触达。",
            "due": 1797159033,
            "id": "435cf44ffbb0515a88dd2ec5",
            "kind": "research",
            "label": "核验目标企业",
            "page": "research",
            "priority": 42,
            "reason": "现有企业资料尚不足以确定合作意向。",
            "source": "territory",
            "current": true
          }
        ],
        "dealer": "909b58e7b0f984448304a015",
        "due": 1797159033,
        "key": "dealer:909b58e7b0f984448304a015",
        "name": "Clearwater Garden (demo)",
        "priority": 42,
        "region": "Clearwater",
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "current_count": 1
      },
      {
        "actions": [
          {
            "detail": "目标合作空间 1 家；当前候选 0 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033,
            "id": "e3745034737063ae5f2b0fbb",
            "kind": "prospect",
            "label": "补充区域候选企业",
            "page": "territory",
            "priority": 35,
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "source": "territory",
            "current": true
          }
        ],
        "dealer": null,
        "due": 1797159033,
        "key": "region:3b182593c5020acee7fc376c",
        "name": "Sarasota",
        "priority": 35,
        "region": "Sarasota",
        "territory": "3b182593c5020acee7fc376c",
        "current_count": 1
      },
      {
        "actions": [
          {
            "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033,
            "id": "48b63d605e1d7e9196e52886",
            "kind": "prospect",
            "label": "补充区域候选企业",
            "page": "territory",
            "priority": 35,
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "source": "territory",
            "current": true
          }
        ],
        "dealer": null,
        "due": 1797159033,
        "key": "region:50ab62ff36f63e5c1c21f5eb",
        "name": "Clearwater",
        "priority": 35,
        "region": "Clearwater",
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "current_count": 1
      }
    ],
    "queue": [
      {
        "key": "dealer:6d0de1c57ab5db12a9c59092",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "territory": "5d69029b6e480f5936aeab03",
        "name": "Gulf Patio (demo)",
        "region": "St. Petersburg",
        "actions": [
          {
            "source": "task",
            "id": "00c1d9e01e0f73d5b85d1834",
            "kind": "conversation_review",
            "priority": 91,
            "label": "处理商业对话",
            "page": "conversations",
            "reason": "已记录客户主动消息或对话复核；不能仅凭打开邮件认定意向。",
            "detail": "Review card conversation message; verify identity, relevance and actual cooperation intent.",
            "due": 1797159033
          }
        ],
        "priority": 91,
        "due": 1797159033
      },
      {
        "key": "dealer:eed4efa6ad26e772790cc8e6",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "name": "Tampa Outdoor Supply (demo)",
        "region": "Tampa",
        "actions": [
          {
            "source": "task",
            "id": "037d1f62419a2c33aa80f44f",
            "kind": "aftercare",
            "priority": 78,
            "label": "复核模拟履约与销售支持",
            "page": "commerce",
            "reason": "已记录模拟签收；不是实际销售证明。",
            "detail": "Check simulated delivery outcome and identify useful replenishment support.",
            "due": 1797159033
          },
          {
            "source": "task",
            "id": "1add30b748b6d4f716c0367f",
            "kind": "activation",
            "priority": 58,
            "label": "复核已激活合作的待办结案",
            "page": "followups",
            "reason": "合作空间已经激活；不要重复开通，复核原待办。",
            "detail": "Verify dealer identity and approve channel terms before opening a space. Limestone pool coping / 1 case(s), ZIP 33602. Estimated wholesale + freight: $88.00.",
            "due": 1797159033
          },
          {
            "source": "task",
            "id": "3dbdf74410dc2de22412a4f9",
            "kind": "order_review",
            "priority": 58,
            "label": "复核订单待办结案",
            "page": "followups",
            "reason": "订单状态已变化；不要重复提交、预留或发货。",
            "detail": "Review simulated order territory-fixture-order before reserving stock.",
            "due": 1797159033
          }
        ],
        "priority": 78,
        "due": 1797159033
      },
      {
        "key": "dealer:18adf183a6ca72e3941e9915",
        "dealer": "18adf183a6ca72e3941e9915",
        "territory": "9aaf3e156f2587136823bf11",
        "name": "Lakeland Outdoor (demo)",
        "region": "Lakeland",
        "actions": [
          {
            "source": "territory",
            "id": "d3dfd85070727052901310e4",
            "kind": "research",
            "priority": 42,
            "label": "核验目标企业",
            "page": "research",
            "reason": "现有企业资料尚不足以确定合作意向。",
            "detail": "核验企业与品类证据：Lakeland Outdoor (demo)。仅生成内部经营行动，不自动对外触达。",
            "due": 1797159033
          }
        ],
        "priority": 42,
        "due": 1797159033
      },
      {
        "key": "dealer:909b58e7b0f984448304a015",
        "dealer": "909b58e7b0f984448304a015",
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "name": "Clearwater Garden (demo)",
        "region": "Clearwater",
        "actions": [
          {
            "source": "territory",
            "id": "435cf44ffbb0515a88dd2ec5",
            "kind": "research",
            "priority": 42,
            "label": "核验目标企业",
            "page": "research",
            "reason": "现有企业资料尚不足以确定合作意向。",
            "detail": "核验企业与品类证据：Clearwater Garden (demo)。仅生成内部经营行动，不自动对外触达。",
            "due": 1797159033
          }
        ],
        "priority": 42,
        "due": 1797159033
      },
      {
        "key": "region:3b182593c5020acee7fc376c",
        "dealer": null,
        "territory": "3b182593c5020acee7fc376c",
        "name": "Sarasota",
        "region": "Sarasota",
        "actions": [
          {
            "source": "territory",
            "id": "e3745034737063ae5f2b0fbb",
            "kind": "prospect",
            "priority": 35,
            "label": "补充区域候选企业",
            "page": "territory",
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "detail": "目标合作空间 1 家；当前候选 0 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033
          }
        ],
        "priority": 35,
        "due": 1797159033
      },
      {
        "key": "region:50ab62ff36f63e5c1c21f5eb",
        "dealer": null,
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "name": "Clearwater",
        "region": "Clearwater",
        "actions": [
          {
            "source": "territory",
            "id": "48b63d605e1d7e9196e52886",
            "kind": "prospect",
            "priority": 35,
            "label": "补充区域候选企业",
            "page": "territory",
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033
          }
        ],
        "priority": 35,
        "due": 1797159033
      },
      {
        "key": "region:5d69029b6e480f5936aeab03",
        "dealer": null,
        "territory": "5d69029b6e480f5936aeab03",
        "name": "St. Petersburg",
        "region": "St. Petersburg",
        "actions": [
          {
            "source": "territory",
            "id": "b0cec0b8b38b0072fcec1c05",
            "kind": "prospect",
            "priority": 35,
            "label": "补充区域候选企业",
            "page": "territory",
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033
          }
        ],
        "priority": 35,
        "due": 1797159033
      },
      {
        "key": "region:9aaf3e156f2587136823bf11",
        "dealer": null,
        "territory": "9aaf3e156f2587136823bf11",
        "name": "Lakeland",
        "region": "Lakeland",
        "actions": [
          {
            "source": "territory",
            "id": "ccc010a0f5cffaa835a7c5d2",
            "kind": "prospect",
            "priority": 35,
            "label": "补充区域候选企业",
            "page": "territory",
            "reason": "区域尚有规划缺口；需要真实公开来源。",
            "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
            "due": 1797159033
          }
        ],
        "priority": 35,
        "due": 1797159033
      }
    ],
    "queue_total": 8,
    "history": [
      {
        "id": "b3249d81e84ea54c2a009155",
        "created": 1797159033,
        "trigger": "manual",
        "revision": 1,
        "goal": "建立区域经销网络，推进已明确的合作请求",
        "capacity": 6,
        "available": 8,
        "selected": 6
      },
      {
        "id": "aab4c410e3b9848e9c0a5839",
        "created": 1797159033,
        "trigger": "scheduled",
        "revision": 1,
        "goal": "建立区域经销网络，推进已明确的合作请求",
        "capacity": 6,
        "available": 6,
        "selected": 6
      }
    ],
    "metrics": {
      "eligible_dealers": 4,
      "explicit_dealers": 2,
      "active_spaces": 1,
      "delivered_demo_dealers": 1,
      "due_packages": 8,
      "priority_packages": 1,
      "scheduled_followups": 2
    },
    "upcoming": [
      {
        "id": "3e30a033df2259ee6dc04a64",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "name": "Tampa Outdoor Supply (demo)",
        "kind": "unanswered_request",
        "due": 1797245433
      },
      {
        "id": "c22ba0873ddbbe22886228df",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "name": "Gulf Patio (demo)",
        "kind": "conversation_review",
        "due": 1797245433
      }
    ],
    "events": [
      {
        "id": 21,
        "kind": "conversation.received",
        "created": 1797159033,
        "label": "收到商业消息"
      },
      {
        "id": 20,
        "kind": "offer.published",
        "created": 1797159033,
        "label": "发布经营卡片"
      },
      {
        "id": 19,
        "kind": "offer.drafted",
        "created": 1797159033,
        "label": "生成经营卡片"
      },
      {
        "id": 18,
        "kind": "evidence.imported",
        "created": 1797159033,
        "label": "导入研究证据"
      },
      {
        "id": 17,
        "kind": "territory.dealer_assigned",
        "created": 1797159033,
        "label": "分配区域客户"
      },
      {
        "id": 16,
        "kind": "dealer.created",
        "created": 1797159033,
        "label": "建立经销商档案"
      },
      {
        "id": 15,
        "kind": "territory.dealer_assigned",
        "created": 1797159033,
        "label": "分配区域客户"
      },
      {
        "id": 14,
        "kind": "dealer.created",
        "created": 1797159033,
        "label": "建立经销商档案"
      },
      {
        "id": 13,
        "kind": "territory.dealer_assigned",
        "created": 1797159033,
        "label": "分配区域客户"
      },
      {
        "id": 12,
        "kind": "dealer.created",
        "created": 1797159033,
        "label": "建立经销商档案"
      },
      {
        "id": 11,
        "kind": "order.delivered",
        "created": 1797159033,
        "label": "模拟订单签收"
      },
      {
        "id": 9,
        "kind": "order.reserved",
        "created": 1797159033,
        "label": "模拟库存预留"
      },
      {
        "id": 8,
        "kind": "order.requested",
        "created": 1797159033,
        "label": "模拟订单提交"
      },
      {
        "id": 7,
        "kind": "space.activated",
        "created": 1797159033,
        "label": "激活合作空间"
      },
      {
        "id": 6,
        "kind": "agent.planned",
        "created": 1797159033,
        "label": "经营循环处理请求"
      }
    ],
    "zones": [
      {
        "id": "50ab62ff36f63e5c1c21f5eb",
        "name": "Clearwater",
        "goal": 1,
        "inside": true,
        "state": "running",
        "active_count": 0,
        "candidate_count": 1,
        "explicit_count": 0
      },
      {
        "id": "9aaf3e156f2587136823bf11",
        "name": "Lakeland",
        "goal": 1,
        "inside": true,
        "state": "running",
        "active_count": 0,
        "candidate_count": 1,
        "explicit_count": 0
      },
      {
        "id": "c1f70db6497fbf9e1edd34f3",
        "name": "Orlando",
        "goal": 1,
        "inside": false,
        "state": "running",
        "active_count": 0,
        "candidate_count": 0,
        "explicit_count": 0
      },
      {
        "id": "3b182593c5020acee7fc376c",
        "name": "Sarasota",
        "goal": 1,
        "inside": true,
        "state": "running",
        "active_count": 0,
        "candidate_count": 0,
        "explicit_count": 0
      },
      {
        "id": "5d69029b6e480f5936aeab03",
        "name": "St. Petersburg",
        "goal": 1,
        "inside": true,
        "state": "running",
        "active_count": 0,
        "candidate_count": 1,
        "explicit_count": 1
      },
      {
        "id": "f331cc580e9b9aa0c2dc8a30",
        "name": "Tampa",
        "goal": 1,
        "inside": true,
        "state": "running",
        "active_count": 1,
        "candidate_count": 1,
        "explicit_count": 1
      }
    ]
  },
  "/api/admin/territory": {
    "hubs": [
      {
        "id": "a4a4ef99c207025decca96b2",
        "name": "Tampa · 示例海外仓",
        "lat": 27.95,
        "lon": -82.46,
        "radius": 100.0,
        "mode": "demo"
      }
    ],
    "zones": [
      {
        "id": "50ab62ff36f63e5c1c21f5eb",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "Clearwater",
        "lat": 27.97,
        "lon": -82.8,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 33.5,
        "inside": true,
        "dealers": [
          {
            "id": "909b58e7b0f984448304a015",
            "name": "Clearwater Garden (demo)",
            "region": "Clearwater",
            "stage": "research",
            "verified_evidence": 0,
            "explicit_requests": 0,
            "active": false,
            "delivered_demo": 0,
            "suppressed": false
          }
        ],
        "candidate_count": 1,
        "active_count": 0,
        "delivered_demo_count": 0,
        "explicit_count": 0
      },
      {
        "id": "9aaf3e156f2587136823bf11",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "Lakeland",
        "lat": 28.04,
        "lon": -81.95,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 51.1,
        "inside": true,
        "dealers": [
          {
            "id": "18adf183a6ca72e3941e9915",
            "name": "Lakeland Outdoor (demo)",
            "region": "Lakeland",
            "stage": "research",
            "verified_evidence": 0,
            "explicit_requests": 0,
            "active": false,
            "delivered_demo": 0,
            "suppressed": false
          }
        ],
        "candidate_count": 1,
        "active_count": 0,
        "delivered_demo_count": 0,
        "explicit_count": 0
      },
      {
        "id": "c1f70db6497fbf9e1edd34f3",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "Orlando",
        "lat": 28.54,
        "lon": -81.38,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 124.5,
        "inside": false,
        "dealers": [],
        "candidate_count": 0,
        "active_count": 0,
        "delivered_demo_count": 0,
        "explicit_count": 0
      },
      {
        "id": "3b182593c5020acee7fc376c",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "Sarasota",
        "lat": 27.34,
        "lon": -82.54,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 68.3,
        "inside": true,
        "dealers": [],
        "candidate_count": 0,
        "active_count": 0,
        "delivered_demo_count": 0,
        "explicit_count": 0
      },
      {
        "id": "5d69029b6e480f5936aeab03",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "St. Petersburg",
        "lat": 27.77,
        "lon": -82.64,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 26.7,
        "inside": true,
        "dealers": [
          {
            "id": "6d0de1c57ab5db12a9c59092",
            "name": "Gulf Patio (demo)",
            "region": "St. Petersburg",
            "stage": "conversation",
            "verified_evidence": 1,
            "explicit_requests": 1,
            "active": false,
            "delivered_demo": 0,
            "suppressed": false
          }
        ],
        "candidate_count": 1,
        "active_count": 0,
        "delivered_demo_count": 0,
        "explicit_count": 1
      },
      {
        "id": "f331cc580e9b9aa0c2dc8a30",
        "hub": "a4a4ef99c207025decca96b2",
        "name": "Tampa",
        "lat": 27.95,
        "lon": -82.46,
        "goal": 1,
        "state": "running",
        "created": 1797159033,
        "distance_km": 0.0,
        "inside": true,
        "dealers": [
          {
            "id": "eed4efa6ad26e772790cc8e6",
            "name": "Tampa Outdoor Supply (demo)",
            "region": "Tampa Bay, Florida",
            "stage": "growth",
            "verified_evidence": 1,
            "explicit_requests": 1,
            "active": true,
            "delivered_demo": 1,
            "suppressed": false
          }
        ],
        "candidate_count": 1,
        "active_count": 1,
        "delivered_demo_count": 1,
        "explicit_count": 1
      }
    ],
    "actions": [
      {
        "id": "48b63d605e1d7e9196e52886",
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "subject": "region",
        "kind": "prospect",
        "state": "pending",
        "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "ccc010a0f5cffaa835a7c5d2",
        "territory": "9aaf3e156f2587136823bf11",
        "subject": "region",
        "kind": "prospect",
        "state": "pending",
        "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "e3745034737063ae5f2b0fbb",
        "territory": "3b182593c5020acee7fc376c",
        "subject": "region",
        "kind": "prospect",
        "state": "pending",
        "detail": "目标合作空间 1 家；当前候选 0 家。补充公开来源并核验本地销售能力。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "b0cec0b8b38b0072fcec1c05",
        "territory": "5d69029b6e480f5936aeab03",
        "subject": "region",
        "kind": "prospect",
        "state": "pending",
        "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "435cf44ffbb0515a88dd2ec5",
        "territory": "50ab62ff36f63e5c1c21f5eb",
        "subject": "909b58e7b0f984448304a015",
        "kind": "research",
        "state": "pending",
        "detail": "核验企业与品类证据：Clearwater Garden (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "d3dfd85070727052901310e4",
        "territory": "9aaf3e156f2587136823bf11",
        "subject": "18adf183a6ca72e3941e9915",
        "kind": "research",
        "state": "pending",
        "detail": "核验企业与品类证据：Lakeland Outdoor (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "de92740443d07a7b207615bc",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "subject": "eed4efa6ad26e772790cc8e6",
        "kind": "growth",
        "state": "pending",
        "detail": "核验复购与品类扩张：Tampa Outdoor Supply (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "dcf9e9e26fa9663b71427b94",
        "territory": "5d69029b6e480f5936aeab03",
        "subject": "6d0de1c57ab5db12a9c59092",
        "kind": "conversation",
        "state": "pending",
        "detail": "处理主动合作需求：Gulf Patio (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "5702fba301e07fa299f06fa3",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "subject": "eed4efa6ad26e772790cc8e6",
        "kind": "card",
        "state": "stale",
        "detail": "准备经营卡片：Tampa Outdoor Supply (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "497b652b9d9d8a926ac26bdf",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "subject": "region",
        "kind": "prospect",
        "state": "stale",
        "detail": "目标合作空间 1 家；当前候选 1 家。补充公开来源并核验本地销售能力。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "385e99b1ba625dcecfa365ac",
        "territory": "f331cc580e9b9aa0c2dc8a30",
        "subject": "eed4efa6ad26e772790cc8e6",
        "kind": "conversation",
        "state": "stale",
        "detail": "处理主动合作需求：Tampa Outdoor Supply (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      },
      {
        "id": "ae0cf64c5c0429af77748f46",
        "territory": "5d69029b6e480f5936aeab03",
        "subject": "6d0de1c57ab5db12a9c59092",
        "kind": "research",
        "state": "stale",
        "detail": "核验企业与品类证据：Gulf Patio (demo)。仅生成内部经营行动，不自动对外触达。",
        "due": 1797159033,
        "updated": 1797159033
      }
    ],
    "unassigned": [],
    "mode": "local planning; no real coverage or external action"
  },
  "/api/admin/conversations": {
    "threads": [
      {
        "id": "8f85719752d13cccdcf5b46d",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "state": "published",
        "expires": 1799751033,
        "name": "Tampa Outdoor Supply (demo)",
        "email": "buyer@example.invalid",
        "headline": "Expand your product range, not your inventory.",
        "messages": [],
        "pending": [],
        "available": true,
        "drafts": [],
        "deliveries": []
      },
      {
        "id": "4adc0fddd4adbdd5433743a8",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "state": "published",
        "expires": 1799751033,
        "name": "Gulf Patio (demo)",
        "email": "",
        "headline": "Expand your product range, not your inventory.",
        "messages": [
          {
            "id": "ops-ui-message-1",
            "channel": "card",
            "author": "buyer",
            "body": "Demo inquiry: can we sell pool coping without stock?",
            "parent": null,
            "created": 1797159033,
            "external_id": null
          },
          {
            "id": "6e77146444b912b929dd957b",
            "channel": "card",
            "author": "assistant",
            "body": "Your message has been recorded. A supplier representative will review your question. This pilot cannot confirm commercial terms, delivery or commitments.",
            "parent": "ops-ui-message-1",
            "created": 1797159033,
            "external_id": null
          }
        ],
        "pending": [
          "ops-ui-message-1"
        ],
        "available": true,
        "drafts": [],
        "deliveries": []
      }
    ],
    "smtp_configured": false,
    "model_configured": false
  },
  "/api/admin/commerce": {
    "warehouse": {
      "as_of": null,
      "name": "Tampa demo warehouse",
      "shipping": {
        "base_per_order": 15,
        "demo_zip_prefixes": [
          "335",
          "336",
          "337",
          "346"
        ]
      },
      "source": "demo catalog",
      "source_id": "initial"
    },
    "fresh": true,
    "inventory": [
      {
        "category": "Pool edge",
        "cost": 65,
        "default_sale": 120,
        "description": "A complementary product line for pool contractors and outdoor living retailers.",
        "id": "coping",
        "name": "Limestone pool coping",
        "shipping_per_unit": 8,
        "stock": 47,
        "unit": "case / 4 pieces"
      },
      {
        "category": "Outdoor paving",
        "cost": 85,
        "default_sale": 145,
        "description": "Extend a landscape or patio catalog with natural stone finishes.",
        "id": "pavers",
        "name": "Natural stone pavers",
        "shipping_per_unit": 12,
        "stock": 36,
        "unit": "case"
      },
      {
        "category": "Patio surfaces",
        "cost": 45,
        "default_sale": 120,
        "description": "A smaller pack format for outdoor surface projects and repairs.",
        "id": "tiles",
        "name": "Outdoor stone tiles",
        "shipping_per_unit": 6,
        "stock": 72,
        "unit": "case"
      }
    ],
    "imports": [],
    "terms": [],
    "fulfillments": [],
    "launches": [],
    "demo": true,
    "provider_configured": false
  },
  "/api/admin/commerce/example": {
    "schema": "agentive.warehouse.v1",
    "currency": "USD",
    "warehouse": "Tampa demo warehouse",
    "source": "simulated WMS export",
    "snapshot_id": "demo-724d8d9ac2a87c3c4650f844",
    "as_of": 1797159033,
    "shipping": {
      "base_per_order": 15,
      "demo_zip_prefixes": [
        "335",
        "336",
        "337",
        "346"
      ]
    },
    "products": [
      {
        "sku": "coping",
        "available": 47,
        "dealer_price": 65,
        "shipping_per_unit": 8
      },
      {
        "sku": "pavers",
        "available": 36,
        "dealer_price": 85,
        "shipping_per_unit": 12
      },
      {
        "sku": "tiles",
        "available": 72,
        "dealer_price": 45,
        "shipping_per_unit": 6
      }
    ]
  },
  "/api/admin/readiness": {
    "research_configured": false,
    "model_configured": false
  },
  "/api/admin/dealers/eed4efa6ad26e772790cc8e6/category-workspace": {
    "dealer": "eed4efa6ad26e772790cc8e6",
    "sources": [
      {
        "id": "a40c8e3ce1cf6cf4a492beb0",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "url": "https://tampa-outdoor.example.invalid/catalog",
        "excerpt": "DEMO FIXTURE: sells pool equipment and patio products; complementary stone products are a hypothesis. No real buyer research.",
        "verified": 1,
        "created": 1797159033,
        "kind": "demo"
      }
    ],
    "assessment": {
      "id": "45acdd7e499196e8f59a1df5",
      "dealer": "eed4efa6ad26e772790cc8e6",
      "fingerprint": "83b84214b77de043d8aadf76a72a8f2c34bfbb68d91f726b98aaa8457c24c3b1",
      "report": {
        "candidates": [
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Pool edge",
            "eligible": true,
            "name": "Limestone pool coping",
            "overlap": [],
            "pending": [],
            "related": [
              {
                "id": "a40c8e3ce1cf6cf4a492beb0",
                "kind": "demo",
                "terms": [
                  "pool equipment"
                ],
                "url": "https://tampa-outdoor.example.invalid/catalog"
              }
            ],
            "sku": "coping",
            "state": "adjacent_hypothesis"
          },
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Outdoor paving",
            "eligible": true,
            "name": "Natural stone pavers",
            "overlap": [],
            "pending": [],
            "related": [
              {
                "id": "a40c8e3ce1cf6cf4a492beb0",
                "kind": "demo",
                "terms": [
                  "patio products"
                ],
                "url": "https://tampa-outdoor.example.invalid/catalog"
              }
            ],
            "sku": "pavers",
            "state": "adjacent_hypothesis"
          },
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Patio surfaces",
            "eligible": true,
            "name": "Outdoor stone tiles",
            "overlap": [],
            "pending": [],
            "related": [
              {
                "id": "a40c8e3ce1cf6cf4a492beb0",
                "kind": "demo",
                "terms": [
                  "patio products"
                ],
                "url": "https://tampa-outdoor.example.invalid/catalog"
              }
            ],
            "sku": "tiles",
            "state": "adjacent_hypothesis"
          }
        ],
        "company": "Tampa Outdoor Supply (demo)",
        "dealer": "eed4efa6ad26e772790cc8e6",
        "notice": "Category mentions are lexical signals, not proven current assortment or buying intent. Missing evidence does not establish a gap.",
        "region": "Tampa Bay, Florida",
        "reviewed_count": 1,
        "sources": [
          {
            "id": "a40c8e3ce1cf6cf4a492beb0",
            "kind": "demo",
            "url": "https://tampa-outdoor.example.invalid/catalog",
            "verified": true
          }
        ],
        "unreviewed_count": 0,
        "version": "category-evidence-v1"
      },
      "created": 1797159033,
      "stale": false
    },
    "runs": [],
    "drafts": []
  },
  "/api/admin/dealers/6d0de1c57ab5db12a9c59092/category-workspace": {
    "dealer": "6d0de1c57ab5db12a9c59092",
    "sources": [
      {
        "id": "3f1df4aa65958df25fa33cd7",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "url": "https://gulf-patio.example.invalid/catalog",
        "excerpt": "Fictional sample: patio furniture and outdoor living retail.",
        "verified": 1,
        "created": 1797159033,
        "kind": "demo"
      }
    ],
    "assessment": {
      "id": "301035a4b08670e09f0c8cb1",
      "dealer": "6d0de1c57ab5db12a9c59092",
      "fingerprint": "6e33aac55b72d45bc5dbfefd052b54c8aa5ae53e63c68d9dad3cddd73137627b",
      "report": {
        "candidates": [
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Pool edge",
            "eligible": false,
            "name": "Limestone pool coping",
            "overlap": [],
            "pending": [],
            "related": [],
            "sku": "coping",
            "state": "insufficient"
          },
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Outdoor paving",
            "eligible": true,
            "name": "Natural stone pavers",
            "overlap": [],
            "pending": [],
            "related": [
              {
                "id": "3f1df4aa65958df25fa33cd7",
                "kind": "demo",
                "terms": [
                  "patio furniture"
                ],
                "url": "https://gulf-patio.example.invalid/catalog"
              }
            ],
            "sku": "pavers",
            "state": "adjacent_hypothesis"
          },
          {
            "available": true,
            "buyer_intent": "unknown",
            "category": "Patio surfaces",
            "eligible": true,
            "name": "Outdoor stone tiles",
            "overlap": [],
            "pending": [],
            "related": [
              {
                "id": "3f1df4aa65958df25fa33cd7",
                "kind": "demo",
                "terms": [
                  "outdoor living",
                  "patio furniture"
                ],
                "url": "https://gulf-patio.example.invalid/catalog"
              }
            ],
            "sku": "tiles",
            "state": "adjacent_hypothesis"
          }
        ],
        "company": "Gulf Patio (demo)",
        "dealer": "6d0de1c57ab5db12a9c59092",
        "notice": "Category mentions are lexical signals, not proven current assortment or buying intent. Missing evidence does not establish a gap.",
        "region": "St. Petersburg",
        "reviewed_count": 1,
        "sources": [
          {
            "id": "3f1df4aa65958df25fa33cd7",
            "kind": "demo",
            "url": "https://gulf-patio.example.invalid/catalog",
            "verified": true
          }
        ],
        "unreviewed_count": 0,
        "version": "category-evidence-v1"
      },
      "created": 1797159033,
      "stale": false
    },
    "runs": [],
    "drafts": []
  },
  "/api/admin/dealers/909b58e7b0f984448304a015/category-workspace": {
    "dealer": "909b58e7b0f984448304a015",
    "sources": [],
    "assessment": null,
    "runs": [],
    "drafts": []
  },
  "/api/admin/dealers/18adf183a6ca72e3941e9915/category-workspace": {
    "dealer": "18adf183a6ca72e3941e9915",
    "sources": [],
    "assessment": null,
    "runs": [],
    "drafts": []
  }
};
const MAIL="<!doctype html><html lang=\"en\"><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta charset=\"UTF-8\"></head>\n<body style=\"margin:0;font:15px/1.55 Arial,sans-serif;color:#1b322a;background:white\">\n<table width=\"100%\" role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr><td align=\"center\">\n<table style=\"max-width:634px;width:100%;text-align:left\" cellpadding=\"0\" cellspacing=\"0\" role=\"presentation\">\n<tr><td style=\"padding:24px 6%\">\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"padding-bottom:14px;border-bottom:2px solid #19523e\"><tr><td style=\"font-size:18px;letter-spacing:-.4px;font-weight:bold\">Dealer Direct</td><td align=\"right\" style=\"color:#466759;font-size:12px\">Tampa, Florida</td></tr></table>\n<p style=\"margin:22px 0 10px\">Hello {{company}} team,</p>\n<h1 style=\"color:#183f30;font-size:23px;letter-spacing:-.5px;line-height:1.25;margin:10px 0 12px\">{{title}}</h1>\n<p style=\"margin:0 0 18px;white-space:pre-line\">{{copy}}</p>\n<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\">{{rows}}</table>\n<p style=\"border-top:1px solid #dae4dc;padding-top:17px\">Order by the case from Tampa. Enter your ZIP to check freight, compare margins or request a sample before you buy.</p>\n<p style=\"margin:20px 0\"><a href=\"#preview\" data-preview-sku=\"\" style=\"background:#155640;display:inline-block;padding:11px 19px;border-radius:5px;color:#fff;font-size:14px;font-weight:bold;text-decoration:none\">Check delivered prices &rarr;</a></p>\n<p>Have a project in mind? Share the quantity and delivery ZIP so we can review your requirements.</p>\n<p>Dealer Direct<br><span style=\"font-size:13px;color:#617569\">Tampa supply team</span></p>\n<p style=\"font-size:12px;color:#64786e;border-top:1px solid #dae4dc;padding-top:14px\">Private demo from Demo Stone Supply. All prices, stock and terms are illustrative. &nbsp;<a href=\"#preview\" data-preview-sku=\"\" data-optout=\"true\" style=\"color:#37594a\">Opt out</a></p>\n</td></tr></table></td></tr></table></body></html>\n";

const originalQuote=async(path,opts={})=>{const v=opts.body?JSON.parse(opts.body):null;const base='/api/'+(Demo.sample().mode==='s'?'space/':'card/')+'offline';let body,status=200;
      if(path===base&&!v)body=Demo.sample().data;
      else if(path===base+'/conversation'&&!v)body=Demo.sample().conversation||{messages:[]};
      else if(path===base+'/supply'&&!v)body=Demo.sample().supply;
      else if(['/quote','/help','/quote-ticket'].some(s=>path===base+s)&&v){const p=Demo.sample().data.products.find(p=>p.id===v.sku),q=v.quantity,price=v.retail_price,z=String(v.zip||'');if(!p||!Number.isInteger(q)||q<1||q>p.stock||!Number.isFinite(price)||price<0||price>100000||Math.abs(price*100-Math.round(price*100))>1e-6||!/^\d{5}$/.test(z)){status=400;body={error:'Check sample quantity, price and US ZIP.'}}else{const sh=Demo.sample().data.shipping,freight=Demo.sample().data.supply_fresh!==false&&sh.demo_zip_prefixes.includes(z.slice(0,3))?Math.round(sh.base_per_order*100)+Math.round(p.shipping_per_unit*100)*q:null,total=freight===null?null:Math.round(p.cost*100)*q+freight,margin=total===null?null:Math.round(price*100)*q-total;body={total_cents:total,margin_cents:margin};if(path.endsWith('/quote-ticket')){if(total===null){status=409;body={error:'Sample freight unavailable for this ZIP.'}}else body={id:'offline-quote',expires:Math.floor(Date.now()/1000)+900,quote:body}}if(path.endsWith('/help')){const a={availability:p.stock+' fictional cases in the sample catalog.',margin:margin===null?'Freight needs a manual estimate.':'Sample gross contribution: $'+(margin/100).toFixed(2)+'. Taxes, fees and returns excluded.',fulfillment:freight===null?'No sample estimate for this ZIP.':'Illustrative freight: $'+(freight/100).toFixed(2)+'.',channel:'Proposed customer protection terms require agreement.',sample:'Choose Request a sample below to create a local demo request.'};body={answer:a[v.topic]||'Offline sample data only.'}}}}
      else{status=409;body={error:'Offline preview: nothing was submitted, sent or saved.'}}return {ok:status===200,status,json:async()=>structuredClone(body)};};
;

// Browser-only state for the private review build. Original routes and request bodies are retained.
const Demo=(()=>{
 const key='jbr.local.v3', now=()=>Math.floor(Date.now()/1000), uid=()=>Math.random().toString(36).slice(2,12)
 const find=(items,id)=>items.find(x=>x.id===id), need=(v,t='请先核对内容并勾选确认。')=>{if(!v)throw Error(t)}
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 let state,db,admin,store,ops,map,threads,memory
 const query=new URLSearchParams(location.search),spaceMode=query.get('space')||(location.pathname==='/store.html'?SEED['/api/admin/dashboard'].spaces[0].token:null),invite=query.get('offer')
 const route=spaceMode?'s':'c',handler=spaceMode||invite||SEED['/api/admin/dashboard'].offers[0].token
 function start(){
  db=structuredClone(SEED)
  const ads=db['/api/admin/dashboard'].offers
  const plans=[['Pool coping for your next backyard project','Pair pool equipment with natural stone finishes','Your customers already come to Tampa Outdoor Supply for pool equipment. Offer limestone coping by the case, then check Tampa delivery and your margin for their next project.'],['Stone finishes for your patio customers','Complete the patio with natural stone','Pair your outdoor furniture with paving and tiles. Compare two stone finishes for your next patio project, with local delivery priced by ZIP.']]
  ads.forEach((o,i)=>{[o.subject,o.proposal.headline,o.proposal.rationale]=plans[i];o.expires=now()+2592000
    Object.assign(db['/api/admin/conversations'].threads[i],{headline:o.proposal.headline,expires:o.expires})})
  return {db,events:[],tickets:{},project:null,decisions:{},mailEdits:{}}
 }
 function read(){
  let raw;try{raw=localStorage.getItem(key)}catch{}
  state=raw?JSON.parse(raw):memory||start()
  db=state.db;admin=db['/api/admin/dashboard'];store=db['/api/admin/commerce'];ops=db['/api/admin/operations'];map=db['/api/admin/territory'];threads=db['/api/admin/conversations'].threads
  sync();return state
 }
 function save(label,dealer){
  if(label){state.events.unshift({label,dealer,created:now()});ops.events.unshift({label,created:now()});admin.audit.unshift({kind:'demo.local',detail:label,created:now()})}
  sync();memory=state;try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 }
 function reset(){try{localStorage.removeItem(key)}catch{}memory=null;location.assign('/')}
 const approved=id=>admin.spaces.find(x=>x.dealer===id&&x.state==='active')
 function sync(){
  for(const d of [...admin.dealers,...threads])if(d.name?.endsWith(' (demo)'))d.name=d.name.slice(0,-7)
  for(const t of admin.tasks)if(t.detail)t.detail=t.detail.replace(' (demo)','')
  for(const i of admin.intents){
   if(i.payload.action==='activation'&&!i.reviewed)i.automatic=approved(i.dealer)?'Dealer ordering is now available. Open your ordering space to request a purchase.':'Dealer access requires supplier approval.'
   if(i.reviewed&&i.payload.action!=='activation'){
    const t=admin.tasks.find(t=>t.source==='intent:'+i.id)
    if(t)t.state='done'
   }
  }
  if(store.warehouse.name==='Tampa demo warehouse')store.warehouse.name='Tampa, FL'
  if(store.warehouse.source==='demo catalog')store.warehouse.source='演示目录'
  store.inventory=admin.inventory
  // Do not keep a completed activation or fulfilled purchase in the pending queue.
  const finished=new Set()
  for(const t of admin.tasks){
   const s=t.source||''
   if(t.kind==='activation'&&approved(t.dealer)||s.startsWith('order:')&&find(admin.orders,s.slice(6))?.state!=='requested')t.state='done'
   if(t.state==='done')finished.add(t.id)
  }
  for(const k of ['queue','plan'])ops[k]=ops[k].map(g=>({...g,actions:g.actions.filter(a=>!finished.has(a.id))})).filter(g=>g.actions.length)
  ops.queue_total=ops.queue.length;ops.metrics.due_packages=ops.queue_total
  for(const f of admin.followups)if(f.kind==='unanswered_request'&&approved(f.dealer)&&admin.intents.some(i=>f.source?.includes(i.id)&&i.payload.action==='activation'))f.state='done'
  const assigned=[]
  for(const z of map.zones){
   z.inside=z.distance_km<=find(map.hubs,z.hub).radius
   z.dealers=z.dealers.map(r=>{
    const d=find(admin.dealers,r.id);assigned.push(d.id)
    const active=!!approved(d.id),delivered_demo=admin.orders.filter(o=>o.dealer===d.id&&o.state==='delivered').length,explicit_requests=admin.intents.filter(i=>i.dealer===d.id).length+threads.filter(t=>t.dealer===d.id&&t.messages.some(m=>m.author==='buyer')).length
    return {...r,name:d.name,region:d.region,suppressed:d.suppressed,verified_evidence:d.evidence.filter(e=>e.verified).length,stage:d.suppressed?'excluded':delivered_demo?'growth':active?'first_order':explicit_requests?'conversation':r.stage||'research',active,delivered_demo,explicit_requests}
   })
   const eligible=z.dealers.filter(d=>!d.suppressed)
   Object.assign(z,{candidate_count:eligible.length,active_count:eligible.filter(d=>d.active).length,explicit_count:eligible.filter(d=>d.explicit_requests).length,delivered_demo_count:eligible.filter(d=>d.delivered_demo).length})
  }
  map.unassigned=admin.dealers.filter(d=>!assigned.includes(d.id)&&!d.suppressed)
  ops.zones=map.zones;ops.metrics.priority_packages=ops.queue.filter(g=>g.priority>=89).length
  ops.metrics.explicit_dealers=new Set([...admin.intents.map(i=>i.dealer),...threads.filter(t=>t.messages.some(m=>m.author==='buyer')).map(t=>t.dealer)]).size
  ops.metrics.delivered_demo_dealers=new Set(admin.orders.filter(o=>o.state==='delivered').map(o=>o.dealer)).size
  ops.upcoming=admin.followups.filter(f=>f.state==='scheduled').map(f=>({...f,name:find(admin.dealers,f.dealer)?.name})).sort((a,b)=>a.due-b.due)
  admin.metrics={active_spaces:admin.spaces.filter(s=>s.state==='active').length,delivered_orders:admin.orders.filter(o=>o.state==='delivered').length,explicit_requests:admin.intents.length}
  Object.assign(ops.metrics,{active_spaces:admin.metrics.active_spaces,eligible_dealers:admin.dealers.filter(d=>!d.suppressed).length,scheduled_followups:ops.upcoming.length})
 }
 function sample(){
  const active=route==='s',origin=(active?admin.spaces:admin.offers).find(x=>x.token===handler)
  need(origin&&(active?origin.state==='active':origin.state==='published'&&origin.expires>now()),'This preview has expired or been closed. Return to the supplier workspace.')
  const d=find(admin.dealers,origin.dealer),disc=active?store.terms.find(t=>t.dealer===d.id)?.discount_bps||0:0
  const products=admin.inventory.filter(p=>active||origin.proposal.skus.includes(p.id)).map(p=>({...p,cost:Math.round(p.cost*(10000-disc)/100)/100}))
  const orders=admin.orders.filter(o=>o.dealer===d.id).map(o=>({...o,fulfillment:store.fulfillments.find(r=>r.order_id===o.id)}))
  const requests=admin.intents.filter(i=>i.offer===origin.id).map(i=>({...i,action:i.payload.action}))
  const data={company:d.name.replace(' (demo)',''),region:d.region,products,requests,orders,shipping:store.warehouse.shipping,supply_fresh:true,expires:active?'':new Date(origin.expires*1000).toISOString(),headline:origin.proposal?.headline,rationale:origin.proposal?.rationale}
  const supply={assets:products.map(p=>({sku:p.id,title:p.name,unit:p.unit,description:p.description,notice:'Demo copy. Confirm product dimensions, finish and availability before publication.'})),warehouse:store.warehouse,discount_bps:disc,fresh:true,launches:store.launches.filter(l=>l.dealer===d.id)}
  return {origin,d,mode:route,data,supply,conversation:find(threads,origin.id)||{messages:[]}}
 }
 function mail(o){
  const company=find(admin.dealers,o.dealer).name.replace(' (demo)','')
  const rows=o.proposal.skus.map(id=>find(admin.inventory,id)).filter(Boolean).map(p=>'<tr><td style="padding:12px 0;border-top:1px solid #e3e8df"><strong style="font-size:14px">'+escape(p.name)+'</strong><br><span style="font-size:13px;color:#566c60">$'+p.cost.toFixed(2)+' / '+escape(p.unit)+' &middot; '+p.stock+' cases available</span></td><td align="right" style="border-top:1px solid #e3e8df"><a style="color:#215a44" href="#preview" data-preview-sku="'+escape(p.id)+'">Explore</a></td></tr>').join('')
  return MAIL.replace(/\{\{(company|title|copy|rows)\}\}/g,(_,k)=>({company:escape(company),title:escape(o.proposal.headline),copy:escape(o.proposal.rationale),rows})[k])
 }
 function task(dealer,kind,detail,source){
  const t={id:uid(),dealer,kind,state:'pending',detail,due:now(),source}
  admin.tasks.unshift(t);return t
 }
 function publish(o){
  const d=find(admin.dealers,o.dealer);need(d&&!d.suppressed,'该客户已退订。')
  Object.assign(o,{state:'published',mail_state:'ready',expires:now()+2592000})
  threads.unshift({id:o.id,dealer:d.id,name:d.name,headline:o.proposal.headline,email:d.email,state:'published',messages:[],pending:[],deliveries:[],drafts:[],available:true,expires:o.expires})
 }
 function activate(d){
  let s=admin.spaces.find(x=>x.dealer===d.id)
  if(!s){s={dealer:d.id,id:uid()};admin.spaces.unshift(s)}
  Object.assign(s,{state:'active',created:now(),token:uid()});d.stage='active';d.verified=true
  for(const t of admin.tasks.filter(t=>t.dealer===d.id&&t.kind==='activation'))t.state='done'
  return s
 }
 function draft(d,skus,assessment_id){
  need(!d.suppressed&&d.evidence.some(e=>e.verified),'请先核验客户经营资料，并确认没有退订。')
  const items=admin.inventory.filter(p=>p.stock>0&&(!skus||skus.includes(p.id)))
  need(items.length,'需要选择可售商品。')
  const o={id:uid(),token:uid(),dealer:d.id,created:now(),state:'draft',subject:'Local supply options for '+d.name,proposal:{skus:items.map(p=>p.id),generator:'rules',assessment_id,headline:'Explore '+items[0].name.toLowerCase()+' by the case',rationale:'For your next project in '+d.region+', compare local delivery costs and margins on '+items.map(p=>p.name.toLowerCase()).join(', ')+'. Request a sample before you commit.'}}
  admin.offers.unshift(o);return o
 }
 function plan(){
  const list=[]
  for(const t of admin.tasks.filter(t=>t.state==='pending')){
   const d=find(admin.dealers,t.dealer);if(!d||d.suppressed)continue
   const page=t.kind==='conversation_review'?'conversations':t.kind==='order'?'orders':'followups'
   let g=list.find(x=>x.dealer===d.id)
   if(!g){g={key:'dealer:'+d.id,dealer:d.id,name:d.name,region:d.region,actions:[],priority:90};list.push(g)}
   g.actions.push({...t,page,current:true,source:'task',reason:'客户记录需要复核，未执行外部操作。',label:page==='conversations'?'查看客户消息':page==='orders'?'审核订单':'跟进客户申请'})
  }
  for(const z of map.zones.filter(z=>z.inside&&z.state==='running'))list.push({key:'city:'+z.id,territory:z.id,name:z.name,region:z.name,priority:40,actions:[{id:z.id,kind:'prospect',detail:'核验本地销售能力与配送条件。',label:'核对当地经销商',page:'territory',current:true,reason:'计划范围内，尚需确认实际合作。'}]})
  const p=ops.policy;ops.queue=list;ops.plan=list.slice(0,p.capacity);ops.queue_total=list.length;ops.metrics.due_packages=list.length
  ops.latest={id:uid(),goal:p.goal,revision:p.revision,trigger:'manual',capacity:p.capacity,selected:ops.plan.length,available:list.length,created:now()};ops.history.unshift(ops.latest);p.next_run=now()+60*p.interval_minutes
 }
 function transition(id,action,v){
  const o=find(admin.orders,id),p=find(admin.inventory,o.quote.sku),f=store.fulfillments.find(r=>r.order_id===id)
  const next={requested:{reserve:'reserved',cancel:'cancelled'},reserved:{ship:'shipped',cancel:'cancelled'},shipped:{deliver:'delivered'}}[o.state]?.[action]
  need(next,'订单状态已变化，请刷新。')
  if(action==='reserve'){if(f)need(p.stock-Network.policy(p.id).buffer>=o.quote.quantity,'扣除保护库存后余量不足，请核对供货设置。');need(p.stock>=o.quote.quantity,'库存不足，请调整订单。');p.stock-=o.quote.quantity}
  if(action==='ship'&&f){need(v.approved&&v.carrier.trim()&&v.tracking.trim());Object.assign(f,{tracking:v.tracking,carrier:v.carrier})}
  if(action==='cancel'&&o.state==='reserved')p.stock+=o.quote.quantity
  o.state=next;if(f)f.state=next;(o.history??=[]).push({state:next,at:now()})
  for(const t of admin.tasks.filter(t=>t.source==='order:'+id))t.state='done'
  save(({reserve:'已预留库存',ship:'已模拟发货',cancel:'已取消演示订单',deliver:'已模拟签收'})[action],o.dealer)
 }
 function ask(p,v){
  const q=v.quantity,goods_cents=Math.round(p.cost*100)*q,sh=store.warehouse.shipping
  need(p.stock>=q&&Number.isInteger(q)&&q>0&&/^\d{5}$/.test(v.zip)&&v.retail_price>=0&&v.retail_price<=100000,'Check quantity, availability, retail price and ZIP.')
  const freight_cents=sh.demo_zip_prefixes.includes(v.zip.slice(0,3))?Math.round((sh.base_per_order+p.shipping_per_unit*q)*100):null
  const total_cents=freight_cents===null?null:goods_cents+freight_cents,revenue_cents=Math.round(v.retail_price*100)*q
  return {name:p.name,sku:p.id,quantity:q,zip:v.zip,retail_price:v.retail_price,goods_cents,freight_cents,total_cents,revenue_cents,margin_cents:total_cents===null?null:revenue_cents-total_cents}
 }
 async function dealerRequest(path,v){
  const s=sample(),{origin,d}=s,part=path.split('/').pop(),dealer=d.id,offer=origin.id,id=uid(),created=now()
  if(!v)return part==='supply'?s.supply:part==='conversation'?{messages:s.conversation.messages.filter(m=>m.channel==='card')}:s.data
  const product=find(s.data.products,v.sku)
  if(['quote','help','quote-ticket'].includes(part)){
   const result=await originalQuote('/api/'+(route==='s'?'space':'card')+'/offline/'+part,{body:JSON.stringify(v)})
   const r=await result.json();need(result.ok,r.error)
   if(part==='quote-ticket'){Network.validate(product.id,dealer,v.quantity);for(const [key,t] of Object.entries(state.tickets))if(t.expires<=now())delete state.tickets[key];r.id=id;r.quote=ask(product,v);state.tickets[id]={...r,dealer};save()}
   return r
  }
  if(part==='optout'){d.suppressed=true;for(const t of threads.filter(t=>t.dealer===d.id))t.available=false;for(const o of admin.offers.filter(o=>o.dealer===d.id))o.state='revoked';save('客户已选择停止接收邀请',dealer);return {id}}
  need(v.consent,'Please confirm this demo request.')
  if(part==='intent'){
   const quote=ask(product,v)
   admin.intents.unshift({id,offer,dealer,payload:v,quote,created,automatic:'This demo request is waiting for supplier review.'})
   const kind=({activation:'开通采购',sample:'样品',quote:'报价',question:'咨询'})[v.action]
   task(dealer,v.action,d.name+' · '+kind+' · '+product.name+' × '+v.quantity,'intent:'+id);save('收到'+kind+'申请',dealer)
  }else if(part==='conversation'){
   const t=s.conversation
   t.messages.push({id,channel:'card',author:'buyer',body:v.body,created});t.pending.push(id)
   const a=/price|cost|stock|avail/i.test(v.body)?s.data.products.map(p=>p.name+': '+p.stock+' cases at $'+p.cost.toFixed(2)+' per case.').join(' '):/deliver|shipping|ship/i.test(v.body)?'Try a ZIP starting with '+s.data.shipping.demo_zip_prefixes.join(', ')+' for an estimate. Neutral shipping requires dealer approval.':'Your question is saved in this browser for supplier review. Product dimensions and terms require confirmation.'
   t.messages.push({id:uid(),parent:id,channel:'card',author:'assistant',body:a,created})
   task(dealer,'conversation_review',v.body,'message:'+id);save('收到经销商留言',dealer)
  }else if(part==='launch'){store.launches.unshift({dealer,sku:v.sku,created});task(dealer,'manual_review','协助经销商上架 '+v.sku,id);save('收到上架支持申请',dealer)}
  else if(part==='checkout'||part==='order'){
   const tk=state.tickets[v.quote_id],neutral=part==='checkout'
   need(!neutral||tk&&tk.dealer===dealer&&tk.expires>now()&&v.neutral,'Create a new quote first.')
   const quote=neutral?tk.quote:ask(product,v),p=find(s.data.products,quote.sku)
   need(p&&quote.total_cents!==null&&ask(p,quote).total_cents===quote.total_cents,'Stock or prices changed. Refresh your quote.')
   if(neutral){
    Network.validate(quote.sku,dealer,quote.quantity)
    const sale=Network.bridge(v.request_id,dealer)
    if(sale)Network.bind(sale,{id,quote})
    delete state.tickets[v.quote_id];store.fulfillments.unshift({dealer,reference:v.reference,order_id:id,state:'requested'})}
   admin.orders.unshift({dealer,id,space:origin.id,quote,state:'requested',created,fulfillment_mode:neutral?'neutral':null})
   task(dealer,'order','请核对 '+quote.name+' × '+quote.quantity,'order:'+id);save(neutral?'收到中性代发申请':'收到采购申请',dealer)
  }else throw Error('Unavailable in demo mode.')
  return {id}
 }
 function adminRequest(path,v){
  if(!v){need(Object.hasOwn(db,path),'演示中没有这条记录。');return db[path]}
  const [kind,id,op,sub,extra]=path.slice(11).split('/'),created=now()
  let result={},label='',dealer
  if(v.use_ai)throw Error('演示未接入外部模型，请使用本地规则。');if(kind==='inventory'){
   const p=find(admin.inventory,id);need(Number.isInteger(v.stock)&&v.stock>=0&&v.stock<=999999&&Number(v.cost)>0&&Number(v.cost)<100000,'请填写有效箱数和单价。')
   Object.assign(p,{stock:v.stock,cost:Math.round(+v.cost*100)/100});label='更新了 '+p.name+' 的库存与供货价'
  }else if(kind==='tick'||kind==='operations'){
   if(id==='settings'){need(v.goal.trim());Object.assign(ops.policy,v,{revision:ops.policy.revision+1});if(state.project){state.project.goal=v.goal;state.project.schedule=v.state==='running';state.projects=state.projects.map(p=>p.id===state.project.id?state.project:p)}}
   plan();result=ops;label=id==='settings'?'更新了经营授权与目标':'已按现有申请整理跟进计划'
  }else if(kind==='dealers'||kind==='seed'){
   if(kind==='seed')return admin.dealers[0]
   if(!id){
    need(v.name.trim()&&v.region.trim(),'请填写企业和市场。')
    result={...v,id:uid(),evidence:[],created,stage:'discovered',suppressed:false};admin.dealers.push(result)
    db['/api/admin/dealers/'+result.id+'/category-workspace']={dealer:result.id,sources:[],assessment:null,runs:[],drafts:[]};label='添加了经销商';dealer=result.id
   }else{
    dealer=id
    const d=find(admin.dealers,id),work=db['/api/admin/dealers/'+id+'/category-workspace']
    if(op==='activate'){need(v.identity_verified&&v.terms_approved,'请先核验授权代表及合作条款。');result=activate(d);label='已开通数字经营空间'}
    else if(op==='followups'){need(v.detail&&v.due>now(),'请选择未来的时间。');admin.followups.unshift({id:uid(),dealer,kind:'manual_review',state:'scheduled',...v});label='已安排客户跟进'}
    else if(op==='offer'||op==='assessed-draft'){result=draft(d,v.skus,v.assessment_id);label='准备了合作邀请草稿'}
    else if(op==='research'||op==='research-run'&&v.mode==='parallel'){throw Error('演示模式未接入外部研究服务。可在客户资料中导入官网原文并核对。')}
    else if(op==='evidence'||op==='research-run'){
     if(sub){find(d.evidence,sub).verified=1;label='已核对经营资料'}else{
      const info=v.sources?.[0]||v
      need(/^https?:\/\/\S+$/i.test(info.url)&&info.excerpt.trim(),'需要完整网址和资料原文。')
      d.evidence.unshift({...info,id:uid(),kind:'demo',dealer,verified:+!!info.verified,created})
      label='已导入经营资料'
     }
     work.sources=d.evidence;if(work.assessment)work.assessment.stale=true
    }else if(op==='assess-category'){
     const ev=d.evidence.filter(e=>e.verified),candidates=admin.inventory.map(p=>{
      const words=p.id==='coping'?/pool|泳池/i:/garden|outdoor|patio|landscap|庭院|户外|花园/i
      const related=ev.filter(e=>words.test(e.excerpt)).map(e=>({kind:'demo',url:e.url,terms:[e.excerpt.match(words)[0]]}))
      const eligible=!!(related.length&&p.stock)
      return {sku:p.id,name:p.name,category:p.category,available:!!p.stock,eligible,related,overlap:[],pending:[],state:eligible?'adjacent_hypothesis':'insufficient'}
     });work.assessment={id:uid(),created,stale:false,report:{candidates,reviewed_count:ev.length}};label='已按演示规则核对新品类'
    }
   }
  }else if(kind==='offers'){
   const o=find(admin.offers,id);dealer=o.dealer
   if(op==='publish'){need(v.approved);publish(o);label='发布了演示邀请页，未发送邮件'}
   if(op==='revoke'){o.state='revoked';const t=find(threads,id);if(t)t.available=false;label='已关闭邀请页'}
   if(op==='export'){o.mail_state='exported';save('已导出邀请草稿',dealer);return new Blob(['Subject: [DEMO] '+o.subject.replace(/[\r\n]/g,' ')+'\r\nX-Unsent: 1\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n'+mail(o).replace(/href="#preview" data-preview-sku="([^"]*)"/g,(_,sku)=>'href="'+location.origin+'/dealer.html?offer='+o.token+'&amp;sku='+sku+'"')],{type:'message/rfc822'})}
   if(op==='send-test')throw Error('未连接发信服务。请通过邮件预览检查邀请。')
  }else if(kind==='conversations'){
   const t=find(threads,id);dealer=t.dealer
   if(op==='draft'){
    const parent=find(t.messages,v.parent)
    const body=/coping/i.test(parent.body)?'Thanks for asking about pool coping. We can explore fulfillment by the case from Tampa, subject to delivery and dealer approval. Could you share a delivery ZIP and expected quantity?':'Thank you for your note. Which product, quantity and delivery ZIP would you like us to review? We’ll check availability and confirm the terms before you commit.'
    result={parent:v.parent,state:'ready',body};t.drafts.unshift(result)
   }else if(op==='reply'){
    need(v.approved&&v.body.trim()&&t.pending.includes(v.parent),'请核验回复内容。')
    t.messages.push({id:uid(),parent:v.parent,channel:find(t.messages,v.parent).channel,body:v.body,author:'supplier',created})
    t.pending=t.pending.filter(x=>x!==v.parent)
    for(const task of admin.tasks.filter(a=>a.dealer===dealer&&a.kind==='conversation_review'&&a.source?.split(':').slice(1).join(':')===v.parent))task.state='done'
    label='已在演示卡片中记录回复'
   }else if(op==='preview-email'||op==='import-email'){
    result={sender:v.raw.match(/^From:\s*(.*)/im)?.[1],subject:v.raw.match(/^Subject:\s*(.*)/im)?.[1],body:v.raw.split(/\r?\n\r?\n/).slice(1).join('\n'),fingerprint:v.raw}
    need(result.sender&&result.subject&&result.body,'仅支持带 From、Subject 和纯文本正文的演示邮件。')
    if(op==='import-email'){need(v.verified&&v.fingerprint===v.raw);const mid=uid();t.messages.push({id:mid,channel:'email',author:'buyer',body:result.body,created});t.pending.push(mid);label='导入了一封演示邮件'}
   }else throw Error('演示中未接入邮件投递服务。')
  }else if(kind==='spaces'){
   const s=find(admin.spaces,id);dealer=s.dealer
   if(v.action==='revoke')s.state='revoked';else s.token=uid()
   label='已更新采购权限'
  }else if(kind==='tasks'){
   const t=find(admin.tasks,id);need(v.note.trim(),'请先填写处理结果。');dealer=t.dealer;t.state='done';t.note=v.note;label='已完成跟进 · '+v.note
  }else if(kind==='intents'){
   const i=find(admin.intents,id);need(v.approved&&v.reply.trim());dealer=i.dealer;i.reviewed=v.reply;label='已答复'+({quote:'报价',sample:'样品',activation:'采购权限',question:'咨询'}[i.payload.action]||'客户')+'申请'
  }else if(kind==='followups'){
   const f=find(admin.followups,id);dealer=f.dealer
   if(v.action==='cancel')f.state='cancelled';else{need(v.due>now(),'请选择未来的时间。');f.due=v.due}
   label='已调整客户跟进安排'
  }else if(kind==='orders')transition(id,v.action,v)
  else if(kind==='commerce'){
   if(id==='orders')transition(op,'ship',v)
   else if(id==='dealers'){
    need(v.approved&&v.discount_bps>=0&&v.discount_bps<=3000,'请批准 0–30% 范围内的经销折扣。')
    store.terms=store.terms.filter(t=>t.dealer!==op);store.terms.push({dealer:op,...v});label='已调整经销政策';dealer=op
   }else if(id==='stage'){
    need(v.schema==='agentive.warehouse.v1'&&v.currency==='USD'&&typeof v.warehouse==='string'&&Array.isArray(v.products)&&v.products.length&&v.products.every(p=>find(admin.inventory,p.sku)&&Number.isInteger(p.available)&&p.available>=0&&Number.isFinite(p.dealer_price)&&p.dealer_price>0&&Number.isFinite(p.shipping_per_unit)&&p.shipping_per_unit>=0)&&Array.isArray(v.shipping?.demo_zip_prefixes)&&v.shipping.demo_zip_prefixes.every(z=>/^\d{3}$/.test(z))&&Number.isFinite(v.shipping.base_per_order)&&v.shipping.base_per_order>=0,'请对照仓库示例检查 SKU、价格、数量和配送参数。')
    store.imports.unshift({id:uid(),snapshot:v,state:'staged'});label='已暂存模拟库存文件'
   }else if(id==='imports'){
    need(v.approved);const r=find(store.imports,op);r.state='applied'
    store.warehouse.shipping=r.snapshot.shipping
    for(const p of r.snapshot.products)Object.assign(find(admin.inventory,p.sku),{stock:p.available,cost:p.dealer_price,shipping_per_unit:p.shipping_per_unit})
    label='更新了仓库库存与价格'
   }
  }else if(kind==='territory'){
   if(id==='hub'){result=find(map.hubs,v.id);if(!result){result={id:uid(),mode:'demo'};map.hubs.push(result)}Object.assign(result,v)}
   if(id==='zone'){
    const h=find(map.hubs,v.hub),rad=Math.PI/180
    const km=12742*Math.asin(Math.min(1,Math.sqrt(Math.sin((v.lat-h.lat)*rad/2)**2+Math.cos(h.lat*rad)*Math.cos(v.lat*rad)*Math.sin((v.lon-h.lon)*rad/2)**2)))
    result={...v,id:uid(),state:'running',distance_km:+km.toFixed(1),dealers:[]};map.zones.push(result)
   }
   if(id==='actions')Object.assign(find(map.actions,op),{state:'done',note:v.note})
   if(id==='zones'){const z=find(map.zones,op);if(sub==='assign')z.dealers.push({id:v.dealer});else{need(v.goal>=1&&v.goal<=100);Object.assign(z,v)}}
   if(id==='run'){for(const z of map.zones.filter(z=>z.inside&&z.state==='running'&&!map.actions.some(a=>a.territory===z.id&&a.state==='pending')))map.actions.unshift({id:uid(),territory:z.id,kind:'prospect',state:'pending',due:now(),detail:'核对当地配送与合作目标。'})}
   if(id==='demo')result=map.hubs[0]
  }else throw Error('此操作需要真实服务，演示中未对外提交。')
  save(label,dealer);return result
 }
 read();if(!memory)save()
 window.fetch=async(path,options={})=>{
  try{
   read()
   const v=options.body?JSON.parse(options.body):null
   const value=/^\/api\/(card|space)\//.test(path)?await dealerRequest(path,v):adminRequest(path,v)
   return {ok:true,status:200,json:async()=>structuredClone(value),blob:async()=>value}
  }catch(e){return {ok:false,status:409,json:async()=>({error:e.message})}}
 }
 return {read,save,reset,mail,escape,sample,route,handler,find,approved,activate,publish,plan,uid,now,get state(){return state},get data(){return admin},get ops(){return ops},get threads(){return threads},get map(){return map}}
})();

;

const symbols={
 distribution:'M3 3h18l1 6c0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0 0 4-5 4-5 0ZM4 12v9h16v-9M9 21v-6h6v6',
 sync:'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
 export:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 operations:'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 overview:'M3 20V4M3 20H21M8 16v-6M13 16V5M18 16v-4',
 followups:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
 territory:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15',
 partners:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M16 4a3.8 3.8 0 0 1 0 7M17 15a5 5 0 0 1 5 5',
 research:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M10 7v6M7 10h6',
 cards:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M3 7l9 6 9-6',
 conversations:'M21 11.5a9 9 0 0 1-12 8.7L3 21l1.3-5A9 9 0 1 1 21 11.5M8 10h8M8 14h5',
 orders:'M6 4H4v17h16V4h-3M8 3h8v4H8ZM8 11h8M8 15h5',
 stock:'M12 2 2.8 7 12 12l9.2-5L12 2ZM3 7v10l9 5 9-5V7M12 12v10M7.5 4.5l9 5',
 commerce:'M2 17V5h12v12H8M14 9h4l4 5v3h-1M14 17h2M2 17h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20.5 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 system:'M9 4l1-2h4l1 2 2 1 2-.2 2.3 3.5-1.7 2v3l1.7 2L19 19l-2-.4-2 1-1 2.4h-4l-1-2.4-2-1-2 .4-2.3-3.7 1.7-2v-3l-1.7-2L5 4.8l2 .2ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
 bell:'M3 18l2.5-4V9a6.5 6.5 0 0 1 13 0v5l2.5 4ZM10 21q2 2 4 0',
 earth:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 add:'M5 12h14M12 5v14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19L19 5',
 more:'M4 12h.1M12 12h.1M20 12h.1',
 sparkle:'M10 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9ZM19 2v6m-3-3h6',
 warehouse:'M3 21V8l9-5 9 5v13ZM7 21V11h10v10M7 14h10M7 17h10',
 building:'M4 21V3h12v18M16 9h4v12M2 21h20M8 7h.5M12 7h.5M8 11h.5M12 11h.5M8 15h.5M12 15h.5',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 panel:'M4 4h16q1 0 1 1v14q0 1-1 1H4q-1 0-1-1V5q0-1 1-1M9 4v16',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 check:'M4 12l5 5L20 6',
 reload:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 edit:'M4 16L17 3l4 4-13 13-5 1ZM14 6l4 4M13 21h8'
}
function icon(k,size=19){return '<svg class="symbol" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>'}

;


// Local distribution state extends the existing review fixture. Money is held in cents.
const Network=(()=>{
 const db=()=>Demo.state.distribution??={shops:[],listings:[],sales:[],cases:[],stock:{},access:{}}
 const commerce=()=>Demo.state.db['/api/admin/commerce']
 const usd=c=>c==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100)
 const policy=sku=>db().stock[sku]||{enabled:true,buffer:0}
 const terms=d=>commerce().terms.find(t=>t.dealer===d)?.discount_bps||0
 const enabled=d=>!!Demo.approved(d)&&db().access[d]!==false
 const list=(shop,sku)=>db().listings.find(l=>l.shop===shop&&l.sku===sku)
 const shop=id=>Demo.find(db().shops,id)
 const findOrder=id=>Demo.find(Demo.data.orders,id)
 const delivery=id=>commerce().fulfillments.find(f=>f.order_id===id)
 const canSell=(sku,d)=>enabled(d)&&policy(sku).enabled
 const pendingCases=sku=>Demo.data.orders.filter(o=>o.fulfillment_mode&&o.state==='requested'&&o.quote.sku===sku).reduce((a,o)=>a+o.quote.quantity,0)
 const supply=p=>policy(p.id).enabled?Math.max(0,p.stock-policy(p.id).buffer-pendingCases(p.id)):0
 const inventory=(sku,d)=>{
  const p=Demo.find(Demo.data.inventory,sku)
  if(!p)return null
  return {...p,pending:pendingCases(sku),available:enabled(d)?supply(p):0,cents:Math.round(p.cost*(10000-terms(d))/100)}
 }
 function calc(p,n,zip){
  const sh=commerce().warehouse.shipping
  if(!p||!Number.isInteger(n)||n<1)return {}
  const goods=n*p.cents,freight=/^\d{5}$/.test(zip)&&sh.demo_zip_prefixes.includes(zip.slice(0,3))?Math.round(100*(sh.base_per_order+n*p.shipping_per_unit)):null
  return {goods,freight,cost:freight==null?null:goods+freight}
 }
 function quote(l){
  const p=inventory(l.sku,shop(l.shop).dealer),cost=calc(p,1,l.zip).cost
  const retail=l.auto&&cost!=null?Math.ceil(cost*100/(100-l.margin)):l.retail
  const status=!l.live?'Draft':!canSell(l.sku,shop(l.shop).dealer)?'On hold':p.available<1?'Out of stock':cost==null||retail<cost||retail>10000000?'Review price':'Listed'
  return {p,cost,retail,status}
 }
 function check(s){
  const l=db().listings.find(x=>x.shop===s.shop&&x.code===s.code)
  if(!l)return {issue:'Link SKU'}
  const {p,status}=quote(l),q=calc(p,s.qty,s.zip)
  let issue=status==='Listed'?'':status==='Draft'?'Publish draft':status
  if(!issue&&s.qty>p.available)issue='Insufficient stock'
  if(!issue&&q.cost==null)issue='Check delivery ZIP'
  if(!issue&&s.retail*s.qty<q.cost)issue='Below cost'
  return {...q,l,p,issue}
 }
 const isRef=v=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(v)
 function parseOrders(raw,shopId){
  const seen=new Set(db().sales.filter(x=>x.shop===shopId).map(x=>x.ref))
  const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(x=>x.trim())
  if(lines[0]?.toLowerCase().replace(/[\s"]/g,'')==='order_id,store_sku,quantity,unit_price,zip')lines.shift()
  if(!lines.length||lines.length>200)throw Error('Include 1–200 order rows.')
  return lines.map((line,i)=>{
   const cells=line.split(',').map(x=>x.trim().replace(/^"(.*)"$/,'$1'))
   const [ref,code,q,price,zip]=cells
   if(cells.length!==5||!isRef(ref)||!isRef(code)||!/^\d+$/.test(q)||+q<1||+q>9999||!/^\d+(\.\d{1,2})?$/.test(price)||+price<=0||+price>100000||!/^\d{5}$/.test(zip))throw Error('Check row '+(i+1)+'. Use a reference, SKU, whole cases, unit price and five-digit ZIP.')
   const duplicate=seen.has(ref.toUpperCase());seen.add(ref.toUpperCase())
   return {id:Demo.uid(),shop:shopId,ref:ref.toUpperCase(),code:code.toUpperCase(),qty:+q,retail:Math.round(+price*100),zip,duplicate,created:Demo.now()}
  })
 }
 function validate(sku,dealer,qty){
  if(!canSell(sku,dealer))throw Error('Dropshipping is paused for this item or account.')
  if(inventory(sku,dealer).available<qty)throw Error('Insufficient dropshipping stock. Check the latest availability.')
 }
 const bridge=(saleId,d)=>db().sales.find(s=>s.id===saleId&&shop(s.shop)?.dealer===d)
 function bind(sale,o){
  const now=check(sale)
  if(sale.order||now.issue||now.l?.sku!==o.quote.sku||sale.qty!==o.quote.quantity||sale.zip!==o.quote.zip||sale.retail!==Math.round(o.quote.retail_price*100)||now.cost!==o.quote.total_cents)throw Error('The order changed or has already been submitted. Refresh your store.')
  Object.assign(sale,{order:o.id,sku:o.quote.sku,cost:o.quote.total_cents,submitted:Demo.now()})
 }
 function plan(rows,minimum){
  const stock=new Map()
  return rows.map(s=>{
   const k=check(s),sku=k.l?.sku,revenue=s.qty*s.retail,profit=revenue-k.cost
   let issue=s.order?'Already submitted':k.issue
   const margin=Math.floor(profit*10000/revenue)
   if(!issue&&margin<minimum*100)issue='Low margin'
   if(!issue){
    const available=stock.get(sku)??k.p.available
    if(available<s.qty)issue='Batch stock limit'
    else stock.set(sku,available-s.qty)
   }
   return {...s,issue,sku,profit,cost:k.cost,margin}
  })
 }
 const stateLabel={requested:'In review',reserved:'Stock reserved',shipped:'In transit',delivered:'Delivered',cancelled:'Cancelled'}
 return {plan,supply,db,commerce,usd,policy,terms,enabled,list,shop,findOrder,delivery,inventory,calc,quote,check,isRef,parseOrders,validate,bridge,bind,stateLabel}
})()


;
