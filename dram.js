/* DRAM 持仓监控 · 渲染逻辑 */
(function () {
  const D = window.DRAM_DATA;
  if (!D) {
    document.body.insertAdjacentHTML('afterbegin',
      '<div style="padding:40px;text-align:center;color:#f0a54a">数据文件 dram-data.js 未加载</div>');
    return;
  }

  const M = D.meta;
  const CO = Object.fromEntries(D.companies.map(c => [c.key, c]));

  /* ---------- 工具 ---------- */
  const pct = (v, d = 2) => (v == null ? '—' : (v > 0 && d >= 0 ? '' : '') + (+v).toFixed(d) + '%');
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
    '<span class="chip">区间 <b>' + M.days + '</b> 个持仓日（' + M.first.slice(5) + ' 起）</span>',
    '<span class="chip freshtime" title="本页数据的抓取时间（北京时间）">数据更新 <b>' + fLocal + '</b></span>'
  ].join('');

  /* ---------- KPI ---------- */
  /* 估值口径提前取出：NAV 与溢价折价以官网为准，KPI 与图表共用 */
  const VAL = D.valuation || null;
  const OFF = (VAL && VAL.official) || null;
  const navNow = (OFF && Number.isFinite(OFF.nav)) ? OFF.nav : (M.netAssets / M.shares);
  const premNow = (OFF && Number.isFinite(OFF.premiumPct))
    ? OFF.premiumPct
    : ((D.price && D.price.meta && Number.isFinite(D.price.meta.premium)) ? D.price.meta.premium * 100 : null);

  const H = D.snapshot.holdings;
  const top3 = H.slice(0, 3);
  const top3sum = top3.reduce((a, h) => a + h.expo, 0);
  const naChg = (M.netAssets / M.prevNetAssets - 1) * 100;
  const shChg = (M.shares / M.prevShares - 1) * 100;
  const expoTotal = H.reduce((a, h) => a + h.expo, 0);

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
        : '市价 $' + (OFF && OFF.marketPrice ? OFF.marketPrice.toFixed(2) : ((D.price || {}).meta || {}).dramLast)
          + ' vs NAV $' + navNow.toFixed(2)
    },
    {
      lab: '基金净值规模',
      /* 净资产与 NAV 同源，持仓文件里的 net_assets 同样滞后一天，
         直接用会让「较上期」算出 -1.56% 这种错值（实际当日是涨的）。 */
      val: '$' + (((OFF && Number.isFinite(OFF.netAssets)) ? OFF.netAssets : M.netAssets) / 1e9).toFixed(2) + 'B',
      note: (OFF && Number.isFinite(OFF.netAssets))
        ? '官网口径 · ' + OFF.rateDate.slice(5) + ' 当日 '
          + (OFF.navChangePct >= 0 ? '+' : '') + OFF.navChangePct + '%'
        : '上期 $' + (M.prevNetAssets / 1e9).toFixed(2) + 'B'
    },
    {
      lab: '基金份额',
      val: (((OFF && Number.isFinite(OFF.shares)) ? OFF.shares : M.shares) / 1e6).toFixed(2) + 'M',
      note: '上期 ' + (M.prevShares / 1e6).toFixed(2) + 'M',
      delta: shChg
    },
    {
      lab: '记忆体股票敞口',
      val: pct(expoTotal),
      note: H.length + ' 家公司 · 剩余为现金及抵押品'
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
      note: D.changes.length ? D.changes.slice(0, 2).map(c => c.cn).join('、') +
        (D.changes.length > 2 ? ' 等' : '') : '股数变动均在取整误差内'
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
  const gridBase = { left: 46, right: 20, top: 54, bottom: 34 };
  const ttBase = {
    backgroundColor: 'rgba(13,18,27,.96)', borderColor: '#2a3546', borderWidth: 1,
    textStyle: { color: '#e7ecf5', fontSize: 11.5 }, padding: [9, 12],
    extraCssText: 'border-radius:9px;box-shadow:0 10px 30px rgba(0,0,0,.5)'
  };
  const axLabel = { color: '#616d82', fontSize: 10.5 };
  const splitLine = { lineStyle: { color: 'rgba(31,40,54,.75)' } };
  const xDates = D.dates.map(d => d.slice(5));

  /* ---------- 图 0：股价 vs SOXX / 相对强弱 / 回撤 / 份额 ---------- */
  /* 数据缺失时只降级本面板，不抛错中断后面的图表 */
  const PX = D.price;
  const pxOK = !!(PX && PX.dates && PX.dates.length > 1
    && PX.dram.length === PX.dates.length && PX.soxx.length === PX.dates.length);
  const NAV = (D.nav || []).slice();
  const SH = (D.shares || []).slice();
  const shOK = SH.length === D.dates.length && SH.length > 1;

  /* 估值序列（官方 NAV / 同交易日市价 / 溢价折价），已由 sync-dram.mjs 做 T-1 对齐 */
  const valOK = !!(VAL && Array.isArray(VAL.dates) && VAL.dates.length > 1
    && Array.isArray(VAL.nav) && VAL.nav.length === VAL.dates.length);
  const valLabels = valOK ? VAL.dates.map(d => d.slice(5)) : [];

  const navOK = pxOK || shOK || valOK;
  if (!navOK) {
    const box = document.getElementById('navChart');
    if (box) box.innerHTML = '<div style="padding:44px;text-align:center;color:#616d82;font-size:12.5px">' +
      '股价序列缺失，请先运行 fetch-px.mjs 再运行 sync-dram.mjs</div>';
    const seg = document.getElementById('navSeg');
    if (seg) seg.style.display = 'none';
  }

  /* 三套日期轴：股价类用行情交易日（最长），净值/溢价用持仓披露日，份额同上 */
  const pxLabels = pxOK ? PX.dates.map(d => d.slice(5)) : [];
  const shLabels = D.dates.map(d => d.slice(5));

  const relDram = pxOK ? PX.dram.map(v => +(v / PX.dram[0] * 100).toFixed(2)) : [];
  const relSoxx = pxOK ? PX.soxx.map(v => +(v / PX.soxx[0] * 100).toFixed(2)) : [];
  const ddOf = (arr) => {
    let pk = arr[0] || 1;
    return arr.map(v => { pk = Math.max(pk, v); return +((v / pk - 1) * 100).toFixed(3); });
  };
  const DDdram = pxOK ? ddOf(PX.dram) : [];
  const DDsoxx = pxOK ? ddOf(PX.soxx) : [];
  const mddDram = pxOK ? Math.min.apply(null, DDdram) : 0;
  const mddSoxx = pxOK ? Math.min.apply(null, DDsoxx) : 0;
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
      : span > 9 ? 2 : span > 4 ? 1 : span > 1.5 ? 0.5 : 0.2;
    const axis = {
      type: 'value',
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: splitLine,
      axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(step < 1 ? 1 : 0) }),
      min: +(Math.floor(lo / step) * step).toFixed(4),
      max: +(Math.ceil(hi / step) * step).toFixed(4),
      interval: step
    };
    return Object.assign(axis, extra || {});
  }

  const C_DRAM = '#e3b85f', C_SOXX = '#5b9dff';
  /* 净值面板专用：NAV 用金色（主口径），同交易日市价用蓝色虚线对照 */
  const C_NAV = '#e3b85f', C_PX = '#5b9dff';
  /* 注意：不要叫 pct——文件顶部已有一个 pct(v,d) 用来格式化「已是百分数」的值，
     这里要格式化的是比例（0.7709 -> +77.09%），语义不同，必须区分命名。 */
  const pctRatio = (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(2) + '%';

  function navOption() {
    const k = navMode.k;
    const isSh = k === 'sh';
    const isVal = (k === 'nav');
    const labels = isSh ? shLabels : isVal ? valLabels : pxLabels;
    const dts = isSh ? D.dates : isVal ? VAL.dates : (pxOK ? PX.dates : D.dates);
    const multi = (k === 'px' || k === 'rel' || k === 'nav');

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
      /* 双轴：DRAM 左轴（几十美元）、SOXX 右轴（几百美元），量级差十倍必须分轴 */
      yAxis = [
        niceAxis(PX.dram),
        niceAxis(PX.soxx, { position: 'right', splitLine: { show: false } })
      ];
      series = [
        {
          name: 'DRAM', type: 'line', yAxisIndex: 0, data: PX.dram,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 2.1, color: C_DRAM }, itemStyle: { color: C_DRAM },
          areaStyle: { color: grad(C_DRAM) }
        },
        {
          name: 'SOXX', type: 'line', yAxisIndex: 1, data: PX.soxx,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 1.6, color: C_SOXX, type: [5, 4] }, itemStyle: { color: C_SOXX }
        }
      ];
    } else if (k === 'rel') {
      /* 归一化到上市首日 = 100，直观看出相对强弱 */
      yAxis = niceAxis(relDram.concat(relSoxx));
      series = [
        {
          name: 'DRAM', type: 'line', data: relDram,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 2.1, color: C_DRAM }, itemStyle: { color: C_DRAM },
          areaStyle: { color: grad(C_DRAM) },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(139,150,170,.35)', type: 'dashed', width: 1 },
            label: { show: false },
            data: [{ yAxis: 100 }]
          }
        },
        {
          name: 'SOXX', type: 'line', data: relSoxx,
          smooth: 0.22, showSymbol: false,
          lineStyle: { width: 1.6, color: C_SOXX, type: [5, 4] }, itemStyle: { color: C_SOXX }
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
      const lo = Math.min(mddDram, mddSoxx);
      const step = lo < -40 ? 10 : lo < -12 ? 10 : 5;
      yAxis = {
        type: 'value', axisLine: { show: false }, axisTick: { show: false },
        splitLine: splitLine,
        axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(0) + '%' }),
        min: +(Math.floor(lo / step) * step).toFixed(1), max: 0, interval: step
      };
      series = [
        {
          name: 'DRAM 回撤', type: 'line', data: DDdram,
          smooth: 0.15, showSymbol: false,
          lineStyle: { width: 1.9, color: '#25c98a' }, itemStyle: { color: '#25c98a' },
          areaStyle: { color: grad('#25c98a') },
          markLine: {
            silent: true, symbol: 'none',
            lineStyle: { color: 'rgba(37,201,138,.35)', type: 'dashed', width: 1 },
            label: {
              show: true, position: 'insideStartTop', color: '#25c98a', fontSize: 10.5,
              backgroundColor: 'rgba(13,18,27,.82)', padding: [2, 6], borderRadius: 4,
              formatter: 'DRAM 最大回撤 ' + mddDram.toFixed(2) + '%'
            },
            data: [{ yAxis: +mddDram.toFixed(2) }]
          }
        },
        {
          name: 'SOXX 回撤', type: 'line', data: DDsoxx,
          smooth: 0.15, showSymbol: false,
          lineStyle: { width: 1.4, color: C_SOXX, type: [5, 4] }, itemStyle: { color: C_SOXX }
        }
      ];
    } else {
      yAxis = niceAxis(SH, { axisLabel: Object.assign({}, axLabel, { formatter: v => v.toFixed(0) + 'M' }) });
      series = [{
        name: '基金份额', type: 'line', data: SH,
        smooth: 0.22, showSymbol: false,
        lineStyle: { width: 2, color: '#8b7bf7' }, itemStyle: { color: '#8b7bf7' },
        areaStyle: { color: grad('#8b7bf7') }
      }];
    }

    return {
      animationDuration: 620,
      grid: { left: 50, right: (k === 'px' ? 58 : 22), top: multi ? 34 : 22, bottom: 32 },
      legend: multi ? {
        top: 2, right: k === 'px' ? 58 : 6, itemWidth: 9, itemHeight: 9, itemGap: 14,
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
            body += tipLine('DRAM 收盘', '$' + PX.dram[i].toFixed(2), C_DRAM);
            body += tipLine('SOXX 收盘', '$' + PX.soxx[i].toFixed(2), C_SOXX);
            if (i) {
              body += tipLine('DRAM 较前日', pct(PX.dram[i] / PX.dram[i - 1] - 1), '#9aa5b8');
            }
            body += tipLine('DRAM 相对首日', pct(PX.dram[i] / PX.dram[0] - 1), '#9aa5b8');
            body += tipLine('SOXX 相对首日', pct(PX.soxx[i] / PX.soxx[0] - 1), '#9aa5b8');
            const ex = (PX.dram[i] / PX.dram[0]) - (PX.soxx[i] / PX.soxx[0]);
            body += tipLine('超额', (ex >= 0 ? '+' : '') + (ex * 100).toFixed(2) + 'pp',
              ex >= 0 ? C_DRAM : '#25c98a');
          } else if (k === 'rel') {
            body += tipLine('DRAM 指数', relDram[i].toFixed(1), C_DRAM);
            body += tipLine('SOXX 指数', relSoxx[i].toFixed(1), C_SOXX);
            const ex = (relDram[i] - relSoxx[i]);
            body += tipLine('超额', (ex >= 0 ? '+' : '') + ex.toFixed(1) + 'pt', ex >= 0 ? C_DRAM : '#25c98a');
          } else if (k === 'nav') {
            body += tipLine('单位净值 NAV', '$' + VAL.nav[i].toFixed(2), C_NAV);
            if (VAL.px[i] != null) body += tipLine('收盘市价', '$' + VAL.px[i].toFixed(2), C_PX);
            if (VAL.prem[i] != null) {
              body += tipLine(VAL.prem[i] >= 0 ? '溢价' : '折价',
                (VAL.prem[i] >= 0 ? '+' : '') + VAL.prem[i].toFixed(2) + '%',
                VAL.prem[i] >= 0 ? '#e85d5a' : '#25c98a');
            }
            if (i) body += tipLine('NAV 较前日', pct(VAL.nav[i] / VAL.nav[i - 1] - 1), '#9aa5b8');
            body += tipLine('NAV 相对首日', pct(VAL.nav[i] / VAL.nav[0] - 1), '#9aa5b8');
          } else if (k === 'dd') {
            body += tipLine('DRAM 回撤', DDdram[i].toFixed(2) + '%', '#25c98a');
            body += tipLine('SOXX 回撤', DDsoxx[i].toFixed(2) + '%', C_SOXX);
            body += tipLine('DRAM 收盘', '$' + PX.dram[i].toFixed(2), '#9aa5b8');
          } else {
            body += tipLine('基金份额', SH[i].toFixed(2) + 'M', '#8b7bf7');
            body += tipLine('净资产', '$' + (D.netAssets[i]).toFixed(2) + 'B', '#9aa5b8');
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
    let v;
    if (k === 'px' || k === 'rel') {
      v = (k === 'px'
        ? 'DRAM ' + pctRatio(PX.meta.retDram) + ' · SOXX ' + pctRatio(PX.meta.retSoxx)
        : '区间相对强弱')
        + ' · 超额 ' + (PX.meta.excess >= 0 ? '+' : '') + (PX.meta.excess * 100).toFixed(2) + 'pp';
    } else if (k === 'nav') {
      v = 'NAV ' + pctRatio(VAL.meta.retNav) + ' · 市价 ' + pctRatio(VAL.meta.retPx)
        + ' · 当前' + (VAL.meta.premLast >= 0 ? '溢价 ' : '折价 ')
        + Math.abs(VAL.meta.premLast).toFixed(2) + '%';
    } else if (k === 'dd') {
      v = 'DRAM 最大回撤 ' + mddDram.toFixed(2) + '% · SOXX ' + mddSoxx.toFixed(2) + '%';
    } else {
      v = '份额 ' + pctRatio(shRet);
    }
    document.getElementById('navPill').textContent = v;
  }
  if (navOK) navPill();

  /* 市价相对 NAV 的溢价/折价，填进面板脚注。优先用官网口径（同一交易日）。 */
  {
    const el = document.getElementById('pxPrem');
    if (el) {
      const p = (VAL && VAL.official && Number.isFinite(VAL.official.premiumPct))
        ? VAL.official.premiumPct / 100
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

  /* ---------- 图 1：前六大标的权重走势 ---------- */
  /* 「标的」= 同一家公司的直接持股 + 总收益互换（官方 All Holdings 逐行权重加总），
     与官网列示的持仓权重同口径；现金 / 国债 / 货币基金不计入——否则 Cash & Other 的
     ≈-50% 会把坐标轴压扁，也看不出标的之间的相对变化。 */
  const top6 = H.slice(0, 6).map(h => h.key);
  const wtChart = echarts.init(document.getElementById('wtChart'));
  const wtScale = { mode: (location.hash === '#log' ? 'log' : 'linear') };
  const wtPeak = Math.max.apply(null, top6.map(k => Math.max.apply(null, [0].concat(D.expo[k] || []))));
  const wtMax = Math.max(5, Math.ceil((wtPeak + 1) / 5) * 5);
  const tkOf = k => (CO[k].tk && CO[k].tk !== k ? ' ' + CO[k].tk : '');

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

  window.addEventListener('resize', () => { wtChart.resize(); });

  /* ---------- 股票持仓（官方 All Holdings 逐行照录） ---------- */
  /* 数据源＝roundhillinvestments.com/etf/dram → Top Holdings → View All（同一份 RU_Holdings）。
     25 行包含：直接持股、总收益互换、货币基金、美国短期国债与外币现金。
     这里的权重是**单行**权重、不做公司合并，与官网列示完全一致。 */
  const ROWS = D.snapshot.rows;
  const CASH_CN = [
    [/First American Government/i, 'First American 政府债务基金'],
    [/United States Treasury Bill/i, '美国短期国债'],
    [/CHINESE YUAN/i, '人民币'],
    [/NEW TAIWAN DOLLAR/i, '新台币'],
    [/SOUTH KOREA WON/i, '韩元'],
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
  /* 股数：股票是整数，货基/外币是小数，大数取整避免「3,173,893,376.76」这种噪声 */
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
      '现金/国债/外币 ' + nOf('cash') + ' 项 ' + pct(sumOf('cash')) + '，三者相加约 100%。' +
      '价格为本币（韩元/台币/日元/美元），市值统一为美元；' +
      '「现金及其他」的负值是买入 T-Bill 与货币基金后的应收应付轧差，与国债、货基合并看接近 0。';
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
    new: { t: '新增', c: 'new' }, out: { t: '清仓', c: 'out' },
    up: { t: '加仓', c: 'up' }, dn: { t: '减仓', c: 'dn' }
  };
  const chgBox = document.getElementById('chgList');
  if (!D.changes.length) {
    chgBox.innerHTML = '<div class="empty-tip">本持仓日无实质调仓<br>' +
      '<span style="font-size:11.5px">所有持仓股数变动均在整股取整误差内，权重变化来自价格漂移</span></div>';
  } else {
    chgBox.innerHTML = D.changes.map(c => {
      const k = KIND[c.kind];
      // 主数值用交易金额，方向与加减仓一致；权重变化受价格影响，降为副行避免方向矛盾
      const amtTxt = (c.amt >= 0 ? '+$' : '-$') + money(Math.abs(c.amt));
      return '<div class="citem">' +
        '<span class="tag ' + k.c + '">' + k.t + '</span>' +
        '<span class="cn">' + c.cn + '<s>' + c.t + '</s></span>' +
        '<span class="num ' + cls(c.amt) + '"><b>' + amtTxt + '</b>' +
        '<s>权重 ' + (c.dw ? pp(c.dw) : '—') + '</s></span>' +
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
        const k = KIND[i.kind];
        const c = i.kind === 'new' || i.kind === 'up' ? 'u' : i.kind === 'out' || i.kind === 'dn' ? 'd' : '';
        const arrow = i.kind === 'new' ? '＋' : i.kind === 'out' ? '－' : i.kind === 'up' ? '↑' : '↓';
        const amt = (i.amt >= 0 ? '+$' : '-$') + money(Math.abs(i.amt));
        return '<span class="chipx ' + c + '" title="' + i.n +
          '\n股数变化 ' + num(i.dsh) + ' · 交易金额 ' + amt +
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
