/** router.test.ts — Tests for hash route parsing/building, including legacy Indonesian hashes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHashRoute, buildHashRoute } from './router.ts';

test('parseHashRoute parses all main routes and asset detail routes', () => {
  assert.deepEqual(parseHashRoute(''), { tab: 'radar' });
  assert.deepEqual(parseHashRoute('#/radar'), { tab: 'radar' });
  assert.deepEqual(parseHashRoute('#/watchlist'), { tab: 'watchlist' });
  assert.deepEqual(parseHashRoute('#/risk'), { tab: 'risk' });
  assert.deepEqual(parseHashRoute('#/settings'), { tab: 'settings' });
  assert.deepEqual(parseHashRoute('#/terminal'), { tab: 'terminal' });
  assert.deepEqual(parseHashRoute('#/advisor'), { tab: 'advisor' });

  assert.deepEqual(parseHashRoute('#/asset/btc'), { tab: 'detail', assetSymbol: 'BTC/IDR' });
  assert.deepEqual(parseHashRoute('#/asset/jci'), { tab: 'detail', assetSymbol: '^JKSE' });
  assert.deepEqual(parseHashRoute('#/asset/xau'), { tab: 'detail', assetSymbol: 'XAU/USD' });
});

test('parseHashRoute still accepts legacy Indonesian hashes', () => {
  assert.deepEqual(parseHashRoute('#/risiko'), { tab: 'risk' });
  assert.deepEqual(parseHashRoute('#/pengaturan'), { tab: 'settings' });
  assert.deepEqual(parseHashRoute('#/aset/btc'), { tab: 'detail', assetSymbol: 'BTC/IDR' });
  assert.deepEqual(parseHashRoute('#/aset/ihsg'), { tab: 'detail', assetSymbol: '^JKSE' });
});

test('buildHashRoute builds canonical hash strings', () => {
  assert.equal(buildHashRoute('radar'), '#/radar');
  assert.equal(buildHashRoute('watchlist'), '#/watchlist');
  assert.equal(buildHashRoute('risk'), '#/risk');
  assert.equal(buildHashRoute('settings'), '#/settings');
  assert.equal(buildHashRoute('terminal'), '#/terminal');
  assert.equal(buildHashRoute('advisor'), '#/advisor');
  assert.equal(buildHashRoute('detail', 'BTC/IDR'), '#/asset/btc');
  assert.equal(buildHashRoute('detail', '^JKSE'), '#/asset/jci');
});

test('quant simulator route', () => {
  assert.deepEqual(parseHashRoute('#/quant'), { tab: 'quant' });
  assert.deepEqual(parseHashRoute('#/lab'), { tab: 'quant' });
  assert.equal(buildHashRoute('quant'), '#/quant');
});

test('IDX page and universe stock detail routes', () => {
  assert.deepEqual(parseHashRoute('#/idx'), { tab: 'idx' });
  assert.equal(buildHashRoute('idx'), '#/idx');
  assert.equal(buildHashRoute('detail', 'MEDC.JK'), '#/asset/idx-medc');
  assert.deepEqual(parseHashRoute('#/asset/idx-medc'), { tab: 'detail', assetSymbol: 'MEDC.JK' });
  // A plain IDX code also works
  assert.deepEqual(parseHashRoute('#/asset/medc'), { tab: 'detail', assetSymbol: 'MEDC.JK' });
  // A stock promoted to the core list still opens from its old universe link
  assert.deepEqual(parseHashRoute('#/asset/idx-bren'), { tab: 'detail', assetSymbol: 'BREN.JK' });
});

test('portfolio route', () => {
  assert.deepEqual(parseHashRoute('#/portfolio'), { tab: 'portfolio', portfolioTab: 'summary' });
  assert.deepEqual(parseHashRoute('#/portofolio'), { tab: 'portfolio', portfolioTab: 'summary' });
  assert.equal(buildHashRoute('portfolio'), '#/portfolio');
});

test('calendar route', () => {
  assert.deepEqual(parseHashRoute('#/calendar'), { tab: 'calendar' });
  assert.equal(buildHashRoute('calendar'), '#/calendar');
});

test('sectors route and its Indonesian alias', () => {
  assert.deepEqual(parseHashRoute('#/sectors'), { tab: 'sectors' });
  assert.deepEqual(parseHashRoute('#/sektor'), { tab: 'sectors' });
  assert.equal(buildHashRoute('sectors'), '#/sectors');
});

test('kitchen route and its Indonesian aliases', () => {
  assert.deepEqual(parseHashRoute('#/kitchen'), { tab: 'kitchen' });
  assert.deepEqual(parseHashRoute('#/dapur'), { tab: 'kitchen' });
  assert.equal(buildHashRoute('kitchen'), '#/kitchen');
});

test('macro route', () => {
  assert.deepEqual(parseHashRoute('#/macro'), { tab: 'macro' });
  assert.equal(buildHashRoute('macro'), '#/macro');
});

test('crypto (Binance) route with an optional pair, including non-Latin symbols', () => {
  assert.deepEqual(parseHashRoute('#/crypto'), { tab: 'crypto' });
  assert.deepEqual(parseHashRoute('#/crypto/btcusdt'), { tab: 'crypto', pair: 'BTCUSDT' });
  const pair = '币安人生USDT';
  assert.equal(buildHashRoute('crypto', pair), `#/crypto/${encodeURIComponent(pair)}`);
  assert.deepEqual(parseHashRoute(buildHashRoute('crypto', pair)), { tab: 'crypto', pair });
});

test('alerts route', () => {
  assert.deepEqual(parseHashRoute('#/alerts'), { tab: 'alerts' });
  assert.equal(buildHashRoute('alerts'), '#/alerts');
});

test('screener and compare routes', () => {
  assert.deepEqual(parseHashRoute('#/screener'), { tab: 'screener' });
  assert.deepEqual(parseHashRoute('#/compare?s=BBCA,bbri,BMRI'), { tab: 'compare', compare: ['BBCA.JK', 'BBRI.JK', 'BMRI.JK'] });
  assert.deepEqual(parseHashRoute('#/compare'), { tab: 'compare', compare: [] });
  assert.equal(buildHashRoute('compare', undefined, ['BBCA.JK', 'BTC/IDR']), '#/compare?s=BBCA,BTC');
  assert.equal(buildHashRoute('screener'), '#/screener');
});

test('brief route', () => {
  assert.deepEqual(parseHashRoute('#/brief'), { tab: 'brief' });
  assert.equal(buildHashRoute('brief'), '#/brief');
  assert.deepEqual(parseHashRoute('#/analyst'), { tab: 'analyst' });
  assert.deepEqual(parseHashRoute('#/analisis'), { tab: 'analyst' });
  assert.equal(buildHashRoute('analyst'), '#/analyst');
});

test('backtest route', () => {
  assert.deepEqual(parseHashRoute('#/backtest'), { tab: 'backtest' });
  assert.equal(buildHashRoute('backtest'), '#/backtest');
});

test('fund arena route and its Indonesian alias', () => {
  assert.deepEqual(parseHashRoute('#/fund-arena'), { tab: 'fundArena' });
  assert.deepEqual(parseHashRoute('#/arena-dana'), { tab: 'fundArena' });
  assert.equal(buildHashRoute('fundArena'), '#/fund-arena');
});

test('paper trading, dividends, saving plan and heatmap routes with Indonesian aliases', () => {
  for (const [hash, tab] of [
    ['#/paper', 'paper'],
    ['#/simulasi', 'paper'],
    ['#/dividends', 'dividends'],
    ['#/dividen', 'dividends'],
    ['#/dca', 'dca'],
    ['#/nabung', 'dca'],
    ['#/heatmap', 'heatmap'],
    ['#/peta', 'heatmap'],
  ] as const) {
    assert.deepEqual(parseHashRoute(hash), { tab });
    assert.equal(buildHashRoute(tab), `#/${tab}`);
  }
});

test('stock story route: a stock by id, or the picker for anything else', () => {
  assert.deepEqual(parseHashRoute('#/story/bbca'), { tab: 'story', assetSymbol: 'BBCA.JK' });
  assert.deepEqual(parseHashRoute('#/cerita/bbca'), { tab: 'story', assetSymbol: 'BBCA.JK' });
  assert.deepEqual(parseHashRoute('#/story'), { tab: 'story' });
  assert.deepEqual(parseHashRoute('#/story/unknown-thing'), { tab: 'story' });
  assert.equal(buildHashRoute('story', 'BBCA.JK'), '#/story/bbca');
  // Not a stock: the picker
  assert.equal(buildHashRoute('story', 'BTC/IDR'), '#/story');
});

test('portfolio sections and invalid section fallback', () => {
  for (const tab of ['summary', 'positions', 'concentration', 'journal', 'income', 'annual', 'stress', 'goals']) {
    assert.deepEqual(parseHashRoute(`#/portfolio/${tab}`), { tab: 'portfolio', portfolioTab: tab });
  }
  assert.deepEqual(parseHashRoute('#/portfolio/unknown'), { tab: 'portfolio', portfolioTab: 'summary' });
});
