/**
 * BrokerImportDialog.tsx — Client-side CSV / Excel (.xlsx) broker statement import panel for the
 * Portfolio Positions tab: file picker (5 MB / 5,000 rows max, stays in the browser), column
 * mapping remembered per header signature, IDX lots (x100) toggle, row-by-row preview (OK /
 * duplicate / error), and one-click import of OK rows.
 */
import { useMemo, useState } from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { useT, type TranslationKey } from '../i18n/index.ts';
import type { PortfolioTx } from '../utils/portfolio.ts';
import {
  guessColumnMapping,
  headerSignature,
  loadColumnMapping,
  MAX_IMPORT_BYTES,
  parseCsv,
  parseXlsxBytes,
  previewBrokerImport,
  saveColumnMapping,
  type ColumnMapping,
  type ParsedTable,
} from '../utils/brokerImport.ts';

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

const card = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-radar)' };
const muted = { color: 'var(--text-secondary)' };
const selectCls = 'w-full px-2.5 py-1.5 rounded-lg border text-xs bg-transparent';
const selectStyle = { borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' };

interface BrokerImportDialogProps {
  existing: PortfolioTx[];
  onImport: (okTxs: PortfolioTx[]) => void;
  onClose: () => void;
}

export function BrokerImportDialog({ existing, onImport, onClose }: BrokerImportDialogProps) {
  const t = useT();
  const [fileName, setFileName] = useState<string | null>(null);
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [fileErr, setFileErr] = useState<string | null>(null);

  const trReason = (reason: string | undefined): string => {
    if (!reason) return '';
    const brokerKey = `broker.err.${reason}` as TranslationKey;
    const brokerOut = t(brokerKey);
    if (brokerOut !== brokerKey) return brokerOut;
    const pfKey = `pf.err.${reason}` as TranslationKey;
    const pfOut = t(pfKey);
    return pfOut !== pfKey ? pfOut : reason;
  };

  const handleFile = async (file: File) => {
    setFileErr(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setFileErr(t('broker.err.fileTooLarge'));
      return;
    }
    try {
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith('.xlsx')
        ? await parseXlsxBytes(new Uint8Array(await file.arrayBuffer()))
        : parseCsv(await file.text());
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setFileErr(t('broker.err.emptyFile'));
        return;
      }
      const sig = headerSignature(parsed.headers);
      const initial = loadColumnMapping(sig) ?? guessColumnMapping(parsed.headers);
      setFileName(file.name);
      setTable(parsed);
      setMapping(initial);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'broker.err.badXlsx';
      const key = msg as TranslationKey;
      const out = t(key);
      setFileErr(out !== key ? out : t('broker.err.badXlsx'));
    }
  };

  const updateMapping = (patch: Partial<ColumnMapping>) => {
    if (!mapping || !table) return;
    const next = { ...mapping, ...patch };
    setMapping(next);
    saveColumnMapping(headerSignature(table.headers), next);
  };

  const preview = useMemo(() => {
    if (!table || !mapping) return null;
    return previewBrokerImport(table.rows, mapping, { existing, today: todayWib() });
  }, [table, mapping, existing]);

  const doConfirm = () => {
    if (!preview || !table || !mapping || preview.okTxs.length === 0) return;
    saveColumnMapping(headerSignature(table.headers), mapping);
    onImport(preview.okTxs);
  };

  const colOptions = (headers: string[]) =>
    headers.map((h, i) => (
      <option key={i} value={i} style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
        {h || `#${i + 1}`}
      </option>
    ));

  return (
    <section className="p-4 md:p-5 rounded-xl border space-y-4 min-w-0" style={card} aria-labelledby="broker-import-heading">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="broker-import-heading" className="text-base font-bold flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent-radar)' }} /> {t('broker.title')}
          </h2>
          <p className="text-xs mt-0.5" style={muted}>{t('broker.intro')}</p>
        </div>
        <button type="button" aria-label={t('pf.dismiss')} onClick={onClose} className="p-1">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer" style={{ borderColor: 'var(--border-subtle)' }}>
          <Upload className="w-3.5 h-3.5" /> {t('broker.chooseFile')}
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
        </label>
        {fileName && table && (
          <span className="text-xs font-mono-num" style={muted}>
            {t('broker.fileLoaded', { name: fileName, rows: table.rows.length })}
          </span>
        )}
      </div>

      {fileErr && <p role="alert" className="text-xs" style={{ color: 'var(--color-down)' }}>{fileErr}</p>}
      {table?.truncated && <p className="text-xs" style={{ color: 'var(--color-gold)' }}>{t('broker.truncated')}</p>}

      {table && mapping && (
        <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <h3 className="text-xs font-bold uppercase tracking-wide" style={muted}>{t('broker.mappingHeading')}</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colDate')}</span>
              <select value={mapping.dateCol} onChange={(e) => updateMapping({ dateCol: Number(e.target.value) })} className={selectCls} style={selectStyle}>
                {colOptions(table.headers)}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colSymbol')}</span>
              <select value={mapping.symbolCol} onChange={(e) => updateMapping({ symbolCol: Number(e.target.value) })} className={selectCls} style={selectStyle}>
                {colOptions(table.headers)}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colSide')}</span>
              <select value={mapping.sideCol} onChange={(e) => updateMapping({ sideCol: Number(e.target.value) })} className={selectCls} style={selectStyle}>
                {colOptions(table.headers)}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colQty')}</span>
              <select value={mapping.qtyCol} onChange={(e) => updateMapping({ qtyCol: Number(e.target.value) })} className={selectCls} style={selectStyle}>
                {colOptions(table.headers)}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colPrice')}</span>
              <select value={mapping.priceCol} onChange={(e) => updateMapping({ priceCol: Number(e.target.value) })} className={selectCls} style={selectStyle}>
                {colOptions(table.headers)}
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold block mb-1" style={muted}>{t('broker.colFee')}</span>
              <select
                value={mapping.feeCol === null ? -1 : mapping.feeCol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateMapping({ feeCol: v < 0 ? null : v });
                }}
                className={selectCls}
                style={selectStyle}
              >
                <option value={-1} style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                  {t('broker.none')}
                </option>
                {colOptions(table.headers)}
              </select>
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={mapping.qtyInLots}
              onChange={(e) => updateMapping({ qtyInLots: e.target.checked })}
            />
            {t('broker.qtyInLots')}
          </label>
        </div>
      )}

      {preview && (
        <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide" style={muted}>{t('broker.previewHeading')}</h3>
            <span className="text-xs font-mono-num" style={muted}>
              {t('broker.summary', {
                ok: preview.counts.ok,
                dup: preview.counts.duplicate,
                err: preview.counts.error,
                total: preview.counts.total,
              })}
            </span>
          </div>

          {preview.unknownSymbols.length > 0 && (
            <p className="text-xs" style={{ color: 'var(--color-gold)' }}>
              {t('broker.unknownList', { list: preview.unknownSymbols.join(', ') })}
            </p>
          )}

          <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                  <th className="px-2.5 py-1.5 font-semibold">{t('broker.colRow')}</th>
                  <th className="px-2.5 py-1.5 font-semibold">{t('pf.date')}</th>
                  <th className="px-2.5 py-1.5 font-semibold">{t('pf.asset')}</th>
                  <th className="px-2.5 py-1.5 font-semibold">{t('pf.type')}</th>
                  <th className="px-2.5 py-1.5 font-semibold text-right">{t('pf.quantity')}</th>
                  <th className="px-2.5 py-1.5 font-semibold text-right">{t('table.price')}</th>
                  <th className="px-2.5 py-1.5 font-semibold">{t('broker.colStatus')}</th>
                  <th className="px-2.5 py-1.5 font-semibold">{t('broker.colDetail')}</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 200).map((r) => {
                  const statusColor =
                    r.status === 'ok' ? 'var(--color-up)' : r.status === 'duplicate' ? 'var(--color-gold)' : 'var(--color-down)';
                  return (
                    <tr key={r.rowNumber} className="border-t font-mono-num" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-2.5 py-1.5 whitespace-nowrap">{r.rowNumber}</td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap">{r.tx?.date ?? r.rawDate}</td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap font-semibold">{r.tx?.symbol ?? r.rawSymbol}</td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap">{r.tx ? (r.tx.side === 'buy' ? t('pf.buy') : t('pf.sell')) : r.rawSide}</td>
                      <td className="px-2.5 py-1.5 text-right whitespace-nowrap">{r.tx ? r.tx.quantity : r.rawQty}</td>
                      <td className="px-2.5 py-1.5 text-right whitespace-nowrap">{r.tx ? r.tx.price : r.rawPrice}</td>
                      <td className="px-2.5 py-1.5 whitespace-nowrap font-sans font-semibold" style={{ color: statusColor }}>
                        {t(`broker.status.${r.status}` as TranslationKey)}
                      </td>
                      <td className="px-2.5 py-1.5 font-sans" style={muted}>{trReason(r.reason)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={preview.counts.ok === 0}
              onClick={doConfirm}
              className="px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent-radar)', color: 'var(--on-accent)' }}
            >
              {t('broker.importBtn', { n: preview.counts.ok })}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
