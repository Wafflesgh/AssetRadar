/**
 * PortfolioGoals.tsx — Goals & Target Allocation tab (#/portfolio/goals): manage savings goals
 * linked to all or selected asset classes (plain arithmetic monthly contribution, no return
 * projection) and edit a 100%-sum target mix per asset class with drift and add-only rebalance
 * math. Synced via the `goals` collection. Information and education only, not investment advice.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import type { AssetConfig } from '../config/assets.ts';
import { PROFILE_ALLOCATIONS, profileForAnswers, type Allocation } from '../config/riskProfiles.ts';
import { onSyncApplied } from '../services/syncService.ts';
import { useT, type TranslationKey } from '../i18n/index.ts';
import { formatNumber, formatRupiah } from '../utils/format.ts';
import { assetClassOf, type AssetClass, type ValuedPosition } from '../utils/portfolio.ts';
import { getGoalsRaw, getSavedRiskResult, saveGoals } from '../utils/storage.ts';
import {
  ASSET_CLASSES,
  computeAllocationDrift,
  goalProgress,
  parseGoalsItems,
  serializeGoalsItems,
  targetMixFromRiskProfile,
  validateGoal,
  validateTargetMix,
  type ClassValuesIdr,
  type GoalItem,
  type TargetMix,
  type TargetMixRecord,
} from '../utils/goals.ts';

const card = { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' };
const muted = { color: 'var(--text-secondary)' };
const DEFAULT_MIX: TargetMix = { stocks: 60, gold: 20, crypto: 10, other: 10 };

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function parseNum(text: string): number {
  const s = text.replace(/[\s,]/g, '');
  return s === '' ? NaN : Number(s);
}

interface GoalDraft {
  id?: string;
  name: string;
  amount: string;
  targetDate: string;
  linkAll: boolean;
  classes: AssetClass[];
}

const emptyGoalDraft = (): GoalDraft => ({
  name: '',
  amount: '',
  targetDate: '',
  linkAll: true,
  classes: ['stocks'],
});

export function PortfolioGoals({ positions }: { positions: Array<{ asset: AssetConfig; v: ValuedPosition }> }) {
  const t = useT();
  const initial = useMemo(() => parseGoalsItems(getGoalsRaw()), []);
  const [goals, setGoals] = useState<GoalItem[]>(initial.goals);
  const [savedMix, setSavedMix] = useState<TargetMixRecord | null>(initial.allocation);

  const riskSaved = getSavedRiskResult();
  const riskProfile = riskSaved ? profileForAnswers(riskSaved.answers) : null;
  const riskSuggestion: TargetMix | null = useMemo(() => {
    if (!riskSaved || !riskProfile) return null;
    const alloc: Allocation = riskSaved.customAllocation ? (riskSaved.customAllocation as Allocation) : PROFILE_ALLOCATIONS[riskProfile];
    return targetMixFromRiskProfile(alloc);
  }, [riskSaved, riskProfile]);

  const effectiveMix: TargetMix = savedMix ?? riskSuggestion ?? DEFAULT_MIX;
  const [mixDraft, setMixDraft] = useState<Record<AssetClass, string>>(() => ({
    stocks: String(effectiveMix.stocks),
    gold: String(effectiveMix.gold),
    crypto: String(effectiveMix.crypto),
    other: String(effectiveMix.other),
  }));
  const [mixError, setMixError] = useState<string | null>(null);
  const [mixNotice, setMixNotice] = useState<string | null>(null);

  useEffect(
    () =>
      onSyncApplied(['goals'], () => {
        const next = parseGoalsItems(getGoalsRaw());
        setGoals(next.goals);
        setSavedMix(next.allocation);
        if (next.allocation) {
          setMixDraft({
            stocks: String(next.allocation.stocks),
            gold: String(next.allocation.gold),
            crypto: String(next.allocation.crypto),
            other: String(next.allocation.other),
          });
        }
      }),
    []
  );

  const [draft, setDraft] = useState<GoalDraft | null>(null);
  const [goalErr, setGoalErr] = useState<string | null>(null);

  const persist = (nextGoals: GoalItem[], nextMix: TargetMixRecord | null) => {
    setGoals(nextGoals);
    setSavedMix(nextMix);
    saveGoals(serializeGoalsItems(nextGoals, nextMix));
  };

  const classValues = useMemo<ClassValuesIdr>(() => {
    const sums: ClassValuesIdr = { stocks: 0, gold: 0, crypto: 0, other: 0 };
    for (const x of positions) {
      if (x.v.quantity > 0 && x.v.marketValueIdr !== undefined && x.v.marketValueIdr > 0) {
        sums[assetClassOf(x.asset)] += x.v.marketValueIdr;
      }
    }
    return sums;
  }, [positions]);

  const today = todayWib();

  const startEditGoal = (g?: GoalItem) => {
    setGoalErr(null);
    if (!g) return setDraft(emptyGoalDraft());
    setDraft({
      id: g.id,
      name: g.name,
      amount: String(g.amountIdr),
      targetDate: g.targetDate,
      linkAll: g.linked === 'all',
      classes: g.linked === 'all' ? ['stocks'] : [...g.linked],
    });
  };

  const saveGoalDraft = () => {
    if (!draft) return;
    const candidate: GoalItem = {
      id: draft.id ?? `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'goal',
      name: draft.name.trim(),
      amountIdr: parseNum(draft.amount),
      targetDate: draft.targetDate,
      linked: draft.linkAll ? 'all' : draft.classes,
    };
    const err = validateGoal(candidate);
    if (err) {
      setGoalErr(t(`goals.err.${err}` as TranslationKey));
      return;
    }
    const nextGoals = draft.id ? goals.map((g) => (g.id === draft.id ? candidate : g)) : [...goals, candidate];
    persist(nextGoals, savedMix);
    setDraft(null);
  };

  const deleteGoal = (id: string) => {
    if (!window.confirm(t('goals.confirmDelete'))) return;
    persist(goals.filter((g) => g.id !== id), savedMix);
  };

  const parsedMixDraft: TargetMix = {
    stocks: parseNum(mixDraft.stocks),
    gold: parseNum(mixDraft.gold),
    crypto: parseNum(mixDraft.crypto),
    other: parseNum(mixDraft.other),
  };
  const draftSum = ASSET_CLASSES.reduce((s, c) => s + (Number.isFinite(parsedMixDraft[c]) ? parsedMixDraft[c] : 0), 0);

  const saveMixDraft = () => {
    const err = validateTargetMix(parsedMixDraft);
    if (err) {
      setMixError(t(`goals.err.${err}` as TranslationKey));
      setMixNotice(null);
      return;
    }
    const rec: TargetMixRecord = { id: 'allocation', kind: 'allocation', ...parsedMixDraft };
    persist(goals, rec);
    setMixError(null);
    setMixNotice(t('goals.mixSaved'));
  };

  const applyRiskSuggestion = () => {
    if (!riskSuggestion) return;
    setMixDraft({
      stocks: String(riskSuggestion.stocks),
      gold: String(riskSuggestion.gold),
      crypto: String(riskSuggestion.crypto),
      other: String(riskSuggestion.other),
    });
    const rec: TargetMixRecord = { id: 'allocation', kind: 'allocation', ...riskSuggestion };
    persist(goals, rec);
    setMixError(null);
    setMixNotice(t('goals.mixSaved'));
  };

  const drift = useMemo(() => computeAllocationDrift(classValues, effectiveMix), [classValues, effectiveMix]);
  const classLabel = (c: AssetClass) => t(`pf.class.${c}` as TranslationKey);
  const fieldCls = 'w-full px-3 py-2 rounded-lg border text-sm bg-transparent';
  const fieldStyle = { borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' };

  return (
    <div className="space-y-5 min-w-0 max-w-full">
      <section className="p-4 md:p-5 rounded-xl border space-y-2" style={card}>
        <h2 className="text-base md:text-lg font-bold flex items-center gap-2">
          <Target className="w-4 h-4" style={{ color: 'var(--accent-radar)' }} /> {t('goals.title')}
        </h2>
        <p className="text-xs" style={muted}>{t('goals.intro')}</p>
      </section>

      {/* Savings goals */}
      <section className="p-4 md:p-5 rounded-xl border space-y-4" style={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{t('goals.sectionGoals')}</h3>
          <button
            type="button"
            onClick={() => startEditGoal()}
            className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-radar)', color: 'var(--on-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" /> {t('goals.add')}
          </button>
        </div>

        {draft && (
          <div className="p-4 rounded-xl border space-y-3" style={{ borderColor: 'var(--accent-radar)', backgroundColor: 'var(--bg-surface-subtle)' }}>
            <h4 className="text-sm font-bold">{draft.id ? t('goals.edit') : t('goals.add')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-semibold block mb-1" style={muted}>{t('goals.name')}</span>
                <input
                  value={draft.name}
                  maxLength={80}
                  placeholder={t('goals.namePh')}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1" style={muted}>{t('goals.amount')}</span>
                <input
                  inputMode="decimal"
                  value={draft.amount}
                  placeholder="100000000"
                  onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1" style={muted}>{t('goals.date')}</span>
                <input
                  type="date"
                  value={draft.targetDate}
                  onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </label>
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold block" style={muted}>{t('goals.linked')}</span>
              <div className="flex flex-wrap gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={draft.linkAll} onChange={() => setDraft({ ...draft, linkAll: true })} />
                  {t('goals.linkedAll')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={!draft.linkAll} onChange={() => setDraft({ ...draft, linkAll: false })} />
                  {t('goals.linkedClasses')}
                </label>
              </div>
              {!draft.linkAll && (
                <div className="flex flex-wrap gap-2">
                  {ASSET_CLASSES.map((c) => {
                    const active = draft.classes.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            classes: active ? draft.classes.filter((x) => x !== c) : [...draft.classes, c],
                          })
                        }
                        className="px-2.5 py-1 rounded-md border text-xs font-semibold"
                        style={{
                          borderColor: active ? 'var(--accent-radar)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-radar)' : 'var(--text-secondary)',
                        }}
                      >
                        {classLabel(c)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {goalErr && <p role="alert" className="text-xs" style={{ color: 'var(--color-down)' }}>{goalErr}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={saveGoalDraft}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent-radar)', color: 'var(--on-accent)' }}
              >
                {t('common.save')}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        {goals.length === 0 ? (
          <p className="text-sm" style={muted}>{t('goals.empty')}</p>
        ) : (
          <div className="space-y-3">
            {goals.map((g) => {
              const p = goalProgress(g, classValues, today);
              const pctClamped = Math.min(100, Math.max(0, p.progress * 100));
              const linkedLabel = g.linked === 'all' ? t('goals.linkedAll') : g.linked.map(classLabel).join(', ');
              return (
                <article key={g.id} className="p-3.5 rounded-xl border space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold">{g.name}</h4>
                      <p className="text-[11px]" style={muted}>
                        {linkedLabel} · <span className="font-mono-num">{g.targetDate}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" aria-label={t('pf.editLabel')} onClick={() => startEditGoal(g)} className="p-1.5">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" aria-label={t('pf.deleteLabel')} onClick={() => deleteGoal(g.id)} className="p-1.5" style={{ color: 'var(--color-down)' }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pctClamped}%`,
                        backgroundColor: p.reached ? 'var(--color-up)' : 'var(--accent-radar)',
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono-num font-semibold">
                      {t('goals.progressOf', {
                        cur: formatRupiah(p.currentIdr, 0),
                        target: formatRupiah(g.amountIdr, 0),
                        pct: formatNumber(p.progress * 100, 1),
                      })}
                    </span>
                    <span style={{ color: p.reached ? 'var(--color-up)' : p.pastDue ? 'var(--color-down)' : 'var(--text-secondary)' }}>
                      {p.reached
                        ? t('goals.reached')
                        : p.pastDue
                          ? t('goals.pastDue')
                          : t('goals.monthlyNeeded', {
                              amount: formatRupiah(p.monthlyNeededIdr ?? 0, 0),
                              months: formatNumber(p.monthsLeft, 1),
                            })}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Target mix & drift */}
      <section className="p-4 md:p-5 rounded-xl border space-y-4" style={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">{t('goals.sectionMix')}</h3>
            <p className="text-xs" style={muted}>{t('goals.mixHint')}</p>
          </div>
          {riskSuggestion && (
            <button
              type="button"
              onClick={applyRiskSuggestion}
              className="min-h-10 px-3 py-1.5 rounded-lg border text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t('goals.useRiskMix')}
            </button>
          )}
        </div>

        {!savedMix && riskSuggestion && riskProfile && (
          <p className="text-xs" style={{ color: 'var(--accent-radar)' }}>
            {riskSaved?.customAllocation
              ? t('goals.fromRiskCustom')
              : t('goals.fromRiskProfile', { profile: t(`risk.profile.${riskProfile}` as TranslationKey) })}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ASSET_CLASSES.map((c) => (
            <label key={c} className="block">
              <span className="text-xs font-semibold block mb-1" style={muted}>{classLabel(c)} (%)</span>
              <input
                inputMode="decimal"
                value={mixDraft[c]}
                onChange={(e) => {
                  setMixDraft({ ...mixDraft, [c]: e.target.value });
                  setMixNotice(null);
                }}
                className={`${fieldCls} font-mono-num`}
                style={fieldStyle}
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono-num font-semibold" style={{ color: Math.abs(draftSum - 100) < 1e-6 ? 'var(--color-up)' : 'var(--color-down)' }}>
            {t('goals.mixSum', { sum: formatNumber(draftSum, 1) })}
          </span>
          <button
            type="button"
            onClick={saveMixDraft}
            className="min-h-10 px-3.5 py-1.5 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-radar)', color: 'var(--on-accent)' }}
          >
            {t('goals.saveMix')}
          </button>
          {mixNotice && <span className="text-xs" style={{ color: 'var(--color-up)' }}>{mixNotice}</span>}
          {mixError && <span role="alert" className="text-xs" style={{ color: 'var(--color-down)' }}>{mixError}</span>}
        </div>

        <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <h4 className="text-sm font-bold">{t('goals.driftHeading')}</h4>
          <p className="text-xs" style={muted}>{t('goals.driftNote')}</p>
          {drift.totalIdr <= 0 ? (
            <p className="text-xs" style={muted}>{t('goals.noHoldings')}</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-left" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-subtle)' }}>
                      <th className="px-3 py-2 font-semibold">{t('goals.colClass')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('goals.colCurrent')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('goals.colTarget')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('goals.colDiff')}</th>
                      <th className="px-3 py-2 font-semibold text-right">{t('goals.colAddOnly')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drift.rows.map((r) => (
                      <tr key={r.assetClass} className="border-t font-mono-num" style={{ borderColor: 'var(--border-subtle)' }}>
                        <td className="px-3 py-2 font-sans font-semibold whitespace-nowrap">{classLabel(r.assetClass)}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">{formatNumber(r.currentPct, 1)}%</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">{formatNumber(r.targetPct, 1)}%</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap" style={{ color: Math.abs(r.diffPct) < 0.5 ? 'var(--text-secondary)' : r.diffPct > 0 ? 'var(--color-gold)' : 'var(--accent-radar)' }}>
                          {r.diffPct > 0 ? '+' : ''}{formatNumber(r.diffPct, 1)}%
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {r.addIdr >= 1000 ? formatRupiah(r.addIdr, 0) : t('goals.onTarget')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {drift.totalAddIdr >= 1000 && (
                <p className="text-xs font-mono-num" style={muted}>
                  {t('goals.addOnlyTotal', { amount: formatRupiah(drift.totalAddIdr, 0) })}
                </p>
              )}
              {drift.hasZeroTargetHolding && (
                <p className="text-xs" style={{ color: 'var(--color-gold)' }}>
                  {t('goals.zeroTargetNote')}
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <p className="text-[11px]" style={muted}>{t('goals.disclaimer')}</p>
    </div>
  );
}
