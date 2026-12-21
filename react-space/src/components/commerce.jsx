import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  FileUp,
  Package,
  RefreshCw,
  Warehouse,
} from "lucide-react";
import { BusinessApiError, createBusinessApiClient } from "../../../packages/business-api/index.mjs";
import { Badge, Button, Card, cn } from "./ui.jsx";

const PRODUCT_NUMBERS = new Set(["unit_price_cents", "shipping_per_unit_cents", "moq", "lead_days"]);
const INVENTORY_NUMBERS = new Set(["stock", "reserved", "as_of"]);

function requestId() {
  return window.crypto?.randomUUID?.() || `commerce-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function errorText(error) {
  if (error instanceof BusinessApiError) {
    if (error.code === "FORBIDDEN_SCOPE") return "当前业务不在这个经营空间内。";
    if (error.code === "CAPABILITY_UNAVAILABLE") return "当前部署还没有提供这项商业接口。";
    if (error.code === "NETWORK_ERROR") return "商业服务暂时无法连接，请稍后重试。";
    if (error.code === "INVALID_INPUT") return "导入内容不符合接口要求，请检查字段和数值。";
  }
  return error?.message || "暂时无法读取商品与库存。";
}

function formatDate(value) {
  if (value === null || value === undefined || value === "") return "尚未导入时间";
  const number = Number(value);
  const date = Number.isFinite(number) && number > 0
    ? new Date(number < 100000000000 ? number * 1000 : number)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "时间格式无效";
  return date.toLocaleString("zh-CN", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

function money(cents, currency = "USD") {
  if (!Number.isSafeInteger(cents)) return "待核对";
  try {
    return new Intl.NumberFormat("zh-CN", { style: "currency", currency, maximumFractionDigits: 2 }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

function splitCsv(value) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const separator = value.split(/\r?\n/, 1)[0]?.includes("\t") ? "\t" : ",";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === '"' && quoted && value[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') quoted = !quoted;
    else if (!quoted && character === separator) {
      row.push(cell.trim());
      cell = "";
    } else if (!quoted && (character === "\n" || character === "\r")) {
      if (character === "\r" && value[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(item => item !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += character;
  }
  if (quoted) throw new Error("CSV 引号没有闭合。");
  if (cell || row.length) {
    row.push(cell.trim());
    if (row.some(item => item !== "")) rows.push(row);
  }
  return rows;
}

function scalar(key, value) {
  if (value === "") return undefined;
  if (PRODUCT_NUMBERS.has(key) || INVENTORY_NUMBERS.has(key)) {
    const number = Number(value);
    if (!Number.isFinite(number) || !Number.isSafeInteger(number)) throw new Error(`${key} 必须是整数。`);
    return number;
  }
  return String(value).trim();
}

function matrixToRows(matrix) {
  if (!Array.isArray(matrix) || matrix.length < 2) throw new Error("表格至少需要一行标题和一条记录。");
  const headers = matrix[0].map(value => String(value ?? "").trim());
  if (!headers.length || headers.some(header => !header)) throw new Error("表格标题不能为空。");
  return matrix.slice(1).filter(row => row.some(value => String(value ?? "").trim())).map(row => {
    const item = {};
    headers.forEach((header, index) => {
      const value = scalar(header, String(row[index] ?? "").trim());
      if (value !== undefined) item[header] = value;
    });
    return item;
  });
}

function textToRows(value) {
  const source = value.trim();
  if (!source) throw new Error("请粘贴 JSON 或 CSV 内容。");
  if (source.startsWith("[") || source.startsWith("{")) {
    const parsed = JSON.parse(source);
    const rows = Array.isArray(parsed) ? parsed : parsed.products || parsed.inventory;
    if (!Array.isArray(rows)) throw new Error("JSON 必须是记录数组，或包含 products/inventory 数组。");
    return rows.map(row => {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("每条导入记录必须是对象。");
      return { ...row };
    });
  }
  return matrixToRows(splitCsv(source));
}

function importSummary(result) {
  if (!result || typeof result !== "object") return "导入完成，服务没有返回汇总。";
  const count = Number(result.row_count || 0);
  const created = Number(result.created || 0);
  const updated = Number(result.updated || 0);
  return `已导入 ${count} 条，新增 ${created} 条，更新 ${updated} 条。导入编号 ${result.import_id || "已记录"}`;
}

function ImportForm({ kind, onSubmit, readWorkbook, disabled }) {
  const [source, setSource] = useState("space-ui");
  const [value, setValue] = useState("");
  const [request, setRequest] = useState(requestId);
  const [asOf, setAsOf] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isInventory = kind === "inventory";

  const parse = useCallback((text, matrix) => {
    try {
      const rows = matrix ? matrixToRows(matrix) : textToRows(text);
      if (rows.length < 1 || rows.length > 1000) throw new Error("每批必须包含 1 到 1000 条记录。");
      setPreview(rows);
      setError("");
    } catch (nextError) {
      setPreview(null);
      setError(errorText(nextError));
    }
  }, []);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (readWorkbook) {
        const matrix = await readWorkbook(file);
        parse("", matrix);
      } else {
        parse(await file.text());
      }
    } catch (nextError) {
      setPreview(null);
      setError(errorText(nextError));
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    let rows;
    try {
      rows = preview || textToRows(value);
      if (!rows.length || rows.length > 1000) throw new Error("每批必须包含 1 到 1000 条记录。");
      if (isInventory && !asOf && rows.some(row => row.as_of === undefined || row.as_of === "")) {
        throw new Error("库存记录需要填写 as_of，或提供统一的生效时间。");
      }
      setSubmitting(true);
      const result = await onSubmit({ request_id: request, source: source.trim(), ...(isInventory && asOf ? { as_of: Math.floor(new Date(asOf).getTime() / 1000) } : {}), [kind]: rows });
      setValue("");
      setPreview(null);
      setRequest(requestId());
      setAsOf("");
      setError(importSummary(result));
    } catch (nextError) {
      setError(errorText(nextError));
    } finally {
      setSubmitting(false);
    }
  }

  return <form className="sp-commerce-import" onSubmit={submit}>
    <div className="sp-commerce-form-grid">
      <label>来源
        <input value={source} onChange={event => setSource(event.target.value)} maxLength={160} required />
      </label>
      {isInventory ? <label>统一生效时间（可选）
        <input type="datetime-local" value={asOf} onChange={event => setAsOf(event.target.value)} />
      </label> : <div className="sp-commerce-form-help">商品接口按 SKU 更新已有商品，重复 request_id 会安全重放。</div>}
    </div>
    <label>粘贴 JSON 或 CSV
      <textarea value={value} onChange={event => { setValue(event.target.value); setPreview(null); setError(""); }} rows={5}
        placeholder={isInventory
          ? '[{"sku":"SKU-001","warehouse":"Central","stock":20,"reserved":2,"as_of":1700000000}]'
          : '[{"sku":"SKU-001","name":"商品名称","unit":"case","unit_price_cents":6500}]'} />
    </label>
    <label className="sp-commerce-file"><FileUp size={15} />读取 .xlsx、CSV 或 TSV
      <input type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={handleFile} />
    </label>
    {preview ? <p className="sp-commerce-preview"><Check size={15} />已解析 {preview.length} 条记录，提交前仍会由 Business API 校验。</p> : null}
    {error ? <p className={`sp-commerce-feedback ${error.startsWith("已导入") ? "is-success" : "is-error"}`} role="status"><AlertCircle size={15} />{error}</p> : null}
    <Button type="submit" disabled={disabled || submitting} className="sp-commerce-submit">
      {submitting ? "正在导入…" : `确认导入${isInventory ? "库存" : "商品"}`}
    </Button>
  </form>;
}

export function ProductGallery({ products = [], currency = "USD", canImport, onImport, readWorkbook }) {
  return <section className="sp-commerce-section" aria-labelledby="sp-commerce-products-title">
    <header className="sp-commerce-section-head"><div><span className="sp-commerce-eyebrow"><Package size={14} /> ProductGallery</span><h3 id="sp-commerce-products-title">商品货盘</h3></div><Badge>{products.length} 个商品</Badge></header>
    {products.length ? <div className="sp-commerce-products">{products.map(product => <Card className="sp-commerce-product" key={product.id || product.sku}>
      <div className="sp-commerce-product-top"><strong>{product.name}</strong><Badge variant="outline">{product.sku}</Badge></div>
      <p>{product.description || "暂无商品说明"}</p>
      <dl><div><dt>供货价</dt><dd>{money(product.unitPriceCents, product.currency || currency)} / {product.unit}</dd></div><div><dt>可供</dt><dd>{product.available} {product.unit}</dd></div><div><dt>起订量</dt><dd>{product.moq || "未设置"}</dd></div></dl>
    </Card>)}</div> : <p className="sp-commerce-empty">还没有商品数据。负责人可以从真实货盘导入第一批商品。</p>}
    {canImport ? <details className="sp-commerce-import-details"><summary>导入商品</summary><ImportForm kind="products" onSubmit={onImport} readWorkbook={readWorkbook} /></details> : <p className="sp-commerce-readonly">只有企业负责人可以导入商品。</p>}
  </section>;
}

export function LiveInventory({ items = [], warehouse = "", asOf, canImport, onImport, readWorkbook }) {
  return <section className="sp-commerce-section" aria-labelledby="sp-commerce-inventory-title">
    <header className="sp-commerce-section-head"><div><span className="sp-commerce-eyebrow"><Warehouse size={14} /> LiveInventory</span><h3 id="sp-commerce-inventory-title">实时库存</h3></div><Badge>{items.length} 条库存</Badge></header>
    <div className="sp-commerce-inventory-meta"><span>{warehouse || "未指定仓库"}</span><span>数据时间 · {formatDate(asOf)}</span></div>
    {items.length ? <div className="sp-commerce-inventory-table" role="table" aria-label="实时库存"><div className="sp-commerce-inventory-row is-head" role="row"><span>SKU</span><span>仓库</span><span>可供</span><span>更新时间</span></div>{items.map(item => <div className="sp-commerce-inventory-row" role="row" key={`${item.id || item.sku}-${item.warehouse || "default"}`}><span><b>{item.sku}</b>{item.stock !== undefined ? <small>库存 {item.stock} · 已预留 {item.reserved ?? 0}</small> : null}</span><span>{item.warehouse || "未指定"}</span><span className={item.available > 0 ? "is-available" : "is-empty"}>{item.available}</span><span>{formatDate(item.asOf)}</span></div>)}</div> : <p className="sp-commerce-empty">还没有库存快照。导入真实仓库库存后，这里会显示可供数量和生效时间。</p>}
    {canImport ? <details className="sp-commerce-import-details"><summary>导入库存</summary><ImportForm kind="inventory" onSubmit={onImport} readWorkbook={readWorkbook} /></details> : <p className="sp-commerce-readonly">只有企业负责人可以导入库存。</p>}
  </section>;
}

export function CommercePanel({ model = {} }) {
  const [tab, setTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const client = useMemo(() => createBusinessApiClient({
    spaceToken: model.spaceToken,
    businessId: model.businessId,
    csrfToken: model.csrfToken,
    headers: { "X-JBR-Space": "1" },
  }), [model.spaceToken, model.businessId, model.csrfToken]);

  const refresh = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      setData(await client.loadComponentData());
    } catch (nextError) {
      setError(errorText(nextError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [client]);

  useEffect(() => { refresh(); }, [refresh]);

  async function importRows(kind, input) {
    const result = kind === "products" ? await client.importProducts(input) : await client.importInventory(input);
    setNotice(importSummary(result));
    await refresh(true);
    return result;
  }

  const canImport = model.role === "owner";
  return <Card className="sp-commerce-panel">
    <header className="sp-commerce-panel-head"><div><span className="sp-commerce-eyebrow">商业组件运行数据</span><h2>商品与库存</h2><p>{model.businessName || "当前业务"} · 数据来自 Business API</p></div><Button variant="outline" size="sm" onClick={() => refresh(true)} disabled={loading || refreshing} aria-label="刷新商品与库存"><RefreshCw size={15} className={cn(refreshing && "sp-commerce-spin")} />刷新</Button></header>
    {notice ? <p className="sp-commerce-notice" role="status"><Check size={15} />{notice}</p> : null}
    {error ? <p className="sp-commerce-feedback is-error" role="alert"><AlertCircle size={15} />{error}</p> : null}
    <div className="sp-commerce-tabs" role="tablist" aria-label="商业组件">
      <Button role="tab" aria-selected={tab === "products"} className={tab === "products" ? "is-active" : ""} onClick={() => setTab("products")}><Package size={15} />商品货盘</Button>
      <Button role="tab" aria-selected={tab === "inventory"} className={tab === "inventory" ? "is-active" : ""} onClick={() => setTab("inventory")}><Warehouse size={15} />实时库存</Button>
    </div>
    {loading ? <p className="sp-commerce-loading">正在读取真实商品和库存…</p> : tab === "products" ? <ProductGallery products={data?.catalog?.products || []} currency={data?.commerce?.currency} canImport={canImport} onImport={input => importRows("products", input)} readWorkbook={model.readWorkbook} /> : <LiveInventory items={data?.inventory?.items || []} warehouse={data?.inventory?.warehouse} asOf={data?.inventory?.asOf} canImport={canImport} onImport={input => importRows("inventory", input)} readWorkbook={model.readWorkbook} />}
  </Card>;
}

