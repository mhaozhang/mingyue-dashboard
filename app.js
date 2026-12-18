/* 明月策略 · 多策略模拟看板
 * 说明：持仓标的与最新价参考公开行情；净值/仓位/调仓为确定性模拟数据。
 * 全部为演示用途，不构成投资建议。
 */

/* ---------------- 工具 ---------------- */
function mulberry32(a){
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rnd){
  let u = 0, v = 0;
  while (u === 0) u = rnd();
  while (v === 0) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
/* 布朗桥生成净值：起点 1，终点 target */
function buildNav(target, vol, seed, n){
  const rnd = mulberry32(seed);
  const W = [0];
  for (let i = 1; i < n; i++) W.push(W[i - 1] + gauss(rnd));
  const Wn = W[n - 1];
  const lt = Math.log(target);
  const nav = [];
  for (let i = 0; i < n; i++){
    const t = n === 1 ? 1 : i / (n - 1);
    const bridge = W[i] - t * Wn;
    nav.push(Math.exp(t * lt + vol * bridge));
  }
  nav[0] = 1; nav[n - 1] = target;
  return nav;
}
function buildPos(seed, n, base){
  const rnd = mulberry32(seed + 777);
  let p = base; const arr = [];
  for (let i = 0; i < n; i++){
    p += (rnd() * 2 - 1) * 0.017;
    p = Math.max(0.55, Math.min(1, p));
    arr.push(p);
  }
  arr[n - 1] = base;
  return arr;
}
function drawdown(nav){
  let peak = -Infinity;
  return nav.map(v => { peak = Math.max(peak, v); return v / peak - 1; });
}
function calcStats(nav){
  const n = nav.length;
  const total = nav[n - 1] / nav[0] - 1;
  const years = (n - 1) / 252;
  const ann = Math.pow(nav[n - 1] / nav[0], 1 / years) - 1;
  let peak = nav[0], peakAt = 0, mdd = 0, mddEnd = 0, bestPeak = 0;
  for (let i = 0; i < n; i++){
    if (nav[i] > peak){ peak = nav[i]; peakAt = i; }
    const d = nav[i] / peak - 1;
    if (d < mdd){ mdd = d; mddEnd = i; bestPeak = peakAt; }
  }
  const dr = [];
  for (let i = 1; i < n; i++) dr.push(nav[i] / nav[i - 1] - 1);
  const ups = dr.filter(x => x > 0).length;
  const win = ups / dr.length;
  const mean = dr.reduce((a, b) => a + b, 0) / dr.length;
  const sd = Math.sqrt(dr.reduce((a, b) => a + (b - mean) * (b - mean), 0) / dr.length);
  return { total, ann, mdd, win, volatility: sd * Math.sqrt(252), days: n, mddDays: mddEnd - bestPeak };
}
function monthlyReturns(nav, dates){
  const res = {};
  let prevEnd = 1, i = 0;
  while (i < dates.length){
    const m = dates[i].getMonth();
    let j = i;
    while (j + 1 < dates.length && dates[j + 1].getMonth() === m) j++;
    const endNav = nav[j];
    res[m] = endNav / prevEnd - 1;
    prevEnd = endNav;
    i = j + 1;
  }
  return res;
}
function tradingDays(start, end){
  const out = [], d = new Date(start);
  while (d <= end){
    const w = d.getDay();
    if (w !== 0 && w !== 6) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/* ---------------- 格式化 ---------------- */
const pct = (x, d = 2) => (x * 100).toFixed(d) + '%';
const spct = (x, d = 2) => (x >= 0 ? '+' : '') + (x * 100).toFixed(d) + '%';
const cls = x => x > 0 ? 'up' : x < 0 ? 'down' : 'neutral';
const fmtNum = n => Math.round(n).toLocaleString('zh-CN');
const fmtPrice = v => Number(v).toFixed(2);
function hexA(hex, a){
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

/* ---------------- 策略数据 ---------------- */
const STRATS = [
  {
    id: 'a', name: 'A股科技', tag: 'A股·科技', accent: '#e3b85f',
    /* 起点 2026-06-01（6 月首个交易日）：净值、持仓、调仓记录全部从这里重新起算
     * 13 只标的十三等权，权重写 1 / 13 保证合计恰好 100% */
    startDate: '2026-06-01',
    seed: 1011, target: 0.6997, vol: 0.020, posRate: 1.0,
    capital: 10000000,
    positions: [
      { c: '601138.SH', n: '工业富联',   price: 47.91,  chg: -3.60, cost: 72.75,  w: 1 / 13, buy: '2026-06-01' },
      { c: '300346.SZ', n: '南大光电',   price: 40.72,  chg: -4.08, cost: 51.46,  w: 1 / 13, buy: '2026-06-01' },
      { c: '600172.SH', n: '黄河旋风',   price: 11.51,  chg: -5.73, cost: 14.08,  w: 1 / 13, buy: '2026-06-01' },
      { c: '002837.SZ', n: '英维克',     price: 43.53,  chg: -3.59, cost: 69.87,  w: 1 / 13, buy: '2026-06-01' },
      { c: '688795.SH', n: '摩尔线程-U', price: 344.99, chg: -4.57, cost: 643.00, w: 1 / 13, buy: '2026-06-01' },
      { c: '002851.SZ', n: '麦格米特',   price: 92.06,  chg: -6.04, cost: 126.02, w: 1 / 13, buy: '2026-06-01' },
      { c: '300007.SZ', n: '汉威科技',   price: 34.96,  chg: 3.52,  cost: 41.98,  w: 1 / 13, buy: '2026-06-01' },
      { c: '002080.SZ', n: '中材科技',   price: 40.17,  chg: -5.17, cost: 71.15,  w: 1 / 13, buy: '2026-06-01' },
      { c: '688017.SH', n: '绿的谐波',   price: 258.82, chg: 0.44,  cost: 305.79, w: 1 / 13, buy: '2026-06-01' },
      { c: '603308.SH', n: '应流股份',   price: 32.48,  chg: -3.56, cost: 64.51,  w: 1 / 13, buy: '2026-06-01' },
      { c: '002156.SZ', n: '通富微电',   price: 47.80,  chg: 0.27,  cost: 66.00,  w: 1 / 13, buy: '2026-06-01' },
      { c: '688729.SH', n: '屹唐股份',   price: 17.72,  chg: -2.90, cost: 25.40,  w: 1 / 13, buy: '2026-06-01' },
      { c: '688279.SH', n: '峰岹科技',   price: 166.48, chg: -3.16, cost: 216.16, w: 1 / 13, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'hk', name: '港股科技', tag: '港股·科技', accent: '#a78bfa',
    seed: 2022, startDate: '2026-06-01', target: 0.6552, vol: 0.024, posRate: 1.0,
    capital: 10000000,
    positions: [
      { c: '00700.HK', n: '腾讯控股',     price: 382.40, chg: -2.89, cost: 427.20,  w: 1 / 10, buy: '2026-06-01' },
      { c: '03690.HK', n: '美团-W',       price: 71.30,  chg: -4.55, cost: 73.45,   w: 1 / 10, buy: '2026-06-01' },
      { c: '01810.HK', n: '小米集团-W',   price: 25.80,  chg: -3.73, cost: 28.04,   w: 1 / 10, buy: '2026-06-01' },
      { c: '02513.HK', n: '智谱',         price: 460.80, chg: -7.10, cost: 1595.00, w: 1 / 10, buy: '2026-06-01' },
      { c: '00100.HK', n: 'MINIMAX-W',    price: 160.70, chg: -6.52, cost: 840.00,  w: 1 / 10, buy: '2026-06-01' },
      { c: '02577.HK', n: '英诺赛科',     price: 30.82,  chg: -7.72, cost: 71.05,   w: 1 / 10, buy: '2026-06-01' },
      { c: '09618.HK', n: '京东集团-SW',  price: 98.30,  chg: -4.28, cost: 113.50,  w: 1 / 10, buy: '2026-06-01' },
      { c: '09988.HK', n: '阿里巴巴-W',   price: 97.35,  chg: -6.12, cost: 119.87,  w: 1 / 10, buy: '2026-06-01' },
      { c: '09626.HK', n: '哔哩哔哩-W',   price: 103.50, chg: -3.81, cost: 136.30,  w: 1 / 10, buy: '2026-06-01' },
      { c: '02590.HK', n: '极智嘉-W',     price: 6.09,   chg: -5.87, cost: 14.72,   w: 1 / 10, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'amem', name: 'A股存储', tag: 'A股·存储芯片', accent: '#f472b6',
    /* 起点统一为 2026-06-01（6 月首个交易日）：净值、持仓、调仓记录全部从这里重新起算
     * 成本价同步改为 2026-05-29 前复权收盘价（6/1 建仓价）
     * 长鑫科技 2026-07-27 才上市，无法在 6/1 成交，按其上市首日收盘价建仓 */
    startDate: '2026-06-01',
    seed: 6066, target: 0.6473, vol: 0.034, posRate: 1.0,
    capital: 10000000,
    positions: [
      { c: '688825.SH', n: '长鑫科技', price: 39.70,  chg: -3.10, cost: 49.00,  w: 0.20, buy: '2026-07-27' },
      { c: '688110.SH', n: '东芯股份', price: 56.60,  chg: -5.08, cost: 95.01,  w: 0.20, buy: '2026-06-01' },
      { c: '688766.SH', n: '普冉股份', price: 270.00, chg: -5.16, cost: 386.10, w: 0.20, buy: '2026-06-01' },
      { c: '603986.SH', n: '兆易创新', price: 276.75, chg: -3.91, cost: 467.01, w: 0.20, buy: '2026-06-01' },
      { c: '688008.SH', n: '澜起科技', price: 175.33, chg: -1.69, cost: 252.61, w: 0.05, buy: '2026-06-01' },
      { c: '301308.SZ', n: '江波龙',   price: 242.00, chg: -2.80, cost: 550.30, w: 0.05, buy: '2026-06-01' },
      { c: '688525.SH', n: '佰维存储', price: 159.50, chg: -2.99, cost: 326.73, w: 0.05, buy: '2026-06-01' },
      { c: '001309.SZ', n: '德明利',   price: 243.17, chg: 4.00,  cost: 456.07, w: 0.05, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'mem', name: '美股存储', tag: '美股·存储', accent: '#48c9de',
    /* 起点统一为 2026-06-01：成本价改为 2026-05-29 收盘价（6/1 建仓价）
     * SK海力士 ADR 2026-07-13 才上市，按其上市首日收盘价建仓 */
    seed: 3033, startDate: '2026-06-01', target: 0.9417, vol: 0.006, posRate: 1.0,
    capital: 1500000,
    positions: [
      { c: 'SNDK', n: '闪迪',         price: 1378.22, chg: 0.94,  cost: 1694.98, w: 0.25, buy: '2026-06-01' },
      { c: 'MU',   n: '美光科技',     price: 913.67,  chg: 1.96,  cost: 971.00,  w: 0.25, buy: '2026-06-01' },
      { c: 'SKHY', n: 'SK海力士',     price: 143.25,  chg: 2.48,  cost: 152.35,  w: 0.20, buy: '2026-07-13' },
      { c: 'WDC',  n: '西部数据',     price: 378.51,  chg: 3.89,  cost: 531.21,  w: 0.10, buy: '2026-06-01' },
      { c: 'STX',  n: '希捷科技',     price: 696.89,  chg: 3.22,  cost: 879.80,  w: 0.10, buy: '2026-06-01' },
      { c: 'P',    n: 'Everpure',     price: 130.93,  chg: 3.49,  cost: 79.51,   w: 0.10, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'opt', name: 'A股光通信', tag: 'A股·光通信链', accent: '#5b9dff',
    /* 起点 2026-06-01（6 月首个交易日）：净值、持仓、调仓记录全部从这里重新起算 */
    startDate: '2026-06-01',
    seed: 4044, target: 0.6501, vol: 0.025, posRate: 1.0,
    capital: 10000000,
    positions: [
      { c: '300308.SZ', n: '中际旭创', price: 590.11, chg: -8.76,  cost: 1159.96, w: 0.10, buy: '2026-06-01' },
      { c: '300502.SZ', n: '新易盛',   price: 258.01, chg: -12.28, cost: 503.89,  w: 0.10, buy: '2026-06-01' },
      { c: '300394.SZ', n: '天孚通信', price: 197.00, chg: -8.36,  cost: 324.14,  w: 0.10, buy: '2026-06-01' },
      { c: '002281.SZ', n: '光迅科技', price: 127.60, chg: -5.97,  cost: 203.95,  w: 0.10, buy: '2026-06-01' },
      { c: '600703.SH', n: '三安光电', price: 9.86,   chg: -1.99,  cost: 15.64,   w: 0.10, buy: '2026-06-01' },
      { c: '002428.SZ', n: '云南锗业', price: 80.02,  chg: -4.81,  cost: 91.17,   w: 0.10, buy: '2026-06-01' },
      { c: '300757.SZ', n: '罗博特科', price: 418.30, chg: -6.64,  cost: 639.30,  w: 0.10, buy: '2026-06-01' },
      { c: '601869.SH', n: '长飞光纤', price: 321.40, chg: -8.38,  cost: 402.52,  w: 0.10, buy: '2026-06-01' },
      { c: '002384.SZ', n: '东山精密', price: 113.51, chg: -7.84,  cost: 213.05,  w: 0.10, buy: '2026-06-01' },
      { c: '603083.SH', n: '剑桥科技', price: 156.25, chg: -10.00, cost: 207.61,  w: 0.10, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'usopt', name: '美股光通信', tag: '美股·光通信链', accent: '#34d399',
    /* 起点 2026-06-01：10 只主仓位各 9.6%，POET、诺基亚各 2%（小仓位观察），合计 100% */
    seed: 7077, startDate: '2026-06-01', target: 0.7272, vol: 0.024, posRate: 1.0,
    capital: 1500000,
    positions: [
      { c: 'LITE', n: 'Lumentum',   price: 850.70, chg: 3.43, cost: 854.96, w: 0.096, buy: '2026-06-01' },
      { c: 'COHR', n: 'Coherent',   price: 237.53, chg: 2.47, cost: 361.47, w: 0.096, buy: '2026-06-01' },
      { c: 'AAOI', n: '应用光电',   price: 77.32,  chg: 0.76, cost: 158.41, w: 0.096, buy: '2026-06-01' },
      { c: 'AVGO', n: '博通',       price: 337.80, chg: 1.03, cost: 446.77, w: 0.096, buy: '2026-06-01' },
      { c: 'MRVL', n: '迈威尔科技', price: 244.76, chg: 1.81, cost: 205.00, w: 0.096, buy: '2026-06-01' },
      { c: 'CIEN', n: 'Ciena科技',  price: 361.34, chg: 5.67, cost: 580.23, w: 0.096, buy: '2026-06-01' },
      { c: 'FN',   n: 'Fabrinet',   price: 356.06, chg: 0.16, cost: 654.16, w: 0.096, buy: '2026-06-01' },
      { c: 'GLW',  n: '康宁',       price: 134.92, chg: 2.01, cost: 181.16, w: 0.096, buy: '2026-06-01' },
      { c: 'CRDO', n: 'Credo',      price: 182.28, chg: 6.28, cost: 236.03, w: 0.096, buy: '2026-06-01' },
      { c: 'AXTI', n: 'AXT',        price: 59.28,  chg: 3.84, cost: 103.16, w: 0.096, buy: '2026-06-01' },
      { c: 'POET', n: 'POET',       price: 5.67,   chg: 1.98, cost: 12.29,  w: 0.02,  buy: '2026-06-01' },
      { c: 'NOK',  n: '诺基亚',     price: 9.25,   chg: 2.55, cost: 14.84,  w: 0.02,  buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'semi', name: '美股半导体', tag: '美股·半导体', accent: '#c084fc',
    /* 起点 2026-06-01：15 只等权（各 6.67%），合计 100%
     * 成本价为 2026-05-29 收盘价；KLAC 于 2026-06-12 实施 10:1 拆股，
     * 其 05-29 原始价 1921.71 按拆股比例折为 192.17，与现价同一口径 */
    seed: 9099, startDate: '2026-06-01', target: 0.8137, vol: 0.012, posRate: 1.0,
    capital: 1500000,
    positions: [
      { c: 'AMD',  n: '超威半导体', price: 552.72,  chg: 3.36,  cost: 516.10,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'INTC', n: '英特尔',     price: 92.96,   chg: 1.39,  cost: 114.68,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'QCOM', n: '高通',       price: 177.96,  chg: 1.28,  cost: 251.02,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'ARM',  n: 'Arm控股',    price: 226.59,  chg: 2.50,  cost: 353.29,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'TSM',  n: '台积电',     price: 431.89,  chg: 1.60,  cost: 418.45,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'ASML', n: '阿斯麦',     price: 1676.69, chg: 2.81,  cost: 1612.76, w: 1 / 15, buy: '2026-06-01' },
      { c: 'KLAC', n: '科天半导体', price: 163.43,  chg: 1.04,  cost: 192.17,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'LRCX', n: '泛林集团',   price: 260.81,  chg: -1.00, cost: 318.18,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'AMAT', n: '应用材料',   price: 408.94,  chg: 0.98,  cost: 450.06,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'ON',   n: '安森美',     price: 76.94,   chg: 1.75,  cost: 120.62,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'DELL', n: '戴尔科技',   price: 485.88,  chg: 5.27,  cost: 420.91,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'SMCI', n: '超微电脑',   price: 35.57,   chg: 9.55,  cost: 46.09,   w: 1 / 15, buy: '2026-06-01' },
      { c: 'VRT',  n: 'Vertiv',     price: 212.15,  chg: 4.22,  cost: 315.71,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'TSEM', n: 'Tower半导体', price: 189.55, chg: 3.14,  cost: 255.23,  w: 1 / 15, buy: '2026-06-01' },
      { c: 'NVTS', n: '纳微半导体', price: 9.16,    chg: 4.81,  cost: 26.60,   w: 1 / 15, buy: '2026-06-01' }
    ],
    sells: []
  },
  {
    id: 'seven', name: 'MAG8', tag: '美股·权重股', accent: '#ff9d5c',
    seed: 5055, startDate: '2026-06-01', target: 1.0208, vol: 0.012, posRate: 1.0,
    capital: 1500000,
    positions: [
      { c: 'NVDA',  n: '英伟达', price: 221.97, chg: 2.54,  cost: 211.14, w: 0.125, buy: '2026-06-01' },
      { c: 'AAPL',  n: '苹果',   price: 343.99, chg: 1.32,  cost: 312.06, w: 0.125, buy: '2026-06-01' },
      { c: 'MSFT',  n: '微软',   price: 532.95, chg: 0.20,  cost: 450.24, w: 0.125, buy: '2026-06-01' },
      { c: 'GOOGL', n: '谷歌-A', price: 334.76, chg: -1.62, cost: 380.34, w: 0.125, buy: '2026-06-01' },
      { c: 'AMZN',  n: '亚马逊', price: 262.37, chg: -0.10, cost: 270.64, w: 0.125, buy: '2026-06-01' },
      { c: 'META',  n: 'Meta',   price: 697.52, chg: 0.47,  cost: 632.51, w: 0.125, buy: '2026-06-01' },
      { c: 'TSLA',  n: '特斯拉', price: 386.47, chg: 3.41,  cost: 435.79, w: 0.125, buy: '2026-06-01' },
      { c: 'SPCX',  n: 'SpaceX', price: 159.31, chg: 7.79,  cost: 160.95, w: 0.125, buy: '2026-06-12' }
    ],
    sells: []
  },
  {
    id: 'cloud', name: 'NEOCLOUD', tag: '美股·AI算力', accent: '#7dd3fc',
    // 起点 2026-06-01：四等权，成本价取 2026-05-29 收盘
    seed: 8088, startDate: '2026-06-01', target: 0.5792, vol: 0.030, posRate: 1.0,
    capital: 1500000,
    positions: [
      { c: 'CRWV', n: 'CoreWeave', price: 61.82,  chg: -0.50, cost: 109.53, w: 0.25, buy: '2026-06-01' },
      { c: 'NBIS', n: 'Nebius',    price: 171.57, chg: 0.07,  cost: 231.09, w: 0.25, buy: '2026-06-01' },
      { c: 'IREN', n: 'IREN',      price: 27.84,  chg: 4.58,  cost: 63.54,  w: 0.25, buy: '2026-06-01' },
      { c: 'ORCL', n: '甲骨文',    price: 129.13, chg: -1.53, cost: 225.78, w: 0.25, buy: '2026-06-01' }
    ],
    sells: []
  }
];

/* ---------------- 预计算 ---------------- */
/* 行情覆盖：live.js（由 refresh-quotes.mjs 生成）按最近一个已收盘交易日的收盘价
   覆盖上面写死的 price/chg，避免每天手工改；没有 live.js 时行为与原来完全一致。 */
const LIVE = (typeof window !== 'undefined' && window.LIVE) ? window.LIVE : null;

/* A股基本面（真实数据）：fundamentals.js 由 fetch-fundamentals.mjs 生成，源同花顺金融数据 API。
 * 注意：这是真实估值/财务，与上面模拟的净值/持仓/成本口径不同，界面里单独标注来源。
 * 没有 fundamentals.js 时 FUND=null，估值列与财务面板自动隐藏，行为与原来完全一致。 */
const FUND = (typeof window !== 'undefined' && window.FUND) ? window.FUND : null;

if (LIVE && LIVE.px){
  STRATS.forEach(s => s.positions.forEach(p => {
    const q = LIVE.px[p.c];
    if (q && Number.isFinite(q.p)){ p.price = q.p; p.chg = q.c; }
  }));
}

/* 全区间日期轴（所有策略的公共上界）。右端优先用 live.js 的「数据截止日」 */
function ymdToDate(str){
  const [y, m, d] = String(str).split('-').map(Number);
  return new Date(y, m - 1, d);
}
const AXIS_END = (LIVE && LIVE.end) ? ymdToDate(LIVE.end) : new Date(2026, 9, 21);
const DATES = tradingDays(new Date(2026, 0, 5), AXIS_END);
const N = DATES.length;
const LAST_DAY = DATES[N - 1];

/* 'YYYY-MM-DD' -> 本地 Date，避免 new Date('2026-06-01') 被按 UTC 解析 */
function parseDay(str){
  const [y, m, d] = String(str).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/* 每个策略用自己的起点生成日期轴与净值；没写 startDate 的沿用全区间 */
STRATS.forEach(s => {
  s.dates = s.startDate ? tradingDays(parseDay(s.startDate), LAST_DAY) : DATES;
  const n = s.dates.length;
  /* 净值终值 = 当前持仓的加权收益率（成本价 → 现价）。
     以前是每只手写的 target，行情一更新就和「持仓收益率」列对不上（美股尤其明显），
     改成按持仓实时算，累计收益与持仓收益永远自洽。 */
  const sumW0 = s.positions.reduce((a, p) => a + p.w, 0);
  const pxRet = s.positions.reduce((a, p) => a + p.w * (p.price / p.cost - 1), 0) / sumW0;
  s.target = +(1 + pxRet).toFixed(4);
  s.nav = buildNav(s.target, s.vol, s.seed, n);
  s.dd = drawdown(s.nav);
  s.pos = buildPos(s.seed, n, s.posRate);
  s.stat = calcStats(s.nav);
  s.monthly = monthlyReturns(s.nav, s.dates);
  const sumW = s.positions.reduce((a, p) => a + p.w, 0);
  s.sumW = sumW;
  s.todayRet = s.positions.reduce((a, p) => a + p.w * (p.chg / 100), 0) / sumW;
});

/* 把策略裁到 >= fromKey 的区间，并把净值重新归一到 1。
 * 起点不同的策略要在同一张图 / 同一张表里比较时，必须先裁到公共区间，否则收益不可比。 */
function viewFrom(s, fromKey){
  if (!fromKey) return s;
  const i = s.dates.findIndex(d => dateKey(d) >= fromKey);
  if (i <= 0) return s;
  const dates = s.dates.slice(i);
  const base = s.nav[i];
  const nav = s.nav.slice(i).map(v => v / base);
  return Object.assign({}, s, {
    dates, nav,
    dd: drawdown(nav),
    pos: s.pos.slice(i),
    stat: calcStats(nav),
    monthly: monthlyReturns(nav, dates)
  });
}

/* 一组策略里最晚的起始日（没写的视为全区间起点） */
function latestStart(list){
  return list.map(x => x.startDate).filter(Boolean).sort().pop() || null;
}

/* ---------------- 赛道对比配置 ---------------- */
const PAIRS = {
  store: { title: '存储赛道 · A股 vs 美股', a: 'amem', b: 'mem' },
  optic: { title: '光通信赛道 · A股 vs 美股', a: 'opt', b: 'usopt' }
};

/* 占优标记用的短名 */
function shortName(s){
  if (s.name.indexOf('A股') === 0) return 'A股';
  if (s.name.indexOf('美股') === 0) return '美股';
  if (s.name.indexOf('港股') === 0) return '港股';
  return s.name;
}

/* ---------------- 合集（等权组合 vs 基准） ---------------- */
const COLLECTIONS = {
  cn: {
    title: 'A股合集 vs 上证指数 / 科创50',
    ids: ['a', 'amem', 'opt'],
    market: 'cn',
    accent: '#e3b85f',
    note: '由 A股科技、A股存储、A股光通信 等权合成'
  },
  us: {
    title: '美股合集 vs SMH / SOXX / QQQ',
    ids: ['mem', 'usopt', 'semi', 'seven', 'cloud'],
    market: 'us',
    accent: '#f7dc9a',
    note: '由 美股存储、美股光通信、美股半导体、MAG8、NEOCLOUD 等权合成'
  }
};

/* 把策略的日期转成 YYYY-MM-DD */
function dateKey(d){
  const m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
}

/* 把基准净值对齐到给定日期轴：缺失日（对方市场休市）用前值填充 */
function alignBench(market, dates){
  const b = BENCH[market];
  const idx = {};
  b.dates.forEach((ds, i) => { idx[ds] = i; });
  return b.series.map(s => {
    const out = [];
    let last = null;
    dates.forEach(d => {
      const k = dateKey(d);
      if (idx[k] !== undefined) last = s.nav[idx[k]];
      out.push(last);
    });
    const firstKnown = out.find(v => v !== null);
    return { code: s.code, name: s.name, color: s.color, nav: out.map(v => v === null ? firstKnown : v) };
  });
}

/* 等权合成组合净值：先把各成分裁到公共起点，再逐日等权平均 */
function combNav(ids){
  const ss = ids.map(id => STRATS.find(x => x.id === id));
  const from = latestStart(ss);
  const views = ss.map(x => viewFrom(x, from));
  const n = views[0].nav.length;
  const out = [];
  for (let i = 0; i < n; i++){
    let sum = 0;
    views.forEach(v => { sum += v.nav[i]; });
    out.push(sum / views.length);
  }
  return { nav: out, members: ss, views, from, dates: views[0].dates };
}

/* ---------------- 渲染 ---------------- */
const state = { sid: 'a', curve: 'nav', mode: 'strat', pair: null, coll: null };
const _hash = (location.hash || '').replace('#', '');
if (STRATS.some(x => x.id === _hash)) state.sid = _hash;
else if (_hash.indexOf('cmp-') === 0 && PAIRS[_hash.slice(4)]){
  state.mode = 'cmp'; state.pair = _hash.slice(4);
}
else if (_hash.indexOf('coll-') === 0 && COLLECTIONS[_hash.slice(5)]){
  state.mode = 'coll'; state.coll = _hash.slice(5);
}

function showView(mode){
  state.mode = mode;
  document.getElementById('stratView').hidden = (mode !== 'strat');
  document.getElementById('cmpView').hidden = (mode !== 'cmp');
  document.getElementById('collView').hidden = (mode !== 'coll');
  document.querySelectorAll('.cmp-btn').forEach(x => {
    let on = false;
    if (mode === 'cmp' && x.dataset.pair) on = (x.dataset.pair === state.pair);
    if (mode === 'coll' && x.dataset.coll) on = (x.dataset.coll === state.coll);
    x.classList.toggle('on', on);
  });
}


function renderTabs(){
  const el = document.getElementById('tabs');
  el.innerHTML = STRATS.map(s => {
    const on = s.id === state.sid;
    const extra = on ? ' style="border-color:' + s.accent + ';box-shadow:0 0 0 1px ' + hexA(s.accent, .4) + ',0 8px 22px rgba(0,0,0,.32)"' : '';
    return '<button class="tab' + (on ? ' on' : '') + '" data-id="' + s.id + '"' + extra + '>' + s.name + '<span class="tag">' + s.tag + '</span></button>';
  }).join('');
}

function renderKpi(s){
  const last = s.nav[s.nav.length - 1];
  const st = s.stat;
  document.getElementById('kpis').innerHTML =
    '<div class="kpi"><div class="lab">策略净值</div><div class="val">' + last.toFixed(4) + '</div><div class="note">' + (s.startDate ? s.startDate + ' 起算 · 起点 1.0000' : '净值口径 · 起点 1.0000') + '</div></div>' +
    '<div class="kpi"><div class="lab">累计收益</div><div class="val ' + cls(st.total) + '">' + spct(st.total) + '</div><div class="note">净值 ×' + last.toFixed(4) + '</div></div>' +
    '<div class="kpi"><div class="lab">账户今日收益</div><div class="val ' + cls(s.todayRet) + '">' + spct(s.todayRet) + '</div><div class="note">按仓位归一化 · 忽略现金</div></div>' +
    '<div class="kpi"><div class="lab">最大回撤</div><div class="val ' + cls(st.mdd) + '">' + pct(st.mdd) + '</div><div class="note">基于每日净值</div></div>';
}

let chart = null;
function drawChart(s, key){
  const el = document.getElementById('chart');
  if (typeof echarts === 'undefined'){
    el.innerHTML = '<div class="empty-tip">图表库加载失败，请检查网络后刷新</div>';
    return;
  }
  if (!chart){
    chart = echarts.init(el);
    window.addEventListener('resize', () => chart && chart.resize());
  }
  const dates = s.dates.map(d => (d.getMonth() + 1) + '/' + d.getDate());
  let data, isPct = false;
  if (key === 'nav'){ data = s.nav; }
  else if (key === 'dd'){ data = s.dd; isPct = true; }
  else { data = s.pos; isPct = true; }
  const accent = s.accent;
  chart.setOption({
    animationDuration: 550,
    grid: { left: 54, right: 18, top: 20, bottom: 34 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(17,23,34,.96)',
      borderColor: '#2a3546', borderWidth: 1, padding: [10, 13],
      textStyle: { color: '#e7ecf5', fontSize: 12 },
      axisPointer: { type: 'cross', lineStyle: { color: '#3a475c' }, crossStyle: { color: '#3a475c' }, label: { backgroundColor: '#2a3546' } },
      formatter: ps => {
        const p = ps[0], v = p.value;
        const val = isPct ? (v * 100).toFixed(2) + '%' : Number(v).toFixed(4);
        const lb = key === 'nav' ? '净值' : key === 'dd' ? '回撤' : '仓位';
        return '<div style="font-size:11px;color:#8b95a8;margin-bottom:4px">' + p.axisValue + '</div>' +
               '<div style="font-weight:700">' + lb + '：<span style="color:' + accent + '">' + val + '</span></div>';
      }
    },
    xAxis: {
      type: 'category', data: dates, boundaryGap: false,
      axisLine: { lineStyle: { color: '#232b3a' } },
      axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, hideOverlap: true, interval: Math.max(1, Math.floor(dates.length / 9)) }
    },
    yAxis: {
      type: 'value', scale: key === 'nav',
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, formatter: v => isPct ? (v * 100).toFixed(0) + '%' : Number(v).toFixed(2) },
      splitLine: { lineStyle: { color: '#1a2230' } }
    },
    series: [{
      type: 'line', data: data, smooth: 0.35, showSymbol: false,
      lineStyle: { width: 2.4, color: accent, shadowColor: hexA(accent, .5), shadowBlur: 12 },
      areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: hexA(accent, .26) },
        { offset: 1, color: hexA(accent, 0) }
      ]) }
    }]
  }, true);
}

function renderStats(s){
  const st = s.stat;
  const items = [
    ['区间收益率', spct(st.total), cls(st.total)],
    ['年化收益率', spct(st.ann), cls(st.ann)],
    ['最大回撤', pct(st.mdd), cls(st.mdd)],
    ['最大回撤天数', st.mddDays + '天', ''],
    ['胜率', pct(st.win, 1), ''],
    ['收益波动率', pct(st.volatility, 1), ''],
    ['交易日数', st.days + '天', ''],
    ['当前仓位', pct(s.posRate, 1), '']
  ];
  document.getElementById('stats').innerHTML = items.map(it =>
    '<div class="stat"><div class="s-l">' + it[0] + '</div><div class="s-v ' + it[2] + '">' + it[1] + '</div></div>'
  ).join('');
}

function renderCal(s){
  const mr = s.monthly;
  const curMonth = 9; // 2026-10
  let html = '';
  for (let m = 0; m < 12; m++){
    if (mr[m] === undefined){
      html += '<div class="mcell empty"><div class="m">' + (m + 1) + '月</div><div class="r" style="color:var(--muted)">—</div></div>';
    } else {
      const v = mr[m], cur = m === curMonth;
      html += '<div class="mcell' + (cur ? ' cur' : '') + '"><div class="m">' + (m + 1) + '月' + (cur ? ' · 本月' : '') + '</div><div class="r ' + cls(v) + '">' + spct(v) + '</div></div>';
    }
  }
  document.getElementById('cal').innerHTML = html;
  document.getElementById('calSum').textContent = '当年收益率：' + spct(s.stat.total);
}

/* 估值数字格式化：负 PE 显示为「亏损」并标灰，避免 -636 这种数字误导；PB/PS 保留 1~2 位 */
function fmtPE(v){ return v == null ? '—' : (v < 0 ? '<span style="color:var(--muted)">亏损</span>' : v.toFixed(1)); }
function fmtPB(v){ return v == null ? '—' : v.toFixed(2); }
function fmtPS(v){ return v == null ? '—' : v.toFixed(1); }

function renderPos(s){
  const sumW = s.sumW;
  const hasFund = !!(FUND && FUND.val);
  const rows = s.positions.map(p => {
    const retP = p.price / p.cost - 1;
    const dayP = p.chg / 100;
    const contrib = p.w * retP / sumW;
    const dayContrib = p.w * dayP / sumW;
    const qty = s.capital * p.w / p.cost;
    const v = hasFund ? (FUND.val[p.c] || null) : null;
    const fundTds = hasFund
      ? '<td class="fund-cell">' + fmtPE(v && v.pe) + '</td>' +
        '<td class="fund-cell">' + fmtPB(v && v.pb) + '</td>' +
        '<td class="fund-cell">' + fmtPS(v && v.ps) + '</td>'
      : '';
    return '<tr>' +
      '<td style="text-align:left">' + klLink(p.c, p.n) + '</td>' +
      '<td style="text-align:left" class="name">' + klLink(p.c, p.n, p.n) + '</td>' +
      '<td>' + fmtPrice(p.price) + '</td>' +
      '<td class="' + cls(retP) + '">' + spct(retP) + '</td>' +
      '<td class="' + cls(dayP) + '">' + spct(dayP) + '</td>' +
      '<td class="' + cls(contrib) + '">' + spct(contrib) + '</td>' +
      '<td class="' + cls(dayContrib) + '">' + spct(dayContrib) + '</td>' +
      '<td>' + fmtNum(qty) + '</td>' +
      '<td>' + fmtPrice(p.cost) + '</td>' +
      '<td>' + pct(p.w) + '</td>' +
      '<td style="text-align:left;color:var(--sub)">' + p.buy + '</td>' +
      fundTds +
    '</tr>';
  }).join('');
  const fundHead = hasFund
    ? '<th class="fund-cell" title="市盈率 TTM · 真实数据，来源同花顺金融数据 API">PE<span class="fund-mark">真实</span></th>' +
      '<th class="fund-cell" title="市净率 MRQ · 真实数据">PB</th>' +
      '<th class="fund-cell" title="市销率 TTM · 真实数据">PS</th>'
    : '';
  document.getElementById('posTbl').innerHTML =
    '<thead><tr><th>代码</th><th>名称</th><th>现价</th><th>持仓收益率</th><th>当日收益率</th><th>收益贡献</th><th>当日贡献</th><th>数量</th><th>成本价</th><th>市值占比</th><th>买入日期</th>' + fundHead + '</tr></thead>' +
    '<tbody>' + rows + '</tbody>';
  let sumTxt = '实际仓位 ' + pct(s.posRate, 1) + ' · ' + s.positions.length + ' 只'
    + ' · 点击代码或名称查看 K 线';
  if (hasFund) sumTxt += ' · PE/PB/PS 为真实估值（同花顺）';
  document.getElementById('posSum').textContent = sumTxt;
}

/* 财务面板：展示当前策略里 A股持仓的财务指标（真实数据，报告期随 fundamentals.js）。
 * 指标：营收增速、净利增速、ROE(加权)、扣非ROE、毛利率、资产负债率。
 * 接口返回的是「百分数」(如 55.88 表示 55.88%)，这里除以 100 后走统一的 spct 显示。
 * 毛利率/负债率是水平值不着色，避免「+67% 负债」被误读成利好。 */
const FIN_COLS = [
  { k: 'calculate_operating_income_yoy_growth_ratio', t: '营收增速', pct: true, tone: 'updown' },
  { k: 'calculate_parent_holder_net_profit_yoy_growth_ratio', t: '净利增速', pct: true, tone: 'updown' },
  { k: 'index_weighted_avg_roe', t: 'ROE(加权)', pct: true, tone: 'updown' },
  { k: 'index_deduct_weighted_avg_roe', t: '扣非ROE', pct: true, tone: 'updown' },
  { k: 'sale_gross_margin', t: '毛利率', pct: true, tone: 'plain' },
  { k: 'assets_debt_ratio', t: '资产负债率', pct: true, tone: 'plain' }
];
function renderFin(s){
  const panel = document.getElementById('fundPanel');
  if (!panel) return;
  if (!FUND || !FUND.fin){ panel.hidden = true; return; }
  const codes = s.positions.filter(p => FUND.fin[p.c]).map(p => p.c);
  if (!codes.length){ panel.hidden = true; return; }
  panel.hidden = false;

  const rp = String(FUND.report || '').replace(/(\d{4})-(\d)/, '$1Q$2');
  document.getElementById('fundSum').textContent = FUND.report + ' 报告期 · ' + codes.length + ' 只 A股 · 真实数据';

  const rows = codes.map(c => {
    const p = s.positions.find(x => x.c === c);
    const f = FUND.fin[c] || {};
    const cells = FIN_COLS.map(col => {
      const v = f[col.k];
      if (v == null) return '<td>—</td>';
      const txt = spct(v / 100);
      // 增速/ROE 用涨跌色（红涨绿跌）；毛利率、负债率只是水平值，中性显示避免误导
      const color = col.tone === 'updown' ? ' class="' + cls(v) + '"' : '';
      return '<td' + color + '>' + txt + '</td>';
    }).join('');
    return '<tr>' +
      '<td style="text-align:left">' + klLink(p.c, p.n) + '</td>' +
      '<td style="text-align:left" class="name">' + klLink(p.c, p.n, p.n) + '</td>' +
      '<td>' + fmtPE(FUND.val[p.c] && FUND.val[p.c].pe) + '</td>' +
      cells +
    '</tr>';
  }).join('');
  const heads = FIN_HEAD;
  document.getElementById('fundTbl').innerHTML = '<thead><tr>' + heads + '</tr></thead><tbody>' + rows + '</tbody>';
  document.getElementById('fundAt').textContent = '同花顺 · ' + (FUND.at || '') + ' 抓取 · 报告期 ' + rp;
}
const FUND_HEAD = '<th>代码</th><th>名称</th><th class="fund-cell">PE</th>';
const FIN_HEAD = FUND_HEAD + FIN_COLS.map(x => '<th class="fund-cell" title="来源：同花顺金融数据 API · 2026Q3 报告期 · 真实财务数据">' + x.t + '</th>').join('');

function renderTrades(s){
  const recs = [];
  s.positions.forEach(p => recs.push({ c: p.c, n: p.n, buy: p.buy, bp: p.cost, sell: '持有中', sp: null, w: p.w, pl: p.price / p.cost - 1 }));
  (s.sells || []).forEach(x => recs.push(x));
  recs.sort((a, b) => String(b.buy).localeCompare(String(a.buy)));
  const rows = recs.map(r => {
    const isHold = r.sell === '持有中';
    return '<tr>' +
      '<td style="text-align:left">' + klLink(r.c, r.n) + '</td>' +
      '<td style="text-align:left" class="name">' + klLink(r.c, r.n, r.n) + '</td>' +
      '<td>' + r.buy + '</td>' +
      '<td>' + fmtPrice(r.bp) + '</td>' +
      '<td>' + (isHold ? '<span class="pill">持有中</span>' : r.sell) + '</td>' +
      '<td>' + (r.sp != null ? fmtPrice(r.sp) : '—') + '</td>' +
      '<td>' + spct(r.w) + '</td>' +
      '<td class="' + cls(r.pl) + '">' + spct(r.pl) + '</td>' +
    '</tr>';
  }).join('');
  document.getElementById('tradeTbl').innerHTML =
    '<thead><tr><th>代码</th><th>名称</th><th>买入日期</th><th>买入价</th><th>卖出日期</th><th>卖出价</th><th>仓位</th><th>个股盈亏</th></tr></thead>' +
    '<tbody>' + rows + '</tbody>';
  document.getElementById('tradeSum').textContent = s.sells && s.sells.length
    ? '共 ' + recs.length + ' 条 · 模拟调仓记录'
    : '共 ' + recs.length + ' 条 · ' + (s.startDate ? s.startDate + ' 起建仓，期间无调仓' : '模拟调仓记录');
}

function render(){
  const s = STRATS.find(x => x.id === state.sid);
  renderTabs();
  renderKpi(s);
  drawChart(s, state.curve);
  renderStats(s);
  renderCal(s);
  renderPos(s);
  renderFin(s);
  renderTrades(s);
  document.getElementById('updTime').textContent = updText();
}

/* 更新时间：口径写成「数据截至 M 月 D 日美股收盘 · 北京时间 HH:MM 更新」，一眼能看出数据新旧 */
function updText(){
  const at = (LIVE && LIVE.at) || '';
  const usD = (LIVE && LIVE.pxDate && LIVE.pxDate.us) || (LIVE && LIVE.end) || '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(usD);
  const day = m ? (+m[2]) + ' 月 ' + (+m[3]) + ' 日' : usD;
  const hm = (at.split(' ')[1] || '').slice(0, 5);
  if (!day && !hm) return '数据同步中…';
  return '数据截至 ' + day + ' 美股收盘' + (hm ? ' · 北京时间 ' + hm + ' 更新' : '');
}

/* ---------------- 赛道对比渲染 ---------------- */
let cmpChart = null;

function rangeRet(nav, d){
  const n = nav.length;
  if (n <= 1) return 0;
  const i = Math.max(0, n - 1 - d);
  return nav[n - 1] / nav[i] - 1;
}

function drawCmpChart(A, B){
  const el = document.getElementById('cmpChart');
  if (typeof echarts === 'undefined'){
    el.innerHTML = '<div class="empty-tip">图表库加载失败，请检查网络后刷新</div>';
    return;
  }
  if (!cmpChart){
    cmpChart = echarts.init(el);
    window.addEventListener('resize', () => cmpChart && cmpChart.resize());
  }
  const dates = A.dates.map(d => (d.getMonth() + 1) + '/' + d.getDate());
  const mk = s => ({
    name: s.name, type: 'line', data: s.nav, smooth: 0.35, showSymbol: false,
    lineStyle: { width: 2.4, color: s.accent, shadowColor: hexA(s.accent, .5), shadowBlur: 12 },
    areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: hexA(s.accent, .18) },
      { offset: 1, color: hexA(s.accent, 0) }
    ]) }
  });
  cmpChart.setOption({
    animationDuration: 550,
    grid: { left: 56, right: 20, top: 42, bottom: 34 },
    legend: {
      top: 0, right: 2, itemWidth: 16, itemHeight: 3, itemGap: 18,
      textStyle: { color: '#9aa5b8', fontSize: 12, fontWeight: 600 }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(17,23,34,.97)',
      borderColor: '#2a3546', borderWidth: 1, padding: [10, 13],
      textStyle: { color: '#e7ecf5', fontSize: 12 },
      axisPointer: { type: 'cross', lineStyle: { color: '#3a475c' }, crossStyle: { color: '#3a475c' }, label: { backgroundColor: '#2a3546' } },
      formatter: ps => {
        let h = '<div style="font-size:11px;color:#8b95a8;margin-bottom:6px">' + ps[0].axisValue + '</div>';
        ps.forEach(p => {
          h += '<div style="font-weight:600;margin:3px 0"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + p.color + ';margin-right:7px"></span>' +
               p.seriesName + '：<span style="color:' + p.color + ';font-variant-numeric:tabular-nums">' + Number(p.value).toFixed(4) + '</span></div>';
        });
        if (ps.length === 2){
          const d = ps[0].value - ps[1].value;
          h += '<div style="margin-top:6px;padding-top:6px;border-top:1px solid #2a3546;font-size:11px;color:#8b95a8">净值差 A−B：<span style="color:#e3b85f;font-weight:700">' + (d >= 0 ? '+' : '') + d.toFixed(4) + '</span></div>';
        }
        return h;
      }
    },
    xAxis: {
      type: 'category', data: dates, boundaryGap: false,
      axisLine: { lineStyle: { color: '#232b3a' } },
      axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, hideOverlap: true, interval: Math.max(1, Math.floor(dates.length / 9)) }
    },
    yAxis: {
      type: 'value', scale: true,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, formatter: v => Number(v).toFixed(2) },
      splitLine: { lineStyle: { color: '#1a2230' } }
    },
    series: [mk(A), mk(B)]
  }, true);
}

function renderCmpStats(A, B){
  const rows = [];
  function push(label, va, vb, fmtFn, better, colored){
    let win = null;
    if (better === 'high') win = va > vb ? 'a' : va < vb ? 'b' : null;
    else if (better === 'low') win = Math.abs(va) < Math.abs(vb) ? 'a' : Math.abs(va) > Math.abs(vb) ? 'b' : null;
    rows.push({ label, va: fmtFn(va), vb: fmtFn(vb), win, colored });
  }
  push('期末净值', A.nav[A.nav.length - 1], B.nav[B.nav.length - 1], v => v.toFixed(4), 'high', false);
  push('累计收益', A.stat.total, B.stat.total, v => spct(v), 'high', true);
  push('年化收益', A.stat.ann, B.stat.ann, v => spct(v), 'high', true);
  push('最大回撤', A.stat.mdd, B.stat.mdd, v => pct(v), 'low', true);
  push('回撤持续天数', A.stat.mddDays, B.stat.mddDays, v => v + ' 天', 'low', false);
  push('日胜率', A.stat.win, B.stat.win, v => pct(v, 1), 'high', false);
  push('收益波动率', A.stat.volatility, B.stat.volatility, v => pct(v, 1), 'low', false);
  push('账户今日收益', A.todayRet, B.todayRet, v => spct(v), 'high', true);
  push('当前仓位', A.posRate, B.posRate, v => pct(v, 1), null, false);

  const body = rows.map(r => {
    const ca = r.colored ? cls(parseFloat(String(r.va))) : '';
    const cb = r.colored ? cls(parseFloat(String(r.vb))) : '';
    const wa = r.win === 'a' ? ' win-col' : '';
    const wb = r.win === 'b' ? ' win-col' : '';
    let flag = '<span style="color:var(--muted)">—</span>';
    if (r.win === 'a') flag = '<span class="better">' + shortName(A) + '</span>';
    if (r.win === 'b') flag = '<span class="better">' + shortName(B) + '</span>';
    return '<tr>' +
      '<td style="text-align:left;color:var(--sub)">' + r.label + '</td>' +
      '<td class="' + ca + wa + '">' + r.va + '</td>' +
      '<td class="' + cb + wb + '">' + r.vb + '</td>' +
      '<td>' + flag + '</td>' +
    '</tr>';
  }).join('');

  document.getElementById('cmpTbl').innerHTML =
    '<thead><tr><th>指标</th><th>' + A.name + '</th><th>' + B.name + '</th><th>占优</th></tr></thead>' +
    '<tbody>' + body + '</tbody>';
}

function renderCmpRanges(A, B){
  const spans = [[5, '近 5 日'], [20, '近 20 日'], [60, '近 60 日'], [120, '近 120 日'], [99999, '全区间（' + A.nav.length + ' 个交易日）']];
  const body = spans.map(([d, lab]) => {
    const va = rangeRet(A.nav, d), vb = rangeRet(B.nav, d);
    const win = va > vb ? 'a' : va < vb ? 'b' : null;
    const flag = win === 'a'
      ? '<span class="better">' + shortName(A) + '</span>'
      : win === 'b' ? '<span class="better">' + shortName(B) + '</span>'
      : '<span style="color:var(--muted)">—</span>';
    return '<tr>' +
      '<td style="text-align:left;color:var(--sub)">' + lab + '</td>' +
      '<td class="' + cls(va) + (win === 'a' ? ' win-col' : '') + '">' + spct(va) + '</td>' +
      '<td class="' + cls(vb) + (win === 'b' ? ' win-col' : '') + '">' + spct(vb) + '</td>' +
      '<td class="' + cls(va - vb) + '">' + spct(va - vb) + '</td>' +
      '<td>' + flag + '</td>' +
    '</tr>';
  }).join('');
  document.getElementById('cmpRangeTbl').innerHTML =
    '<thead><tr><th>区间</th><th>' + A.name + '</th><th>' + B.name + '</th><th>A−B</th><th>占优</th></tr></thead>' +
    '<tbody>' + body + '</tbody>';
  const lead = A.stat.total - B.stat.total;
  document.getElementById('cmpRangeNote').textContent =
    '全区间 ' + A.name + (lead >= 0 ? ' 领先 ' : ' 落后 ') + pct(Math.abs(lead));
}

function renderCmpMonths(A, B){
  let body = '';
  for (let m = 0; m < 12; m++){
    const va = A.monthly[m], vb = B.monthly[m];
    if (va === undefined){
      body += '<tr><td style="text-align:left;color:var(--sub)">' + (m + 1) + ' 月</td>' +
              '<td style="color:var(--muted)">—</td><td style="color:var(--muted)">—</td><td style="color:var(--muted)">—</td>' +
              '<td style="color:var(--muted)">—</td></tr>';
      continue;
    }
    const win = va > vb ? 'a' : va < vb ? 'b' : null;
    const flag = win === 'a'
      ? '<span class="better">' + shortName(A) + '</span>'
      : win === 'b' ? '<span class="better">' + shortName(B) + '</span>'
      : '<span style="color:var(--muted)">—</span>';
    body += '<tr>' +
      '<td style="text-align:left;color:var(--sub)">' + (m + 1) + ' 月</td>' +
      '<td class="' + cls(va) + (win === 'a' ? ' win-col' : '') + '">' + spct(va) + '</td>' +
      '<td class="' + cls(vb) + (win === 'b' ? ' win-col' : '') + '">' + spct(vb) + '</td>' +
      '<td class="' + cls(va - vb) + '">' + spct(va - vb) + '</td>' +
      '<td>' + flag + '</td>' +
    '</tr>';
  }
  document.getElementById('cmpMonTbl').innerHTML =
    '<thead><tr><th>月份</th><th>' + A.name + '</th><th>' + B.name + '</th><th>A−B</th><th>占优</th></tr></thead>' +
    '<tbody>' + body + '</tbody>';
}

function openCmp(key){
  const p = PAIRS[key];
  if (!p) return;
  const A0 = STRATS.find(x => x.id === p.a);
  const B0 = STRATS.find(x => x.id === p.b);
  // 两条策略起点可能不同，统一裁到较晚的那个起点，保证收益可比
  const from = latestStart([A0, B0]);
  const A = viewFrom(A0, from);
  const B = viewFrom(B0, from);
  state.pair = key;
  showView('cmp');
  document.getElementById('cmpTitle').textContent = p.title
    + (from ? '（' + from + ' 起，共 ' + A.nav.length + ' 个交易日）' : '');
  drawCmpChart(A, B);
  renderCmpStats(A, B);
  renderCmpRanges(A, B);
  renderCmpMonths(A, B);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- 合集渲染 ---------------- */
let collChart = null;

function drawCollChart(coll, combNavArr, benches, dates){
  const el = document.getElementById('collChart');
  if (typeof echarts === 'undefined'){
    el.innerHTML = '<div class="empty-tip">图表库加载失败，请检查网络后刷新</div>';
    return;
  }
  if (!collChart){
    collChart = echarts.init(el);
    window.addEventListener('resize', () => collChart && collChart.resize());
  }
  const labels = dates.map(d => (d.getMonth() + 1) + '/' + d.getDate());
  const series = [{
    name: '策略合集', type: 'line', data: combNavArr, smooth: 0.35, showSymbol: false, z: 10,
    lineStyle: { width: 2.9, color: coll.accent, shadowColor: hexA(coll.accent, .55), shadowBlur: 14 },
    areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: hexA(coll.accent, .22) },
      { offset: 1, color: hexA(coll.accent, 0) }
    ]) }
  }];
  benches.forEach(b => {
    series.push({
      name: b.name, type: 'line', data: b.nav, smooth: 0.35, showSymbol: false, z: 5,
      lineStyle: { width: 1.6, color: b.color, opacity: .92 }
    });
  });
  collChart.setOption({
    animationDuration: 550,
    grid: { left: 56, right: 20, top: 42, bottom: 34 },
    legend: {
      top: 0, right: 2, itemWidth: 16, itemHeight: 3, itemGap: 15,
      textStyle: { color: '#9aa5b8', fontSize: 11.5, fontWeight: 600 }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(17,23,34,.97)',
      borderColor: '#2a3546', borderWidth: 1, padding: [10, 13],
      textStyle: { color: '#e7ecf5', fontSize: 12 },
      axisPointer: { type: 'cross', lineStyle: { color: '#3a475c' }, crossStyle: { color: '#3a475c' }, label: { backgroundColor: '#2a3546' } },
      formatter: ps => {
        let h = '<div style="font-size:11px;color:#8b95a8;margin-bottom:6px">' + ps[0].axisValue + '</div>';
        ps.forEach(p => {
          const v = Number(p.value);
          h += '<div style="font-weight:600;margin:3px 0;white-space:nowrap"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + p.color + ';margin-right:7px"></span>' +
               p.seriesName + '：<span style="color:' + p.color + ';font-variant-numeric:tabular-nums">' + v.toFixed(3) + '</span>' +
               '<span style="color:#616d82;font-size:11px;margin-left:6px">' + spct(v - 1) + '</span></div>';
        });
        if (ps.length > 1){
          const d = ps[0].value - ps[1].value;
          h += '<div style="margin-top:6px;padding-top:6px;border-top:1px solid #2a3546;font-size:11px;color:#8b95a8">vs ' + ps[1].seriesName + '：<span style="color:#e3b85f;font-weight:700">' + (d >= 0 ? '+' : '') + d.toFixed(3) + '</span></div>';
        }
        return h;
      }
    },
    xAxis: {
      type: 'category', data: labels, boundaryGap: false,
      axisLine: { lineStyle: { color: '#232b3a' } },
      axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, hideOverlap: true, interval: Math.max(1, Math.floor(labels.length / 9)) }
    },
    yAxis: {
      type: 'value', scale: true,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: '#616d82', fontSize: 10, formatter: v => Number(v).toFixed(2) },
      splitLine: { lineStyle: { color: '#1a2230' } }
    },
    series: series
  }, true);
}

function renderCollRange(combNavArr, benches){
  const spans = [[5, '近 5 日'], [20, '近 20 日'], [60, '近 60 日'], [120, '近 120 日'], [99999, '全区间']];
  const body = spans.map(([d, lab]) => {
    const vc = rangeRet(combNavArr, d);
    const bs = benches.map(b => rangeRet(b.nav, d));
    const avg = bs.reduce((a, b) => a + b, 0) / bs.length;
    const ex = vc - avg;
    let tds = '<td class="' + cls(vc) + ' win-col">' + spct(vc) + '</td>';
    benches.forEach((b, i) => { tds += '<td class="' + cls(bs[i]) + '">' + spct(bs[i]) + '</td>'; });
    tds += '<td class="' + cls(ex) + '"><b>' + spct(ex) + '</b></td>';
    return '<tr><td style="text-align:left;color:var(--sub)">' + lab + '</td>' + tds + '</tr>';
  }).join('');
  let head = '<thead><tr><th>区间</th><th>策略合集</th>';
  benches.forEach(b => { head += '<th>' + b.name + '</th>'; });
  head += '<th>超额（vs 基准均值）</th></tr></thead>';
  document.getElementById('collRangeTbl').innerHTML = head + '<tbody>' + body + '</tbody>';
}

function renderCollStat(combNavArr, benches){
  const c = calcStats(combNavArr);
  const list = [{ name: '策略合集', st: c, main: true }].concat(
    benches.map(b => ({ name: b.name, st: calcStats(b.nav), main: false }))
  );
  const defs = [
    ['累计收益', x => spct(x.st.total), true],
    ['年化收益', x => spct(x.st.ann), true],
    ['最大回撤', x => pct(x.st.mdd), true],
    ['收益波动率', x => pct(x.st.volatility, 1), false],
    ['日胜率', x => pct(x.st.win, 1), false],
    ['最大回撤天数', x => x.st.mddDays + ' 天', false]
  ];
  const body = defs.map(([lab, fn, colored]) => {
    let tds = '<td style="text-align:left;color:var(--sub)">' + lab + '</td>';
    list.forEach(x => {
      const raw = lab === '累计收益' ? x.st.total : lab === '年化收益' ? x.st.ann : lab === '最大回撤' ? x.st.mdd : 0;
      const c2 = (colored && lab !== '收益波动率') ? cls(raw) : '';
      tds += '<td class="' + c2 + (x.main ? ' win-col' : '') + '">' + fn(x) + '</td>';
    });
    return '<tr>' + tds + '</tr>';
  }).join('');
  let head = '<thead><tr><th>指标</th>';
  list.forEach(x => { head += '<th>' + x.name + '</th>'; });
  head += '</tr></thead>';
  document.getElementById('collStatTbl').innerHTML = head + '<tbody>' + body + '</tbody>';
}

function renderCollMembers(c){
  const n = c.members.length;
  const rows = c.members.map((s, i) => {
    const v = (c.views && c.views[i]) || s; // 展示裁剪到公共区间后的口径，才能和合集对比
    return '<tr>' +
      '<td style="text-align:left" class="name"><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + s.accent + ';margin-right:8px"></i>' + s.name + '</td>' +
      '<td>' + pct(1 / n, 1) + '</td>' +
      '<td class="' + cls(v.stat.total) + '">' + spct(v.stat.total) + '</td>' +
      '<td class="' + cls(s.todayRet) + '">' + spct(s.todayRet) + '</td>' +
      '<td class="' + cls(v.stat.mdd) + '">' + pct(v.stat.mdd) + '</td>' +
    '</tr>';
  }).join('');
  document.getElementById('collMemberTbl').innerHTML =
    '<thead><tr><th>成分策略</th><th>权重</th><th>累计收益</th><th>今日收益</th><th>最大回撤</th></tr></thead>' +
    '<tbody>' + rows + '</tbody>';
  document.getElementById('collMemberSum').textContent = n + ' 个策略 · 等权';
}

function openColl(key){
  const coll = COLLECTIONS[key];
  if (!coll) return;
  const c = combNav(coll.ids);
  const dates = c.dates;
  const benches = alignBench(coll.market, dates);
  state.coll = key;
  showView('coll');
  document.getElementById('collTitle').textContent = coll.title
    + (c.from ? '（' + c.from + ' 起，共 ' + c.nav.length + ' 个交易日）' : '');
  document.getElementById('collSub').textContent = coll.note
    + (c.from ? ' · 成分策略均自 ' + c.from + ' 起算（起点一致，无需裁剪）' : '');
  drawCollChart(coll, c.nav, benches, dates);
  renderCollRange(c.nav, benches);
  renderCollStat(c.nav, benches);
  renderCollMembers(c);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- 个股 K 线弹窗 ---------------- */
const KL_VER = '20261218-bdef';
let klAll = null;        // 全量 K 线数据（懒加载后缓存）
let klLoading = null;    // 加载中的 Promise
let klChart = null;      // ECharts 实例
let klCur = null;        // { code, name, market, rows }
let klRange = 130;       // 当前展示根数

/* 持仓表里的个股链接：点代码或名称都能拉起 K 线 */
function klLink(code, name, text){
  return '<a class="kl-link" data-c="' + code + '" data-n="' + name
    + '" title="查看 ' + name + ' 的 K 线">'
    + (text ? text : '<span class="code">' + code + '</span>')
    + '</a>';
}

/* kline-data.js 体积约 500KB，首屏不加载，点开个股时才拉一次（之后走内存 + 浏览器缓存） */
function loadKlineData(){
  if (klAll) return Promise.resolve(klAll);
  if (klLoading) return klLoading;
  klLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = './kline-data.js?v=' + KL_VER;
    s.onload = () => {
      klAll = window.KLINE || {};
      if (!Object.keys(klAll).length){ klLoading = null; reject(new Error('K 线数据为空')); return; }
      resolve(klAll);
    };
    s.onerror = () => { klLoading = null; reject(new Error('K 线数据加载失败，请检查网络后重试')); };
    document.head.appendChild(s);
  });
  return klLoading;
}

const fmtVol = v => v >= 1e8 ? (v / 1e8).toFixed(2) + '亿'
  : v >= 1e4 ? (v / 1e4).toFixed(1) + '万' : String(Math.round(v));

function maOf(arr, n){
  const out = [];
  let sum = 0;
  for (let i = 0; i < arr.length; i++){
    sum += arr[i];
    if (i >= n) sum -= arr[i - n];
    out.push(i >= n - 1 ? +(sum / n).toFixed(3) : null);
  }
  return out;
}

function openKline(code, name){
  const mask = document.getElementById('klMask');
  if (!mask) return;
  // 换标的时先销毁旧实例，否则 loading 占位会把 canvas 顶掉、setOption 落到失效实例上
  if (klChart){ klChart.dispose(); klChart = null; }
  mask.hidden = false;
  document.body.classList.add('kl-open');
  document.getElementById('klTitle').textContent = name || code;
  document.getElementById('klSub').textContent = code + ' · 加载中…';
  document.getElementById('klStats').innerHTML = '';
  document.getElementById('klChart').innerHTML = '<div class="kl-loading">正在加载 ' + code + ' 的 K 线…</div>';

  loadKlineData().then(K => {
    const v = K[code];
    if (!v || !v.k || !v.k.length){
      document.getElementById('klSub').textContent = code;
      document.getElementById('klChart').innerHTML = '<div class="empty-tip">暂无该标的的 K 线数据</div>';
      return;
    }
    klCur = { code, name: name || v.n, market: v.m, rows: v.k };
    klRange = Math.min(130, v.k.length);
    document.querySelectorAll('#klSeg button').forEach(b => b.classList.toggle('on', +b.dataset.r === klRange));
    drawKline();
  }).catch(err => {
    document.getElementById('klSub').textContent = code;
    document.getElementById('klChart').innerHTML = '<div class="empty-tip">' + err.message + '</div>';
  });
}

function drawKline(){
  const el = document.getElementById('klChart');
  if (!klCur) return;
  if (typeof echarts === 'undefined'){ el.innerHTML = '<div class="empty-tip">图表库加载失败，请刷新重试</div>'; return; }

  // 切换周期时复用同一个 ECharts 实例，不能先清空容器，否则实例里的 canvas 会被摘掉
  if (klChart && klChart.getDom && klChart.getDom() !== el){
    klChart.dispose(); klChart = null;
  }
  if (!klChart){
    el.innerHTML = '';
    klChart = echarts.init(el);
  }

  const all = klCur.rows;
  const rows = all.slice(-Math.min(klRange, all.length));
  const dates = rows.map(r => r[0]);
  const candle = rows.map(r => [r[1], r[2], r[3], r[4]]);   // [开, 收, 低, 高]
  const closes = rows.map(r => r[2]);
  const vols = rows.map(r => ({
    value: r[5],
    itemStyle: { color: r[2] >= r[1] ? 'rgba(255,77,94,.55)' : 'rgba(37,201,138,.55)' }
  }));

  const first = rows[0][2], last = rows[rows.length - 1][2];
  const hi = Math.max.apply(null, rows.map(r => r[4]));
  const lo = Math.min.apply(null, rows.map(r => r[3]));
  const rangeRet = last / first - 1;
  const avgVol = rows.reduce((a, r) => a + r[5], 0) / rows.length;

  // 顶部指标条
  const mk = (lab, val, c) => '<div class="kl-st"><span class="l">' + lab + '</span><span class="v ' + (c || '') + '">' + val + '</span></div>';
  document.getElementById('klStats').innerHTML =
    mk('最新收盘', fmtPrice(last), cls(last - first)) +
    mk('区间涨跌', spct(rangeRet), cls(rangeRet)) +
    mk('区间最高', fmtPrice(hi)) +
    mk('区间最低', fmtPrice(lo)) +
    mk('区间振幅', pct((hi - lo) / lo, 1)) +
    mk('日均成交', fmtVol(avgVol)) +
    mk('周期数', rows.length + ' 根');

  const mkt = klCur.market === 'cn' ? 'A股 · 前复权' : klCur.market === 'hk' ? '港股 · 前复权' : '美股 · 前复权';
  document.getElementById('klSub').textContent =
    klCur.code + ' · ' + mkt + ' · ' + dates[0] + ' ~ ' + dates[dates.length - 1];

  klChart.setOption({
    animation: false,
    backgroundColor: 'transparent',
    axisPointer: { link: [{ xAxisIndex: 'all' }], label: { backgroundColor: '#2a3546' } },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross', crossStyle: { color: '#3a475c' } },
      backgroundColor: 'rgba(11,16,24,.96)',
      borderColor: '#2a3546',
      borderWidth: 1,
      padding: [8, 11],
      textStyle: { color: '#e7ecf5', fontSize: 11.5 },
      formatter: (ps) => {
        const i = ps[0].dataIndex, r = rows[i];
        const prev = i > 0 ? rows[i - 1][2] : r[1];
        const chg = r[2] / prev - 1;
        const col = chg > 0 ? '#ff4d5e' : chg < 0 ? '#25c98a' : '#e7ecf5';
        return '<div style="font-weight:700;margin-bottom:5px">' + r[0] + '</div>'
          + '<div style="display:grid;grid-template-columns:auto auto;gap:2px 14px;font-variant-numeric:tabular-nums">'
          + '<span style="color:#9aa5b8">开盘</span><span style="text-align:right">' + fmtPrice(r[1]) + '</span>'
          + '<span style="color:#9aa5b8">最高</span><span style="text-align:right">' + fmtPrice(r[4]) + '</span>'
          + '<span style="color:#9aa5b8">最低</span><span style="text-align:right">' + fmtPrice(r[3]) + '</span>'
          + '<span style="color:#9aa5b8">收盘</span><span style="text-align:right;font-weight:700">' + fmtPrice(r[2]) + '</span>'
          + '<span style="color:#9aa5b8">涨跌幅</span><span style="text-align:right;color:' + col + ';font-weight:700">' + spct(chg) + '</span>'
          + '<span style="color:#9aa5b8">成交量</span><span style="text-align:right">' + fmtVol(r[5]) + '</span>'
          + '</div>';
      }
    },
    grid: [
      { left: 58, right: 16, top: 16, height: '58%' },
      { left: 58, right: 16, top: '76%', height: '15%' }
    ],
    xAxis: [
      {
        type: 'category', data: dates, gridIndex: 0, boundaryGap: true,
        axisLine: { lineStyle: { color: '#1f2836' } },
        axisTick: { show: false },
        axisLabel: { color: '#616d82', fontSize: 10.5, hideOverlap: true },
        splitLine: { show: false },
        axisPointer: { label: { formatter: p => p.value } }
      },
      {
        type: 'category', data: dates, gridIndex: 1, boundaryGap: true,
        axisLine: { lineStyle: { color: '#1f2836' } },
        axisTick: { show: false }, axisLabel: { show: false }
      }
    ],
    yAxis: [
      {
        gridIndex: 0, scale: true, splitNumber: 5,
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: '#616d82', fontSize: 10.5 },
        splitLine: { lineStyle: { color: 'rgba(31,40,54,.62)' } }
      },
      {
        gridIndex: 1, scale: true, splitNumber: 2,
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { show: false }, splitLine: { show: false }
      }
    ],
    dataZoom: [
      { type: 'inside', xAxisIndex: [0, 1], start: 0, end: 100, minValueSpan: 8 }
    ],
    series: [
      {
        name: 'K线', type: 'candlestick', data: candle, barMaxWidth: 12,
        itemStyle: {
          color: '#ff4d5e', color0: '#25c98a',
          borderColor: '#ff4d5e', borderColor0: '#25c98a', borderWidth: 1
        }
      },
      { name: 'MA5',  type: 'line', data: maOf(closes, 5),  smooth: true, showSymbol: false,
        lineStyle: { width: 1, color: '#e3b85f' }, itemStyle: { color: '#e3b85f' } },
      { name: 'MA10', type: 'line', data: maOf(closes, 10), smooth: true, showSymbol: false,
        lineStyle: { width: 1, color: '#48c9de' }, itemStyle: { color: '#48c9de' } },
      { name: 'MA20', type: 'line', data: maOf(closes, 20), smooth: true, showSymbol: false,
        lineStyle: { width: 1, color: '#a78bfa' }, itemStyle: { color: '#a78bfa' } },
      {
        name: '成交量', type: 'bar', xAxisIndex: 1, yAxisIndex: 1,
        data: vols, barMaxWidth: 12
      }
    ]
  }, true);
  klChart.resize();
}

function closeKline(){
  const mask = document.getElementById('klMask');
  if (!mask || mask.hidden) return;
  mask.hidden = true;
  document.body.classList.remove('kl-open');
  if (klChart){ klChart.dispose(); klChart = null; }
  klCur = null;
}

/* 事件委托：持仓表 / 调仓记录表的个股链接 */
document.addEventListener('click', e => {
  const a = e.target.closest('.kl-link');
  if (a){ e.preventDefault(); openKline(a.dataset.c, a.dataset.n); return; }
  const r = e.target.closest('#klSeg button');
  if (r && klCur){ klRange = +r.dataset.r; document.querySelectorAll('#klSeg button').forEach(x => x.classList.toggle('on', x === r)); drawKline(); return; }
  if (e.target.closest('#klX') || e.target.id === 'klMask'){ closeKline(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeKline(); });
let klResizeT = null;
window.addEventListener('resize', () => {
  if (!klChart) return;
  clearTimeout(klResizeT);
  klResizeT = setTimeout(() => { if (klChart) klChart.resize(); }, 120);
});

/* ---------------- 事件 ---------------- */
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('.tab');
  if (!b) return;
  state.sid = b.dataset.id;
  state.curve = 'nav';
  document.querySelectorAll('#curveSeg button').forEach(x => x.classList.toggle('on', x.dataset.k === 'nav'));
  showView('strat');
  render();
});
document.getElementById('curveSeg').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.curve = b.dataset.k;
  document.querySelectorAll('#curveSeg button').forEach(x => x.classList.toggle('on', x === b));
  drawChart(STRATS.find(x => x.id === state.sid), state.curve);
});
document.querySelectorAll('.cmp-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.pair) openCmp(btn.dataset.pair);
    else if (btn.dataset.coll) openColl(btn.dataset.coll);
  });
});
document.getElementById('cmpBack').addEventListener('click', () => {
  showView('strat');
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
document.getElementById('collBack').addEventListener('click', () => {
  showView('strat');
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

render();
if (state.mode === 'cmp' && state.pair) openCmp(state.pair);
else if (state.mode === 'coll' && state.coll) openColl(state.coll);
else showView('strat');

/* 深链：#k=代码 直接打开该股 K 线（便于把某只标的的走势直接分享出去） */
const klHash = /(?:^#|&)k=([A-Za-z0-9.\-]+)/.exec(location.hash || '');
if (klHash){
  const code = decodeURIComponent(klHash[1]).toUpperCase();
  const hit = STRATS.map(s => s.positions).reduce((a, b) => a.concat(b), []).find(x => x.c === code);
  openKline(code, hit ? hit.n : '');
}

