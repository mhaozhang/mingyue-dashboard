/* LYTE 持仓监控 · 渲染逻辑（版式与 dram.js 对齐，LYTE 特有之处见各处注释） */
(function () {
  const D = window.LYTE_DATA;
  if (!D) {
    document.body.insertAdjacentHTML('afterbegin',
      '<div style="padding:40px;text-align:center;color:#f0a54a">数据文件 lyte-data.js 未加载</div>');
    return;
  }

  const M = D.meta;
  const CO = Object.fromEntries(D.companies.map(c => [c.key, c]));

  /* ---------- 工具 ---------- */
  const pct = (v, d = 2) => (v == null ? '—' : (+v).toFixed(d) + '%');
  const pp = v => (v > 0 ? '+' : '') + (+v).toFixed(2) + 'pp';
  const money = v => {
    const a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(0) + 'K';
    return (+v).toFixed(0);
  };
  const num = v => (+v).toLocaleString('en-US');
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'down' : 'neutral');
  const sgn = (v, d = 2) => (v > 0 ? '+' : '') + (+v).toFixed(d);
  /* 净资产用自适应单位：LYTE 规模 1.5 亿美元，写成 0.15B 不好读 */
  const aum = v => (Math.abs(v) >= 1e9
    ? '$' + (v / 1e9).toFixed(2) + 'B'
    : '$' + (v / 1e6).toFixed(1) + 'M');

  /* ---------- 顶部数据条 ---------- */
  const fetched = new Date(M.fetchedAt);
  const fLocal = fetched.toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).replace(/\//g, '-');

  document.getElementById('dbar').innerHTML = [
    '<span class="chip cur"><span class="dot"></span>最新持仓日 <b>' + M.latest + '</b></span>',
    '<span class="chip">披露日 <b>' + M.fileDate + '</b></span>',
    '<span class="chip">对比基准 <b>' + M.prevDate + '</b></span>',
    '<span class="chip">区间 <b>' + M.days + '</b> 个持仓日（' + M.first.slice(5) + ' 上市起）</span>',
    '<span class="chip freshtime" title="本页数据的抓取时间（北京时间）">数据更新 <b>' + fLocal + '</b></span>'
  ].join('');

  /* ---------- KPI ---------- */
  const VAL = D.valuation || null;
  const OFF = (VAL && VAL.official) || null;
  const navNow = (OFF && Number.isFinite(OFF.nav)) ? OFF.nav : (M.netAssets / M.shares);
  const premNow = (OFF && Number.isFinite(OFF.premiumPct))
    ? OFF.premiumPct
    : ((D.price && D.price.meta && Number.isFinite(D.price.meta.premium)) ? D.price.meta.premium * 100 : null);

  const H = D.snapshot.holdings;
  const top3 = H.slice(0, 3);
  const top3sum = top3.reduce((a, h) => a + h.expo, 0);
  const shChg = (M.shares / M.prevShares - 1) * 100;
  const expoTotal = H.reduce((a, h) => a + h.expo, 0);

  const KD = { new: '新进', out: '清仓', up: '加仓', dn: '减仓', mix: '转仓' };

  const kpis = [
    {
      lab: '单位净值 NAV',
      val: '$' + navNow.toFixed(2),
      note: (OFF ? '官网口径 · ' + OFF.rateDate.slice(5) : '持仓反推 · ' + M.latest.slice(5))
        + (OFF && Number.isFinite(OFF.navChangePct)
          ? ' 当日 ' + (OFF.navChangePct >= 0 ? '+' : '') + OFF.navChangePct + '%' : '')
    },
    {
      lab: '溢价 / 折价',
      val: premNow == null ? '—'
        : '<span style="color:' + (premNow >= 0 ? 'var(--gold2,#e3b85f)' : 'var(--down,#25c98a)') + '">'
          + (premNow >= 0 ? '+' : '') + premNow.toFixed(2) + '%</span>',
      note: premNow == null ? '待补充 NAV 数据'
        : '市价 $' + (OFF && OFF.marketPrice ? OFF.marketPrice.toFixed(2) : D.price.meta.pxLast)
          + ' vs NAV $' + navNow.toFixed(2)
    },
    {
      lab: '基金净值规模',
      val: aum((OFF && Number.isFinite(OFF.netAssets)) ? OFF.netAssets : M.netAssets),
      note: (OFF && Number.isFinite(OFF.netAssets))
        ? '官网口径 · ' + OFF.rateDate.slice(5) + ' 当日 '
          + (OFF.navChangePct >= 0 ? '+' : '') + OFF.navChangePct + '%'
        : '上期 ' + aum(M.prevNetAssets)
    },
    {
      lab: '基金份额',
      val: (((OFF && Number.isFinite(OFF.shares)) ? OFF.shares : M.shares) / 1e6).toFixed(2) + 'M',
      note: '上期 ' + (M.prevShares / 1e6).toFixed(2) + 'M',
      delta: shChg
    },
    {
      lab: '光子 / 光学敞口',
      val: pct(expoTotal),
      note: H.length + ' 家公司 · 现金及抵押品为净负债，故略超 100%'
    },
    {
      lab: '前三大合计',
      val: pct(top3sum),
      note: top3.map(h => h.cn + ' ' + h.expo.toFixed(1) + '%').join(' · ')
    },
    {
      lab: '互换名义占比',
      val: pct(D.snapshot.sums.swap),
      note: '直接持股 ' + pct(D.snapshot.sums.direct) + '，收益权合计仍为满仓'
    },
    {
      lab: '本期实质调仓',
      val: (D.changes.length || 0) + ' 项',
      note: D.changes.length
        ? D.changes.slice(0, 2).map(c => c.cn + '（' + (KD[c.kind] || c.kind) + '）').join('、')
          + (D.changes.length > 2 ? ' 等' : '')
        : '股数变动均在取整误差内'
    }
  ];

  document.getElementById('kpis').innerHTML = kpis.map(k => {
    const d = k.delta;
    const dt = d == null ? '' :
      '<div class="delta ' + cls(d) + '">' +
      (d > 0 ? '▲' : d < 0 ? '▼' : '—') + ' ' + sgn(d) + '%<span style="color:var(--muted)"> 较上期</span></div>';
    return '<div class="kpi"><div class="lab">' + k.lab + '</div>' +
      '<div class="val">' + k.val + '</div>' +
      '<div class="note">' + k.note + '</div>' + dt + '</div>';
  }).join('');

  /* ---------- 图表公共 ---------- */
  const gridBase = { left: 50, right: 20, top: 54, bottom: 34 };
  const ttBase = {
    backgroundColor: 'rgba(13,18,27,.96)', borderColor: '#2a3546', borderWidth: 1,
    textStyle: { color: '#e7ecf5', fontSize: 11.5 }, padding: [9, 12],
    extraCssText: 'border-radius:9px;box-shadow:0 10px 30px rgba(0,0,0,.5)'
  };
  const axLabel = { color: '#616d82', fontSize: 10.5 };
  const splitLine = { lineStyle: { color: 'rgba(31,40,54,.75)' } };
  const xDates = D.dates.map(d => d.slice(5));

  /* ---------- 图 0：股价 / 净值 / 相对强弱 / 回撤 / 份额 ---------- */
  const PX = D.price;
  const pxOK = !!(PX && PX.dates && PX.dates.length > 1 && PX.px.length === PX.dates.length);
  const SH = (D.shares || []).slice();
  const shOK = SH.length === D.dates.length && SH.length > 1;
  const valOK = !!(VAL && Array.isArray(VAL.dates) && VAL.dates.length > 1
    && Array.isArray(VAL.nav) && VAL.nav.length === VAL.dates.length);
  const valLabels = valOK ? VAL.dates.map(d => d.slice(5)) : [];
  const navOK = pxOK || shOK || valOK;

  if (!navOK) {
    const box = document.getElementById('navChart');
    if (box) box.innerHTML = '<div style="padding:44px;text-align:center;color:#616d82;font-size:12.5px">' +
      '行情与净值序列均缺失，请先运行 fetch-px.mjs / fetch-official.mjs 再运行 sync-lyte.mjs</div>';
    const seg = document.getElementById('navSeg');
    if (seg) seg.style.display = 'none';
  }

  const pxLabels = pxOK ? PX.dates.map(d => d.slice(5)) : [];
  const shLabels = D.dates.map(d => d.slice(5));

  /* 基准可切换：SOXX / SMH / QQQ。相对强弱与回撤都随基准重算。 */
  const benchState = { k: (PX.benches || ['SOXX'])[0] };
  const benchArr = () => (PX.bench && PX.bench[benchState.k]) || [];
  const benchMeta = () => (PX.byBench || {})[benchState.k] || {};

  const relOf = (arr) => (arr.length ? arr.map(v => +(v / arr[0] * 100).toFixed(2)) : []);
  const ddOf = (arr) => {
    let pk = -Infinity;
    return arr.map(v => {
      if (v == null) return null;
      pk = Math.max(pk, v);
      return +((v / pk - 1) * 100).toFixed(3);
    });
  };
  const relPx = pxOK ? relOf(PX.px) : [];
  const DDpx = pxOK ? ddOf(PX.px) : [];
  const mddPx = pxOK ? Math.min.apply(null, DDpx) : 0;
  const shRet = shOK ? SH[SH.length - 1] / SH[0] - 1 : 0;

  /* 支持 hash 直达：#px / #rel / #nav / #dd / #sh（与 #log 对数轴并存）
     默认落在「股价」——它是这个面板最常看的口径，净值退居第二。 */
  const navHash = (location.hash || '').replace('#', '');
  const NAV_MODES = ['px', 'nav', 'rel', 'dd', 'sh'];
  const hashUsable = (m) => {
    if (m === 'sh') return shOK;
    if (m === 'nav') return valOK;
    return pxOK;
  };
  const navMode = {
    k: NAV_MODES.includes(navHash) && hashUsable(navHash)
      ? navHash
      : (pxOK ? 'px' : (valOK ? 'nav' : 'sh'))
  };
  const navChart = navOK ? echarts.init(document.getElementById('navChart')) : null;

  /* 按数据实际范围取整步长，避免最低点被裁掉 */
  function niceAxis(data, extra) {
    const vals = data.filter(v => v != null && isFinite(v));
    const lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    const span = hi - lo || 1;
    const step = span > 240 ? 50 : span > 120 ? 25 : span > 60 ? 10 : span > 24 ? 5
      : span > 9 ? 2 : span > 4 ? 1 : span > 1.5 ? 0.5 : 0.1;
    return Object.assign({
      type: 'value',
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: splitLine,
      axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(step < 1 ? 1 : 0) }),
      min: +(Math.floor(lo / step) * step).toFixed(4),
      max: +(Math.ceil(hi / step) * step).toFixed(4),
      interval: step
    }, extra || {});
  }

  const C_LYTE = '#e3b85f', C_BENCH = '#5b9dff';
  /* 净值面板专用：NAV 用金色（主口径），同交易日市价用蓝色虚线对照 */
  const C_NAV = '#e3b85f', C_PX = '#5b9dff';
  const pctRatio = (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';

  function navOption() {
    const k = navMode.k;
    const isSh = k === 'sh';
    const isVal = (k === 'nav');
    const labels = isSh ? shLabels : isVal ? valLabels : pxLabels;
    const dts = isSh ? D.dates : isVal ? VAL.dates : (pxOK ? PX.dates : D.dates);
    const multi = (k === 'px' || k === 'rel' || k === 'nav');
    const BEN = benchState.k;
    const bArr = benchArr();
    const relB = pxOK ? relOf(bArr) : [];
    const DDb = pxOK ? ddOf(bArr) : [];
    const mddB = pxOK ? Math.min.apply(null, DDb) : 0;

    const grad = (c) => new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: c + '4d' },
      { offset: 1, color: c + '00' }
    ]);
    const tipLine = (lab, val, c) =>
      '<div style="display:flex;align-items:center;gap:8px;line-height:1.85">' +
      '<span style="width:7px;height:7px;border-radius:2px;background:' + c + '"></span>' +
      '<span style="flex:1;color:#9aa5b8">' + lab + '</span>' +
      '<b style="font-variant-numeric:tabular-nums">' + val + '</b></div>';
    const pct = pctRatio; // 局部别名，下方 tooltip 统一沿用 pct 名字

    let yAxis, series;

    if (k === 'px') {
      /* 双轴：LYTE 20 美元级、基准 500 美元级，量级差二十倍必须分轴 */
      yAxis = [
        niceAxis(PX.px),
        niceAxis(bArr, { position: 'right', splitLine: { show: false } })
      ];
      series = [
        {
          name: 'LYTE', type: 'line', yAxisIndex: 0, data: PX.px,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 2.1, color: C_LYTE }, itemStyle: { color: C_LYTE },
          areaStyle: { color: grad(C_LYTE) }
        },
        {
          name: BEN, type: 'line', yAxisIndex: 1, data: bArr,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 1.6, color: C_BENCH, type: [5, 4] }, itemStyle: { color: C_BENCH }
        }
      ];
    } else if (k === 'rel') {
      /* 归一化到上市首日 = 100，直观看出相对强弱 */
      yAxis = niceAxis(relPx.concat(relB));
      series = [
        {
          name: 'LYTE', type: 'line', data: relPx,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 2.1, color: C_LYTE }, itemStyle: { color: C_LYTE },
          areaStyle: { color: grad(C_LYTE) },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(139,150,170,.35)', type: 'dashed', width: 1 },
            label: { show: false }, data: [{ yAxis: 100 }]
          }
        },
        {
          name: BEN, type: 'line', data: relB,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 1.6, color: C_BENCH, type: [5, 4] }, itemStyle: { color: C_BENCH }
        }
      ];
    } else if (k === 'nav') {
      /* 单位净值与同交易日收盘市价：两者量级相同，同轴即可。缺口不硬凑，直接断点。 */
      yAxis = niceAxis(VAL.nav.concat(VAL.px.filter(v => v != null)));
      series = [
        {
          name: '单位净值 NAV', type: 'line', data: VAL.nav,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 2.2, color: C_NAV }, itemStyle: { color: C_NAV },
          areaStyle: { color: grad(C_NAV) }
        },
        {
          name: '收盘市价', type: 'line', data: VAL.px,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 1.5, color: C_PX, type: [5, 4] }, itemStyle: { color: C_PX }
        }
      ];
    } else if (k === 'dd') {
      const lo = Math.min(mddPx, mddB);
      const step = lo < -40 ? 10 : lo < -12 ? 10 : 5;
      yAxis = {
        type: 'value', axisLine: { show: false }, axisTick: { show: false },
        splitLine: splitLine,
        axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(0) + '%' }),
        min: +(Math.floor(lo / step) * step).toFixed(1), max: 0, interval: step
      };
      series = [
        {
          name: 'LYTE 回撤', type: 'line', data: DDpx,
          smooth: 0.15, showSymbol: false,
          lineStyle: { width: 1.9, color: '#25c98a' }, itemStyle: { color: '#25c98a' },
          areaStyle: { color: grad('#25c98a') },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(37,201,138,.35)', type: 'dashed', width: 1 },
            label: {
              show: true, position: 'insideStartTop', color: '#25c98a', fontSize: 10.5,
              backgroundColor: 'rgba(13,18,27,.82)', padding: [2, 6], borderRadius: 4,
              formatter: 'LYTE 最大回撤 ' + mddPx.toFixed(2) + '%'
            },
            data: [{ yAxis: +mddPx.toFixed(2) }]
          }
        },
        {
          name: BEN + ' 回撤', type: 'line', data: DDb,
          smooth: 0.15, showSymbol: false,
          lineStyle: { width: 1.4, color: C_BENCH, type: [5, 4] }, itemStyle: { color: C_BENCH }
        }
      ];
    } else {
      yAxis = niceAxis(SH, { axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(1) + 'M' }) });
      series = [{
        name: '基金份额', type: 'line', data: SH,
        smooth: 0.22, showSymbol: false,
        lineStyle: { width: 2, color: '#8b7bf7' }, itemStyle: { color: '#8b7bf7' },
        areaStyle: { color: grad('#8b7bf7') }
      }];
    }

    return {
      animationDuration: 620,
      grid: { left: 52, right: (k === 'px' ? 60 : 24), top: multi ? 34 : 22, bottom: 32 },
      legend: multi ? {
        top: 2, right: k === 'px' ? 60 : 6, itemWidth: 9, itemHeight: 9, itemGap: 14,
        textStyle: { color: '#8b96aa', fontSize: 10.5 }
      } : undefined,
      tooltip: Object.assign({}, ttBase, {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: 'rgba(227,184,95,.45)', type: 'dashed' } },
        formatter: ps => {
          const i = ps[0].dataIndex;
          const head = '<div style="font-weight:600;margin-bottom:7px">' + dts[i] + '</div>';
          let body = '';
          if (k === 'px') {
            body += tipLine('LYTE 收盘', '$' + PX.px[i].toFixed(2), C_LYTE);
            body += tipLine(BEN + ' 收盘', '$' + bArr[i].toFixed(2), C_BENCH);
            if (i) body += tipLine('LYTE 较前日', pct(PX.px[i] / PX.px[i - 1] - 1), '#9aa5b8');
            body += tipLine('LYTE 相对首日', pct(PX.px[i] / PX.px[0] - 1), '#9aa5b8');
            body += tipLine(BEN + ' 相对首日', pct(bArr[i] / bArr[0] - 1), '#9aa5b8');
            const ex = (PX.px[i] / PX.px[0]) - (bArr[i] / bArr[0]);
            body += tipLine('超额', (ex >= 0 ? '+' : '') + (ex * 100).toFixed(2) + 'pp',
              ex >= 0 ? C_LYTE : '#25c98a');
          } else if (k === 'rel') {
            body += tipLine('LYTE 指数', relPx[i].toFixed(1), C_LYTE);
            body += tipLine(BEN + ' 指数', relB[i].toFixed(1), C_BENCH);
            const ex = (relPx[i] - relB[i]);
            body += tipLine('超额', (ex >= 0 ? '+' : '') + ex.toFixed(1) + 'pt', ex >= 0 ? C_LYTE : '#25c98a');
          } else if (k === 'nav') {
            const isOff = OFF && VAL.dates[i] === OFF.rateDate;
            body += tipLine('单位净值 NAV' + (isOff ? '（官网）' : ''), '$' + VAL.nav[i].toFixed(2), C_NAV);
            if (VAL.px[i] != null) body += tipLine('收盘市价', '$' + VAL.px[i].toFixed(2), C_PX);
            if (VAL.prem[i] != null) {
              body += tipLine(VAL.prem[i] >= 0 ? '溢价' : '折价',
                (VAL.prem[i] >= 0 ? '+' : '') + VAL.prem[i].toFixed(2) + '%',
                VAL.prem[i] >= 0 ? '#e85d5a' : '#25c98a');
            }
            if (i) body += tipLine('NAV 较前日', pct(VAL.nav[i] / VAL.nav[i - 1] - 1), '#9aa5b8');
            body += tipLine('NAV 相对首日', pct(VAL.nav[i] / VAL.nav[0] - 1), '#9aa5b8');
          } else if (k === 'dd') {
            body += tipLine('LYTE 回撤', DDpx[i].toFixed(2) + '%', '#25c98a');
            body += tipLine(BEN + ' 回撤', DDb[i].toFixed(2) + '%', C_BENCH);
            body += tipLine('LYTE 收盘', '$' + PX.px[i].toFixed(2), '#9aa5b8');
          } else {
            body += tipLine('基金份额', SH[i].toFixed(2) + 'M', '#8b7bf7');
            body += tipLine('净资产', aum(D.netAssetsM[i] * 1e6), '#9aa5b8');
            body += tipLine('较前日', i ? pct(SH[i] / SH[i - 1] - 1) : '—', '#9aa5b8');
          }
          return head + body;
        }
      }),
      xAxis: {
        type: 'category', data: labels, boundaryGap: false,
        axisLine: { lineStyle: { color: '#1f2836' } }, axisTick: { show: false },
        axisLabel: Object.assign({}, axLabel, { interval: Math.max(0, Math.floor(labels.length / 8)) })
      },
      yAxis: yAxis,
      series: series
    };
  }

  if (navOK) {
    navChart.setOption(navOption());
    document.querySelectorAll('#navSeg button').forEach(x =>
      x.classList.toggle('on', x.dataset.k === navMode.k));
  }

  function navPill() {
    const k = navMode.k;
    const bm = benchMeta();
    let v;
    if (k === 'px' || k === 'rel') {
      v = 'LYTE ' + pctRatio(PX.meta.retPx) + ' · ' + benchState.k + ' ' + pctRatio(bm.ret)
        + ' · 超额 ' + (bm.excess >= 0 ? '+' : '') + (bm.excess * 100).toFixed(2) + 'pp';
    } else if (k === 'nav') {
      v = 'NAV ' + pctRatio(VAL.meta.retNav) + ' · 市价 ' + pctRatio(VAL.meta.retPx)
        + ' · 当前' + (VAL.meta.premLast >= 0 ? '溢价 ' : '折价 ')
        + Math.abs(VAL.meta.premLast).toFixed(2) + '%';
    } else if (k === 'dd') {
      /* 注意 byBench.mdd 是比例（-0.1631），不是百分数，必须 ×100 */
      v = 'LYTE 最大回撤 ' + mddPx.toFixed(2) + '% · ' + benchState.k + ' ' + (bm.mdd * 100).toFixed(2) + '%';
    } else {
      /* 首日仅 4 万份种子份额，直接写 +21250% 会让人误读，两个端点一起给 */
      v = '份额 ' + SH[SH.length - 1].toFixed(2) + 'M（首日 ' + SH[0].toFixed(2) + 'M，建仓期放量）';
    }
    document.getElementById('navPill').textContent = v;
  }
  if (navOK) navPill();

  /* 市价相对 NAV 的溢价/折价，填进面板脚注。优先用官网口径（同一交易日）。 */
  {
    const el = document.getElementById('pxPrem');
    if (el) {
      const p = (OFF && Number.isFinite(OFF.premiumPct)) ? OFF.premiumPct / 100
        : (pxOK ? PX.meta.premium : null);
      if (p != null) {
        el.textContent = (p >= 0 ? '溢价 ' : '折价 ') + Math.abs(p * 100).toFixed(2) + '%';
        el.style.color = p >= 0 ? '#e3b85f' : '#25c98a';
      }
    }
  }

  document.getElementById('navSeg').addEventListener('click', e => {
    if (!navOK) return;
    const b = e.target.closest('button');
    if (!b || !hashUsable(b.dataset.k)) return;
    navMode.k = b.dataset.k;
    document.querySelectorAll('#navSeg button').forEach(x => x.classList.toggle('on', x === b));
    navChart.setOption(navOption(), true);
    navPill();
  });

  const benchSeg = document.getElementById('benchSeg');
  if (benchSeg) {
    benchSeg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !pxOK) return;
      benchState.k = b.dataset.b;
      benchSeg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      if (navOK) {
        navChart.setOption(navOption(), true);
        navPill();
      }
    });
  }

  /* ---------- 图 1：前六大标的权重走势 ---------- */
  /* 「标的」= 同一家公司的直接持股 + 总收益互换（官方 All Holdings 逐行权重加总），
     与官网列示的持仓权重同口径；现金 / 国债 / 货币基金不计入——否则 Cash & Other 的
     负值会把坐标轴压扁，也看不出标的之间的相对变化。 */
  const top6 = H.slice(0, 6).map(h => h.key);
  const wtChart = echarts.init(document.getElementById('wtChart'));
  const wtScale = { mode: (location.hash === '#log' ? 'log' : 'linear') };
  const wtPeak = Math.max.apply(null, top6.map(k => Math.max.apply(null, [0].concat(D.expo[k] || []))));
  const wtMax = Math.max(5, Math.ceil((wtPeak + 1) / 5) * 5);
  const tkOf = k => (CO[k] && CO[k].tk && CO[k].tk !== k ? ' ' + CO[k].tk : '');

  function wtOption() {
    const log = wtScale.mode === 'log';
    return {
      grid: gridBase,
      tooltip: Object.assign({}, ttBase, {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: 'rgba(227,184,95,.45)', type: 'dashed' } },
        formatter: ps => {
          const rows = ps.filter(p => p.value != null).sort((a, b) => b.value - a.value);
          if (!rows.length) return '';
          return '<div style="font-weight:600;margin-bottom:7px">' + ps[0].axisValue + '</div>' +
            rows.map(p => {
              const c = CO[top6[p.seriesIndex]];
              return '<div style="display:flex;align-items:center;gap:8px;line-height:1.85">' +
                '<span style="width:7px;height:7px;border-radius:2px;background:' + p.color + '"></span>' +
                '<span style="flex:1;color:#9aa5b8">' + c.cn +
                '<span style="color:#616d82;font-size:10.5px">' + tkOf(top6[p.seriesIndex]) + '</span></span>' +
                '<b style="font-variant-numeric:tabular-nums">' + (+p.value).toFixed(2) + '%</b></div>';
            }).join('');
        }
      }),
      legend: {
        /* 窄屏改成可滚动单行，避免 6 个图例换行后压到坐标轴上 */
        type: 'scroll', top: 6, left: 0, right: 8, itemWidth: 11, itemHeight: 3, itemGap: 15,
        pageIconSize: 9, pageTextStyle: { color: '#616d82', fontSize: 10 },
        textStyle: { color: '#9aa5b8', fontSize: 11 },
        data: top6.map(k => CO[k].cn)
      },
      xAxis: {
        type: 'category', data: xDates, boundaryGap: false,
        axisLine: { lineStyle: { color: '#1f2836' } }, axisTick: { show: false },
        axisLabel: Object.assign({}, axLabel, { interval: Math.max(0, Math.floor(xDates.length / 7)) })
      },
      yAxis: log ? {
        type: 'log', logBase: 10, min: 0.3, max: Math.max(10, wtMax),
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: Object.assign({}, axLabel, { formatter: v => v + '%' }),
        splitLine: splitLine
      } : {
        type: 'value', min: 0, max: wtMax, interval: Math.max(1, Math.round(wtMax / 6)),
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: Object.assign({}, axLabel, { formatter: '{value}%' }),
        splitLine: splitLine
      },
      series: top6.map(k => ({
        name: CO[k].cn, type: 'line', smooth: true, showSymbol: false,
        symbolSize: 5, connectNulls: false,
        // 对数轴不接受 0，空仓期置为 null 让曲线断开，避免误读成极小值
        data: log ? D.expo[k].map(v => (v > 0 ? v : null)) : D.expo[k],
        lineStyle: { width: 2, color: CO[k].color },
        itemStyle: { color: CO[k].color },
        emphasis: { focus: 'series', lineStyle: { width: 2.8 } }
      }))
    };
  }
  wtChart.setOption(wtOption());
  // 让初始按钮状态与默认刻度一致（支持 #log 直达对数视图）
  document.querySelectorAll('#wtScaleSeg button').forEach(x =>
    x.classList.toggle('on', x.dataset.k === wtScale.mode));

  document.getElementById('wtScaleSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    wtScale.mode = b.dataset.k;
    document.querySelectorAll('#wtScaleSeg button').forEach(x => x.classList.toggle('on', x === b));
    wtChart.setOption(wtOption(), true);
  });

  const wtSum = top6.reduce((a, k) => a + ((H.find(h => h.key === k) || {}).expo || 0), 0);
  document.getElementById('wtPill').textContent =
    '前六合计 ' + pct(wtSum) + ' · ' + M.latest;
  document.getElementById('wtHint').innerHTML =
    '按 ' + M.latest + ' 的持仓权重取前六大标的，逐日画出各自权重（＝直接持股＋总收益互换，与官网 All Holdings 同口径）。' +
    '六个标的合计 <b style="color:var(--sub)">' + pct(wtSum) + '</b>，' +
    '其余标的与现金、国债合计 ' + pct(100 - wtSum) + '。' +
    '权重变化主要来自价格漂移；鼠标悬停可对比任一日数值。';

  window.addEventListener('resize', () => { wtChart.resize(); if (navChart) navChart.resize(); });

  /* ---------- 股票持仓（官方 All Holdings 逐行照录） ---------- */
  /* 数据源＝roundhillinvestments.com/etf/lyte → Top Holdings → View All（同一份 RU_Holdings）。
     20 行包含：直接持股、总收益互换、货币基金、美国短期国债与外币现金。
     这里的权重是**单行**权重、不做公司合并，与官网列示完全一致。 */
  const ROWS = D.snapshot.rows;
  const CASH_CN = [
    [/First American Government/i, 'First American 政府债务基金'],
    [/United States Treasury Bill/i, '美国短期国债'],
    [/CHINESE YUAN/i, '人民币'],
    [/NEW TAIWAN DOLLAR/i, '新台币'],
    [/SOUTH KOREA WON/i, '韩元'],
    [/JAPANESE YEN/i, '日元'],
    [/US DOLLAR/i, '美元'],
    [/Cash\s*&\s*Other/i, '现金及其他（应收应付轧差）']
  ];
  const cashCn = n => {
    const hit = CASH_CN.find(([re]) => re.test(n));
    return hit ? hit[1] : n;
  };
  const rowKind = r => {
    if (r.kind === 'swap') return { t: '互换', c: 'swap' };
    if (r.kind === 'direct') return { t: '持股', c: 'direct' };
    if (/^912797/.test(r.t)) return { t: '国债', c: 'cash' };
    if (/^FGXXX$/i.test(r.t)) return { t: '货基', c: 'cash' };
    return { t: '现金', c: 'cash' };
  };
  const pxf = v => (+v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  /* 股数：股票是整数，货基/外币是小数，大数取整避免「27,704,766.94」这种噪声 */
  const numSh = v => (+v).toLocaleString('en-US', {
    maximumFractionDigits: Math.abs(v) >= 1e5 ? 0 : 2
  });
  const maxW = Math.max.apply(null, ROWS.map(r => r.w).concat([0.01]));
  const hstate = { k: 'all' };
  const pick = k => ROWS.filter(r => k === 'all' ? true
    : k === 'equity' ? (r.kind === 'direct' || r.kind === 'swap') : r.kind === 'cash');

  function renderHold() {
    const arr = pick(hstate.k);
    const head = '<thead><tr><th>#</th><th>名称</th><th>代码</th><th>类型</th>' +
      '<th>股数</th><th>价格(本币)</th><th>市值(USD)</th><th>权重</th><th>权重分布</th></tr></thead>';

    const body = arr.map((r, i) => {
      const kd = rowKind(r);
      const co = r.key ? CO[r.key] : null;
      const nm = co ? co.cn : cashCn(r.n);
      const col = co ? co.color : '#4b5768';
      const w = r.w > 0 ? Math.max(1.5, r.w / maxW * 100) : 0;
      return '<tr class="k-' + r.kind + '">' +
        '<td>' + (i + 1) + '</td>' +
        '<td class="co"><div class="cn">' + nm +
        (co ? '<span class="rg">' + co.region + '</span>' : '') + '</div>' +
        (co ? '<div class="en">' + co.en + '</div>' : '') + '</td>' +
        '<td class="tk" title="' + r.n + '">' + r.t + '</td>' +
        '<td class="ty"><span class="ktag ' + kd.c + '">' + kd.t + '</span></td>' +
        '<td>' + numSh(r.sh) + '</td>' +
        '<td>' + pxf(r.px) + '</td>' +
        '<td>$' + money(r.mv) + '</td>' +
        '<td class="wv' + (r.w < 0 ? ' down' : '') + '"><b>' + (+r.w).toFixed(2) + '%</b></td>' +
        '<td class="wcell"><div class="wbar"><i style="width:' + w + '%;background:linear-gradient(90deg,' + col + ',' + col + '66)"></i></div></td>' +
        '</tr>';
    }).join('');

    document.getElementById('holdTbl').innerHTML = head + '<tbody>' + body + '</tbody>';

    const sumOf = k => ROWS.filter(r => r.kind === k).reduce((a, r) => a + r.w, 0);
    const nOf = k => ROWS.filter(r => r.kind === k).length;
    document.getElementById('holdPill').textContent = M.latest + ' · ' + ROWS.length + ' 行';
    document.getElementById('holdHint').innerHTML =
      '官方 All Holdings 逐行照录：直接持股 <b style="color:var(--sub)">' + nOf('direct') + ' 项 ' + pct(sumOf('direct')) + '</b>、' +
      '总收益互换 ' + nOf('swap') + ' 项 ' + pct(sumOf('swap')) + '、' +
      '现金/国债/外币 ' + nOf('cash') + ' 项 ' + pct(sumOf('cash')) + '。' +
      '价格为本币（美元／人民币／台币），市值统一为美元；' +
      '「现金及其他」的负值是互换多头由 <i>Cash &amp; Other</i> 融资、美债与货基作抵押后的应收应付轧差，' +
      '与国债、货基合并看接近 0（本日合计 ' + pct(sumOf('cash')) + '，即股票敞口略高于净资产）。';
  }
  renderHold();

  document.getElementById('holdSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    hstate.k = b.dataset.k;
    document.querySelectorAll('#holdSeg button').forEach(x => x.classList.toggle('on', x === b));
    renderHold();
  });

  /* ---------- 本期变动 ---------- */
  const KIND = {
    new: { t: '新进', c: 'new' }, out: { t: '清仓', c: 'out' },
    up: { t: '加仓', c: 'up' }, dn: { t: '减仓', c: 'dn' },
    mix: { t: '转仓', c: 'flat' }
  };
  const chgBox = document.getElementById('chgList');
  if (!D.changes.length) {
    chgBox.innerHTML = '<div class="empty-tip">本持仓日无实质调仓<br>' +
      '<span style="font-size:11.5px">所有持仓股数变动均在整股取整误差内，权重变化来自价格漂移</span></div>';
  } else {
    chgBox.innerHTML = D.changes.map(c => {
      const k = KIND[c.kind] || { t: c.kind, c: 'flat' };
      /* 转仓是「换持有方式、不动敞口」，金额取绝对值展示，方向写在副行 */
      const amtTxt = c.kind === 'mix'
        ? '$' + money(Math.abs(c.amt))
        : (c.amt >= 0 ? '+$' : '-$') + money(Math.abs(c.amt));
      const sub = c.kind === 'mix' ? c.t : ('权重 ' + (c.dw ? pp(c.dw) : '—'));
      return '<div class="citem">' +
        '<span class="tag ' + k.c + '">' + k.t + '</span>' +
        '<span class="cn">' + c.cn + '<s>' + (c.kind === 'mix' ? '互换 ↔ 直接' : c.t) + '</s></span>' +
        '<span class="num ' + (c.kind === 'mix' ? 'neutral' : cls(c.amt)) + '"><b>' + amtTxt + '</b>' +
        '<s>' + sub + '</s></span>' +
        '</div>';
    }).join('');
  }
  document.getElementById('chgPill').textContent = M.prevDate + ' → ' + M.latest;

  /* ---------- 历史日志 ---------- */
  const logs = D.changeLog.slice().reverse();
  document.getElementById('logList').innerHTML = logs.map(l => {
    const shown = l.items.slice(0, 7);
    const rest = l.items.length - shown.length;
    return '<div class="logrow">' +
      '<div class="dt">' + l.d + '<s>vs ' + l.prev + '</s></div>' +
      '<div class="chips">' + shown.map(i => {
        const k = KIND[i.kind] || { t: i.kind };
        const c = i.kind === 'new' || i.kind === 'up' ? 'u'
          : i.kind === 'out' || i.kind === 'dn' ? 'd' : 'n';
        const arrow = i.kind === 'new' ? '＋' : i.kind === 'out' ? '－'
          : i.kind === 'up' ? '↑' : i.kind === 'dn' ? '↓' : '⇄';
        const amt = i.kind === 'mix'
          ? '$' + money(Math.abs(i.amt))
          : (i.amt >= 0 ? '+$' : '-$') + money(Math.abs(i.amt));
        return '<span class="chipx ' + c + '" title="' + i.cn + ' · ' + k.t +
          '\n' + (i.n || '') +
          '\n股数变化 ' + num(i.dsh) + ' · 金额 ' + amt +
          '\n权重 ' + pp(i.dw) + ' · 主动偏离 ' + (i.rel == null ? '—' : i.rel + 'pp') + '">' +
          '<b>' + i.cn + '</b><span class="ar">' + arrow + '</span>' + amt + '</span>';
      }).join('') +
      (rest > 0 ? '<span class="chipx"><span class="more">+' + rest + ' 项</span></span>' : '') +
      '</div></div>';
  }).join('');

  document.getElementById('logPill').textContent =
    logs.length + ' 个交易日有实质变动 / 共 ' + (M.days - 1) + ' 日';

  /* ---------- 页脚 ---------- */
  document.getElementById('fDate').textContent = M.latest;
  document.getElementById('fFile').textContent = M.fileDate;
  document.getElementById('fFetch').textContent = fLocal + '（北京时间）';
})();
