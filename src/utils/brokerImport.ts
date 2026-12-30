/**
 * brokerImport.ts — Pure client-side broker statement importer (.csv and .xlsx) for the Portfolio
 * page: parses comma/semicolon CSV (quoted fields, BOM) and .xlsx workbooks (reusing xlsxSheet.ts
 * with Web DecompressionStream, no server upload), supports Indonesian & English number/date
 * formats, IDX lots (x100), generic column mapping remembered per header signature, asset symbol
 * matching, duplicate detection, validateTx checks, and undo snapshot helpers.
 */
import { ALL_ASSETS, getAssetByCode, getAssetBySymbol, searchAssets, type AssetConfig } from '../config/assets.ts';
import { isHoldable, SHARES_PER_LOT, validateTx, type PortfolioTx, type TxSide } from './portfolio.ts';
import { parseSharedStrings, parseSheetRows, sheetPaths, type CellValue, type SheetRows } from './xlsxSheet.ts';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5_000;
const MAPPING_STORAGE_KEY = 'assetradar_broker_map_v1';

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  truncated: boolean;
}

export interface ColumnMapping {
  dateCol: number;
  symbolCol: number;
  sideCol: number;
  qtyCol: number;
  priceCol: number;
  feeCol: number | null;
  qtyInLots: boolean;
}

export type PreviewStatus = 'ok' | 'duplicate' | 'error';

export interface BrokerPreviewRow {
  /** 1-based row number in the uploaded file (header = 1, first data row = 2). */
  rowNumber: number;
  rawDate: string;
  rawSymbol: string;
  rawSide: string;
  rawQty: string;
  rawPrice: string;
  rawFee: string;
  status: PreviewStatus;
  /** Error message key or validateTx error string. */
  reason?: string;
  tx?: PortfolioTx;
}

export interface BrokerPreviewResult {
  rows: BrokerPreviewRow[];
  okTxs: PortfolioTx[];
  unknownSymbols: string[];
  counts: { total: number; ok: number; duplicate: number; error: number };
}

/** Detects whether a CSV line uses semicolon or comma outside quoted fields. */
function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
    }
  }
  return semis > commas ? ';' : ',';
}

/** Parses CSV text (BOM-safe, comma or semicolon, RFC 4180 quoted fields). */
export function parseCsv(rawText: string, maxRows = MAX_IMPORT_ROWS): ParsedTable {
  const text = rawText.replace(/^\uFEFF/, '');
  const delim = detectDelimiter(text);
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c !== '')) records.push(row);
      row = [];
      field = '';
      if (records.length > maxRows + 1) break;
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) records.push(row);
  }

  if (records.length === 0) return { headers: [], rows: [], truncated: false };
  const headers = records[0];
  const truncated = records.length - 1 > maxRows;
  const rows = records.slice(1, 1 + maxRows);
  return { headers, rows, truncated };
}

/** Excel column letters ("A" -> 0, "AA" -> 26). */
function colLettersToIndex(letters: string): number {
  let n = 0;
  for (let i = 0; i < letters.length; i++) {
    n = n * 26 + (letters.charCodeAt(i) - 64);
  }
  return n - 1;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const writePromise = writer.write(copy).then(() => writer.close());
  const chunks: Uint8Array[] = [];
  const reader = ds.readable.getReader();
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  await writePromise;
  const total = chunks.reduce((s, c) => s + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/** Reads an .xlsx file in the browser using Web DecompressionStream + existing xlsxSheet.ts parsers. */
export async function parseXlsxBytes(bytes: Uint8Array, maxRows = MAX_IMPORT_ROWS): Promise<ParsedTable> {
  if (bytes.byteLength > MAX_IMPORT_BYTES) throw new Error('broker.err.fileTooLarge');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.byteLength - 22; i >= Math.max(0, bytes.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('broker.err.badXlsx');

  const decoder = new TextDecoder('utf-8');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries = new Map<string, () => Promise<Uint8Array>>();

  for (let k = 0; k < count; k++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('broker.err.badXlsx');
    const method = view.getUint16(p + 10, true);
    const compressed = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    entries.set(name, async () => {
      if (view.getUint32(local, true) !== 0x04034b50) throw new Error('broker.err.badXlsx');
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const slice = bytes.subarray(start, start + compressed);
      if (method === 0) return slice;
      if (method === 8) return inflateRaw(slice);
      throw new Error('broker.err.badXlsx');
    });
    p += 46 + nameLen + extraLen + commentLen;
  }

  const readText = async (name: string): Promise<string> => {
    const fn = entries.get(name);
    return fn ? decoder.decode(await fn()) : '';
  };

  const sheets = sheetPaths(await readText('xl/workbook.xml'), await readText('xl/_rels/workbook.xml.rels'));
  const firstPath = [...sheets.values()][0] ?? (entries.has('xl/worksheets/sheet1.xml') ? 'xl/worksheets/sheet1.xml' : null);
  if (!firstPath || !entries.has(firstPath)) throw new Error('broker.err.badXlsx');

  const shared = parseSharedStrings(await readText('xl/sharedStrings.xml'));
  const sheetRows = parseSheetRows(await readText(firstPath), shared);
  return sheetRowsToTable(sheetRows, maxRows);
}

/** Converts xlsxSheet.ts SheetRows to a dense header + data row table. */
export function sheetRowsToTable(sheetRows: SheetRows, maxRows = MAX_IMPORT_ROWS): ParsedTable {
  const rowNums = [...sheetRows.keys()].sort((a, b) => a - b);
  if (rowNums.length === 0) return { headers: [], rows: [], truncated: false };

  let maxCol = 0;
  for (const cells of sheetRows.values()) {
    for (const col of cells.keys()) {
      const idx = colLettersToIndex(col);
      if (idx > maxCol) maxCol = idx;
    }
  }

  const toRow = (cells: Map<string, CellValue>): string[] => {
    const arr = new Array<string>(maxCol + 1).fill('');
    for (const [col, val] of cells) {
      arr[colLettersToIndex(col)] = String(val).trim();
    }
    return arr;
  };

  const nonEmpty: string[][] = [];
  for (const n of rowNums) {
    const r = toRow(sheetRows.get(n)!);
    if (r.some((c) => c !== '')) nonEmpty.push(r);
    if (nonEmpty.length > maxRows + 1) break;
  }

  if (nonEmpty.length === 0) return { headers: [], rows: [], truncated: false };
  return {
    headers: nonEmpty[0],
    rows: nonEmpty.slice(1, 1 + maxRows),
    truncated: nonEmpty.length - 1 > maxRows,
  };
}

/** Parses Indonesian ("1.234,5", "1.234.567") and English ("1,234.5", "1,234,567") numbers. */
export function parseBrokerNumber(raw: string): number {
  let s = raw.trim().replace(/^(?:Rp\.?|IDR|USD|US\$|\$)\s*/i, '').replace(/\s+/g, '');
  if (!s) return NaN;
  const neg = s.startsWith('-') || (s.startsWith('(') && s.endsWith(')'));
  s = s.replace(/^[-(]+|\)+$/g, '');
  if (!/^[\d.,]+$/.test(s)) return NaN;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let normalized: string;
  if (lastDot >= 0 && lastComma >= 0) {
    // Whichever appears last is the decimal separator
    normalized = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const parts = s.split(',');
    // Multiple commas -> thousands separator; single comma with 3 digits after non-zero integer -> thousands
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0')) {
      normalized = s.replace(/,/g, '');
    } else {
      normalized = s.replace(',', '.');
    }
  } else if (lastDot >= 0) {
    const parts = s.split('.');
    // Same rule as the comma: "1.500" is Indonesian for 1500 (IDX prices/shares), "1.50" stays 1.5
    const thousands = parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0';
    normalized = parts.length > 2 || thousands ? s.replace(/\./g, '') : s;
  } else {
    normalized = s;
  }

  const n = Number(normalized);
  if (!Number.isFinite(n)) return NaN;
  return neg ? -n : n;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7,
  aug: 8, agu: 8, agt: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
};

function validIso(y: number, m: number, d: number): string | null {
  if (!(y >= 1970 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Parses YYYY-MM-DD, DD/MM/YYYY, DD-MMM-YYYY (EN/ID), or Excel serial date numbers. */
export function parseBrokerDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // Excel serial date (e.g. 45658 = 2025-01-01)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial >= 25569 && serial <= 73050) {
      const ms = Date.UTC(1899, 11, 30) + serial * 86_400_000;
      return new Date(ms).toISOString().slice(0, 10);
    }
  }

  // YYYY-MM-DD or YYYY/MM/DD (with optional time suffix)
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (iso) return validIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (with optional time suffix)
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[T\s].*)?$/.exec(s);
  if (dmy) return validIso(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));

  // DD-MMM-YYYY or DD MMM YYYY (e.g. 15-Jan-2025, 05 Mei 2025)
  const dMonY = /^(\d{1,2})[\s/-]+([A-Za-z]{3,4})[\s/-]+(\d{4})(?:[T\s].*)?$/.exec(s);
  if (dMonY) {
    const mon = MONTHS[dMonY[2].toLowerCase()];
    if (mon) return validIso(Number(dMonY[3]), mon, Number(dMonY[1]));
  }

  return null;
}

/** Parses buy/sell wording in English or Indonesian. */
export function parseBrokerSide(raw: string): TxSide | null {
  const s = raw.trim().toLowerCase();
  if (['buy', 'b', 'beli', 'purchase', 'bid'].includes(s) || s.startsWith('buy ') || s.startsWith('beli ')) return 'buy';
  if (['sell', 's', 'jual', 'sale', 'ask'].includes(s) || s.startsWith('sell ') || s.startsWith('jual ')) return 'sell';
  return null;
}

/** Matches a broker ticker/code to an AssetRadar asset (IDX 4-letter codes map to <CODE>.JK). */
export function matchBrokerAsset(raw: string): AssetConfig | null {
  const cleaned = raw.trim().replace(/^(?:IDX|BEI|NASDAQ|NYSE|XIDX):/i, '').replace(/^\$/, '').trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();

  const direct = getAssetBySymbol(upper) ?? getAssetByCode(upper);
  if (direct) return direct;

  if (/^[A-Z]{4}$/.test(upper)) {
    const idx = getAssetBySymbol(`${upper}.JK`);
    if (idx) return idx;
  }

  // Try crypto pair shorthand like BTC -> BTC/IDR
  const cryptoIdr = getAssetBySymbol(`${upper}/IDR`);
  if (cryptoIdr) return cryptoIdr;

  const exact = ALL_ASSETS.find(
    (a) =>
      a.shortName.toUpperCase() === upper ||
      a.id.toUpperCase() === upper ||
      a.aliases?.some((al) => al.toUpperCase() === upper)
  );
  if (exact) return exact;

  const found = searchAssets(cleaned, 1);
  if (found.length === 1 && (found[0].code.toUpperCase() === upper || found[0].shortName.toUpperCase() === upper)) {
    return found[0];
  }
  return null;
}

/** Stable signature for a CSV/XLSX header row (used to remember the last column mapping). */
export function headerSignature(headers: string[]): string {
  return headers.map((h) => h.trim().toLowerCase()).join('|');
}

/** Heuristic default column mapping from common English/Indonesian broker header names. */
export function guessColumnMapping(headers: string[]): ColumnMapping {
  const norm = headers.map((h) => h.trim().toLowerCase());
  const find = (patterns: RegExp[]): number => norm.findIndex((h) => patterns.some((p) => p.test(h)));

  const dateCol = Math.max(0, find([/^(trade\s*)?date$/, /tanggal/, /\btgl\b/, /waktu/]));
  const symbolCol = Math.max(0, find([/^(stock\s*)?(code|symbol|ticker)$/, /kode/, /emiten/, /saham/, /asset/, /instrumen/]));
  const sideCol = Math.max(0, find([/^(side|action|type|b\/s)$/, /beli.*jual/, /jenis/, /arah/, /transaksi/]));
  const qtyIdx = find([/^(qty|quantity|lot|lots|shares|volume)$/, /jumlah/, /\blot\b/, /lembar/]);
  const qtyCol = Math.max(0, qtyIdx);
  const priceCol = Math.max(0, find([/^(avg\.?\s*)?price$/, /harga/]));
  const feeIdx = find([/^(fee|fees|commission|comm|biaya|komisi|brokerage)/]);
  const qtyInLots = qtyIdx >= 0 && /\blot/i.test(norm[qtyIdx]);

  return {
    dateCol,
    symbolCol,
    sideCol,
    qtyCol,
    priceCol,
    feeCol: feeIdx >= 0 ? feeIdx : null,
    qtyInLots,
  };
}

/** Loads the saved column mapping for a header signature (wrapped in try/catch). */
export function loadColumnMapping(sig: string): ColumnMapping | null {
  try {
    const raw = JSON.parse(localStorage.getItem(MAPPING_STORAGE_KEY) ?? 'null');
    const saved = raw && typeof raw === 'object' ? raw[sig] : null;
    if (
      saved &&
      typeof saved.dateCol === 'number' &&
      typeof saved.symbolCol === 'number' &&
      typeof saved.sideCol === 'number' &&
      typeof saved.qtyCol === 'number' &&
      typeof saved.priceCol === 'number' &&
      (saved.feeCol === null || typeof saved.feeCol === 'number') &&
      typeof saved.qtyInLots === 'boolean'
    ) {
      return saved as ColumnMapping;
    }
  } catch {
    // Storage unavailable
  }
  return null;
}

/** Saves the user's column mapping for a header signature (wrapped in try/catch). */
export function saveColumnMapping(sig: string, mapping: ColumnMapping): void {
  try {
    const raw = JSON.parse(localStorage.getItem(MAPPING_STORAGE_KEY) ?? '{}');
    const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    map[sig] = mapping;
    localStorage.setItem(MAPPING_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function isSameTx(a: Pick<PortfolioTx, 'symbol' | 'date' | 'side' | 'quantity' | 'price'>, b: PortfolioTx): boolean {
  return (
    a.symbol === b.symbol &&
    a.date === b.date &&
    a.side === b.side &&
    Math.abs(a.quantity - b.quantity) < 1e-6 &&
    Math.abs(a.price - b.price) < 1e-6
  );
}

/**
 * Validates and classifies every row of a parsed broker statement into OK / duplicate / error.
 * Uses the existing `validateTx` to ensure imported transactions obey all portfolio rules.
 */
export function previewBrokerImport(
  rows: string[][],
  mapping: ColumnMapping,
  opts: { existing: PortfolioTx[]; today: string; resolveAsset?: (raw: string) => AssetConfig | null }
): BrokerPreviewResult {
  const resolveAsset = opts.resolveAsset ?? matchBrokerAsset;
  const unknownSet = new Set<string>();
  const previewRows: BrokerPreviewRow[] = [];

  interface Candidate {
    index: number;
    draft: { symbol: string; side: TxSide; date: string; quantity: number; price: number; fee: number };
  }
  const candidates: Candidate[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNumber = i + 2;
    const rawDate = r[mapping.dateCol] ?? '';
    const rawSymbol = r[mapping.symbolCol] ?? '';
    const rawSide = r[mapping.sideCol] ?? '';
    const rawQty = r[mapping.qtyCol] ?? '';
    const rawPrice = r[mapping.priceCol] ?? '';
    const rawFee = mapping.feeCol !== null ? (r[mapping.feeCol] ?? '') : '';

    const base: BrokerPreviewRow = { rowNumber, rawDate, rawSymbol, rawSide, rawQty, rawPrice, rawFee, status: 'error' };

    const date = parseBrokerDate(rawDate);
    if (!date) {
      previewRows.push({ ...base, reason: 'badDate' });
      continue;
    }

    const asset = resolveAsset(rawSymbol);
    if (!asset) {
      if (rawSymbol.trim()) unknownSet.add(rawSymbol.trim().toUpperCase());
      previewRows.push({ ...base, reason: 'unknownSymbol' });
      continue;
    }
    if (!isHoldable(asset)) {
      previewRows.push({ ...base, reason: 'notHoldable' });
      continue;
    }

    const side = parseBrokerSide(rawSide);
    if (!side) {
      previewRows.push({ ...base, reason: 'badSide' });
      continue;
    }

    const parsedQty = parseBrokerNumber(rawQty);
    const quantity = mapping.qtyInLots && asset.group === 'idStock' ? parsedQty * SHARES_PER_LOT : parsedQty;
    if (!(quantity > 0) || !Number.isFinite(quantity)) {
      previewRows.push({ ...base, reason: 'badQty' });
      continue;
    }

    const price = parseBrokerNumber(rawPrice);
    if (!(price > 0) || !Number.isFinite(price)) {
      previewRows.push({ ...base, reason: 'badPrice' });
      continue;
    }

    const fee = rawFee.trim() === '' ? 0 : parseBrokerNumber(rawFee);
    if (!(fee >= 0) || !Number.isFinite(fee)) {
      previewRows.push({ ...base, reason: 'badFee' });
      continue;
    }

    const draft = { symbol: asset.symbol, side, date, quantity, price, fee };
    if (opts.existing.some((e) => isSameTx(draft, e))) {
      previewRows.push({ ...base, status: 'duplicate' });
      continue;
    }

    const idx = previewRows.length;
    previewRows.push({ ...base, status: 'ok' });
    candidates.push({ index: idx, draft });
  }

  // Validate chronological candidates via existing validateTx (buys before sells on the same date)
  const ordered = [...candidates].sort(
    (a, b) =>
      a.draft.date.localeCompare(b.draft.date) ||
      (a.draft.side === b.draft.side ? a.index - b.index : a.draft.side === 'buy' ? -1 : 1)
  );
  const running = [...opts.existing];
  const okTxs: PortfolioTx[] = [];
  const stamp = Date.now().toString(36);

  for (const c of ordered) {
    const errs = validateTx(c.draft, running, opts.today);
    if (errs.length > 0) {
      previewRows[c.index] = { ...previewRows[c.index], status: 'error', reason: errs[0] };
      continue;
    }
    const tx: PortfolioTx = {
      id: `imp-${stamp}-${c.index}`,
      ...c.draft,
    };
    running.push(tx);
    okTxs.push(tx);
    previewRows[c.index] = { ...previewRows[c.index], status: 'ok', tx };
  }

  const counts = {
    total: previewRows.length,
    ok: previewRows.filter((r) => r.status === 'ok').length,
    duplicate: previewRows.filter((r) => r.status === 'duplicate').length,
    error: previewRows.filter((r) => r.status === 'error').length,
  };

  return {
    rows: previewRows,
    okTxs,
    unknownSymbols: [...unknownSet].sort(),
    counts,
  };
}

/** Merges OK imported transactions onto an existing portfolio, returning the undo snapshot too. */
export function applyBrokerImport(existing: PortfolioTx[], okTxs: PortfolioTx[]): { next: PortfolioTx[]; undoSnapshot: PortfolioTx[] } {
  const undoSnapshot = existing.map((t) => ({ ...t }));
  return { next: [...existing, ...okTxs], undoSnapshot };
}
