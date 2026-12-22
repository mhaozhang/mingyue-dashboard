/* 明月行情与策略 · 顶部主导航 + 行情 / 策略广场 / 情绪周期 渲染
 * 数据来源：window.MKT（同花顺金融数据 API，由 fetch-market.mjs 生成）
 * 红涨绿跌符合中国区惯例；全部为行情展示，不构成投资建议。
 */
(function () {
  const M = window.MKT;
  if (!M) return;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n2 = (v) => typeof v === 'number' ? v.toFixed(2) : '—';
  const amt = (v) => {
    if (typeof v !== 'number') return '—';
    if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(2) + '万亿';
    if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(1) + '亿';
    if (Math.abs(v) >= 1e4) return (v / 1e4).toFixed(1) + '万';
    return v.toFixed(0);
  };
  const pcls = (v) => v > 0 ? 'up' : (v < 0 ? 'down' : 'neutral');
  const psign = (v) => (v > 0 ? '+' : '') + n2(v) + '%';
  const pcell = (v) => v == null ? '—' : `<span class="${pcls(v)}">${psign(v)}</span>`;

  /* ---------------- 顶部主导航 ---------------- */
  function switchMain(k) {
    $$('#mainTabs .mtab').forEach(b => b.classList.toggle('on', b.dataset.main === k));
    $$('.pane').forEach(p => { p.hidden = p.id !== 'pane-' + k; });
    if (k === 'hot') setTimeout(drawHotChart, 30);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('#mainTabs').addEventListener('click', e => {
    const b = e.target.closest('.mtab');
    if (b) switchMain(b.dataset.main);
  });

  /* ---------------- 行情 ---------------- */
  const B = M.breadth || {};
  const ind = (M.industry || []).slice().sort((a, b) => b.pct - a.pct);
  const con = (M.concept || []).slice().sort((a, b) => b.pct - a.pct);
  $('#mktAt').textContent = '截至 ' + M.at;
  $('#mktStatus').textContent = `${M.idx.length} 指数 · ${ind.length} 行业 · ${con.length} 概念 · ${B.total || 0} 只A股`;
  $('#mktOverview').innerHTML = [
    ['上涨', B.up, '只', 'up', '红盘率 ' + n2(B.upPct) + '%'],
    ['下跌', B.down, '只', 'down', '全市场 ' + (B.total || 0) + ' 只'],
    ['平盘', B.flat, '只', '', '沪深京 A 股'],
    ['涨幅≥9.8%', B.upLimit, '只', 'up', '含 20cm / 30cm 标的'],
    ['跌幅≤9.8%', B.dnLimit, '只', 'down', '含 20cm / 30cm 标的'],
    ['两市成交', amt(B.amount), '元', '', '全市场成交额合计'],
    ['最强行业', ind.length ? ind[0].name : '—', '', 'up', ind.length ? psign(ind[0].pct) : ''],
    ['最弱行业', ind.length ? ind[ind.length - 1].name : '—', '', 'down', ind.length ? psign(ind[ind.length - 1].pct) : '']
  ].map(([l, v, u, c, s]) => `<div class="ov-card"><div class="l">${esc(l)}</div><div class="v ${c}">${esc(v)}${u ? '<span style="font-size:12px;margin-left:3px;color:var(--sub)">' + esc(u) + '</span>' : ''}</div><div class="s">${esc(s)}</div></div>`).join('');

  $('#mktIndex').innerHTML = (M.idx || []).map(x => `<div class="idx-card">
    <div><span class="nm">${esc(x.name)}</span><span class="cd">${esc(x.code)}</span></div>
    <div class="pr ${pcls(x.pct)}">${n2(x.last)}</div>
    <div class="ch ${pcls(x.pct)}">${x.chg > 0 ? '+' : ''}${n2(x.chg)} · ${psign(x.pct)}</div>
    <div class="ex">成交 ${amt(x.amount)} · 高 ${n2(x.high)} / 低 ${n2(x.low)}</div>
  </div>`).join('');

  function boardRows(list, tbl, sumEl) {
    const top = list.slice(0, 18), bot = list.slice(-8).reverse();
    const rows = top.concat(bot);
    $(tbl).innerHTML = '<thead><tr><th>板块</th><th>最新</th><th>涨跌幅</th><th>成交额</th></tr></thead><tbody>' +
      rows.map(x => `<tr><td>${esc(x.name)}<span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${n2(x.last)}</td><td>${pcell(x.pct)}</td><td>${amt(x.amount)}</td></tr>`).join('') + '</tbody>';
    $(sumEl).textContent = `共 ${list.length} 个 · 领涨 ${top[0] ? top[0].name : '—'} / 领跌 ${list.length ? list[list.length - 1].name : '—'}`;
  }
  boardRows(ind, '#mktIndTbl', '#mktIndSum');
  boardRows(con, '#mktConTbl', '#mktConSum');

  const tot = B.total || 1;
  $('#mktBreadthSum').textContent = `红盘率 ${n2(B.upPct)}% · 成交 ${amt(B.amount)}`;
  $('#mktBreadth').innerHTML = `<div class="bd-bar">
      <i class="bd-up" style="width:${(B.up / tot * 100).toFixed(1)}%"></i>
      <i class="bd-flat" style="width:${(B.flat / tot * 100).toFixed(1)}%"></i>
      <i class="bd-down" style="width:${(B.down / tot * 100).toFixed(1)}%"></i>
    </div>
    <div class="bd-legend">
      <span>上涨<b class="up">${B.up}</b></span><span>平盘<b>${B.flat}</b></span>
      <span>下跌<b class="down">${B.down}</b></span>
      <span>涨幅≥9.8%<b class="up">${B.upLimit}</b></span>
      <span>跌幅≤9.8%<b class="down">${B.dnLimit}</b></span>
      <span>两市成交<b>${amt(B.amount)}</b></span>
    </div>`;

  /* ---------------- 策略广场 ---------------- */
  let stTab = 'consensus', stFilter = 'all', stQ = '';
  const S = M.strategy || {};
  function renderStrategy() {
    let rows = [], head = '', title = '', note = '';
    if (stTab === 'consensus') {
      title = '经理共识榜';
      note = `基于 ${M.fundCount || 0} 只主动权益基金定期披露重仓汇总，非实时持仓`;
      head = '<tr><th>标的</th><th>持有基金</th><th>平均仓位</th><th>新进 / 加 / 减</th><th>共识评分</th><th>信号</th><th>今日</th></tr>';
      rows = (S.consensus || []).filter(x => {
        if (stFilter === 'ge3' && x.funds < 3) return false;
        if (stFilter === 'add' && x.add <= 0) return false;
        if (stQ && !(x.name + x.code + (x.fundNames || []).join('')).toLowerCase().includes(stQ)) return false;
        return true;
      }).map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${x.funds} 家</td><td>${n2(x.avgRatio)}%</td>
        <td>0 / <span class="up">${x.add}</span> / <span class="down">${x.cut}</span></td>
        <td><b>${x.score}</b></td>
        <td><span class="tag ${x.score >= 45 ? 'red' : 'gold'}">${x.score >= 45 ? '强共识·重点跟踪' : (x.score >= 28 ? '共识形成·可分批' : '弱共识·观察')}</span></td>
        <td>${pcell(x.pct)}</td></tr>`);
    } else if (stTab === 'hot') {
      title = '同花顺热股榜'; note = '24 小时级别人气榜 · 行情为当日快照';
      head = '<tr><th>排名</th><th>标的</th><th>热度</th><th>排名变化</th><th>最新价</th><th>今日</th></tr>';
      rows = (S.hot || []).filter(x => !stQ || (x.name + x.code).toLowerCase().includes(stQ))
        .map(x => `<tr><td><b>#${x.rank}</b></td><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
          <td>${Number(x.heat || 0).toLocaleString()}</td><td>${x.rank_trend === 'up' ? '<span class="up">↑ ' + x.rank_change + '</span>' : (x.rank_trend === 'down' ? '<span class="down">↓ ' + x.rank_change + '</span>' : '—')}</td>
          <td>${n2(x.last)}</td><td>${pcell(x.pct)}</td></tr>`);
    } else {
      title = '龙虎榜 · 席位策略'; note = '交易日 ' + (S.dtDate || '—') + ' · 机构与游资净买入';
      head = '<tr><th>标的</th><th>涨跌幅</th><th>净买入</th><th>净买占比</th><th>机构净买</th><th>游资净买</th><th>相关概念</th></tr>';
      rows = (S.dragon || []).filter(x => !stQ || (x.name + x.code + (x.concepts || []).join('')).toLowerCase().includes(stQ))
        .map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
          <td>${pcell(x.pct)}</td>
          <td class="${pcls(x.net)}">${x.net > 0 ? '+' : ''}${amt(x.net)}</td>
          <td>${typeof x.rate === 'number' ? (x.rate * 100).toFixed(2) + '%' : '—'}</td>
          <td class="${pcls(x.orgNet)}">${typeof x.orgNet === 'number' ? (x.orgNet > 0 ? '+' : '') + amt(x.orgNet) : '—'}</td>
          <td class="${pcls(x.hotNet)}">${typeof x.hotNet === 'number' ? (x.hotNet > 0 ? '+' : '') + amt(x.hotNet) : '—'}</td>
          <td>${(x.concepts || []).map(c => `<span class="tag">${esc(c)}</span>`).join('')}</td></tr>`);
    }
    $('#stTitle').textContent = title;
    $('#stNote').textContent = note;
    $('#stRows').textContent = `${rows.length} 条`;
    $('#stTbl').innerHTML = '<thead>' + head + '</thead><tbody>' + rows.join('') + '</tbody>';
    $('#stFilter').style.display = stTab === 'consensus' ? 'flex' : 'none';
    $('#stSum').textContent = `${(S.consensus || []).length} 共识 · ${(S.hot || []).length} 热股 · ${(S.dragon || []).length} 龙虎榜`;
  }
  $('#stSubtabs').addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    stTab = b.dataset.st;
    $$('#stSubtabs .stab').forEach(x => x.classList.toggle('on', x === b));
    renderStrategy();
  });
  $('#stFilter').addEventListener('click', e => {
    const b = e.target.closest('.fbtn'); if (!b) return;
    stFilter = b.dataset.f;
    $$('#stFilter .fbtn').forEach(x => x.classList.toggle('on', x === b));
    renderStrategy();
  });
  $('#stQ').addEventListener('input', e => { stQ = e.target.value.trim().toLowerCase(); renderStrategy(); });
  renderStrategy();

  /* ---------------- 情绪周期 ---------------- */
  const H = M.hot || {}, ST = H.stats || {};
  const upPool = H.up || [], brkPool = H.brk || [], dnPool = H.down || [], ladder = H.ladder || [];
  const maxBoard = upPool.reduce((m, x) => Math.max(m, x.continue_day_cnt || 1), 0);
  const connBoard = upPool.filter(x => (x.continue_day_cnt || 1) >= 2).length;
  $('#hotAt').textContent = ST.trade_date ? '交易日 ' + ST.trade_date : '截至 ' + M.at;
  $('#hotStatus').textContent = `涨停 ${upPool.length} · 炸板 ${brkPool.length} · 跌停 ${dnPool.length}`;
  $('#hotKpis').innerHTML = [
    ['涨停', ST.limit_up_stock_count != null ? ST.limit_up_stock_count : upPool.length, '家', 'up', '触及涨停 ' + (ST.touched_limit_up_stock_count || '—')],
    ['炸板', ST.open_stock_count != null ? ST.open_stock_count : brkPool.length, '只', '', '涨停打开家数'],
    ['封板率', typeof ST.seal_rate === 'number' ? (ST.seal_rate * 100).toFixed(1) + '%' : '—', '', ST.seal_rate >= 0.6 ? 'up' : 'down', '封住 / 触及涨停'],
    ['最高连板', maxBoard, '板', 'up', '涨停池最高'],
    ['跌停', dnPool.length, '家', 'down', '跌停池'],
    ['连板股', connBoard, '只', 'up', '2 板及以上']
  ].map(([l, v, u, c, s]) => `<div class="ov-card"><div class="l">${esc(l)}</div><div class="v ${c}">${esc(v)}${u ? '<span style="font-size:12px;margin-left:3px;color:var(--sub)">' + esc(u) + '</span>' : ''}</div><div class="s">${esc(s)}</div></div>`).join('');

  $('#hotThemeSum').textContent = `${(H.themes || []).length} 个活跃题材`;
  $('#hotThemeTbl').innerHTML = '<thead><tr><th>题材 / 涨停原因</th><th>涨停数</th><th>封单额</th><th>最高连板</th></tr></thead><tbody>' +
    (H.themes || []).map(x => `<tr><td><span class="tag gold">${esc(x.name)}</span></td>
      <td class="up"><b>${x.count}</b></td><td>${amt(x.seal)}</td><td>${x.maxBoard} 板</td></tr>`).join('') + '</tbody>';

  let hotChart = null;
  function drawHotChart() {
    if (!ladder.length || !window.echarts) return;
    const el = $('#hotChart');
    if (!el || el.offsetHeight === 0) return;
    if (hotChart) { hotChart.resize(); return; }
    hotChart = echarts.init(el);
    const dates = ladder.map(x => x.date.slice(5));
    const totals = ladder.map(x => {
      const b = x.boards || {};
      return Object.values(b).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0);
    });
    const conns = ladder.map(x => {
      const b = x.boards || {};
      return Object.keys(b).filter(k => /two|three|four|five|six/i.test(k))
        .reduce((s, k) => s + (Array.isArray(b[k]) ? b[k].length : 0), 0);
    });
    hotChart.setOption({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#161e2b', borderColor: '#2a3546', textStyle: { color: '#e7ecf5' } },
      legend: { data: ['涨停梯队', '连板股'], textStyle: { color: '#9aa5b8' }, right: 8, top: 0 },
      grid: { left: 42, right: 42, top: 34, bottom: 28 },
      xAxis: { type: 'category', data: dates, axisLabel: { color: '#616d82', fontSize: 10 }, axisLine: { lineStyle: { color: '#2a3546' } } },
      yAxis: [
        { type: 'value', splitLine: { lineStyle: { color: '#1f2836' } }, axisLabel: { color: '#616d82', fontSize: 10 } },
        { type: 'value', splitLine: { show: false }, axisLabel: { color: '#616d82', fontSize: 10 } }
      ],
      series: [
        { name: '涨停梯队', type: 'bar', data: totals, itemStyle: { color: 'rgba(255,77,94,.65)', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 16 },
        { name: '连板股', type: 'line', yAxisIndex: 1, data: conns, smooth: true, symbolSize: 4, lineStyle: { color: '#e3b85f', width: 2 }, itemStyle: { color: '#e3b85f' } }
      ]
    });
  }

  function renderHotList(k) {
    const pane = $('#hotListPane'), ov = $('#hotOverview');
    if (k === 'overview') { pane.hidden = true; ov.hidden = false; return; }
    ov.hidden = true; pane.hidden = false;
    let title = '', sum = '', head = '', rows = [];
    if (k === 'up') {
      title = '涨停池'; sum = `${upPool.length} 只 · 封单额合计 ${amt(upPool.reduce((s, x) => s + (x.seal_money || 0), 0))}`;
      head = '<tr><th>标的</th><th>最新价</th><th>涨幅</th><th>涨停时间</th><th>连板</th><th>封单额</th><th>开板次数</th><th>涨停原因</th></tr>';
      rows = upPool.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.limit_up_time || '—')}</td>
        <td><span class="tag ${(x.continue_day_cnt || 1) >= 2 ? 'red' : ''}">${esc(x.continue_day_text || '首板')}</span></td>
        <td>${amt(x.seal_money)}</td><td>${x.open_times || 0}</td><td>${(x.limit_up_reason || '').split('+').map(t => `<span class="tag">${esc(t)}</span>`).join('')}</td></tr>`);
    } else if (k === 'brk') {
      title = '涨停炸板池'; sum = `${brkPool.length} 只`;
      head = '<tr><th>标的</th><th>最新价</th><th>涨幅</th><th>首次封板</th><th>最后封板</th><th>开板次数</th><th>换手率</th><th>成交额</th></tr>';
      rows = brkPool.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.first_seal_time || '—')}</td>
        <td>${esc(x.last_seal_time || '—')}</td><td>${x.open_times || 0}</td><td>${n2(x.turnover_ratio_pct)}%</td><td>${amt(x.turnover)}</td></tr>`);
    } else if (k === 'down') {
      title = '跌停池'; sum = `${dnPool.length} 只`;
      head = '<tr><th>标的</th><th>最新价</th><th>跌幅</th><th>首次跌停</th><th>最后跌停</th><th>换手率</th></tr>';
      rows = dnPool.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.first_limit_time || '—')}</td>
        <td>${esc(x.last_limit_time || '—')}</td><td>${n2(x.turnover_ratio_pct)}%</td></tr>`);
    } else if (k === 'ladder') {
      title = '连板天梯 · 近 30 个交易日'; sum = `${ladder.length} 个交易日`;
      head = '<tr><th>交易日</th><th>2板</th><th>3板</th><th>4板</th><th>5板+</th></tr>';
      rows = ladder.slice().reverse().map(x => {
        const b = x.boards || {};
        const cell = (keys) => {
          const arr = keys.reduce((a, k) => a.concat(Array.isArray(b[k]) ? b[k] : []), []);
          return arr.length ? arr.slice(0, 8).map(s => `<span class="tag ${arr.length >= 3 ? 'red' : ''}">${esc(s.name)}</span>`).join('') : '<span class="muted">—</span>';
        };
        return `<tr><td><b>${esc(x.date)}</b></td><td>${cell(['two_board'])}</td><td>${cell(['three_board'])}</td>
          <td>${cell(['four_board'])}</td><td>${cell(['five_board', 'six_board'])}</td></tr>`;
      });
    } else {
      title = '龙虎榜 · 席位策略'; sum = `交易日 ${S.dtDate || '—'} · ${(S.dragon || []).length} 只`;
      head = '<tr><th>标的</th><th>涨跌幅</th><th>净买入</th><th>净买占比</th><th>机构净买</th><th>游资净买</th><th>相关概念</th></tr>';
      rows = (S.dragon || []).map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${pcell(x.pct)}</td><td class="${pcls(x.net)}">${x.net > 0 ? '+' : ''}${amt(x.net)}</td>
        <td>${typeof x.rate === 'number' ? (x.rate * 100).toFixed(2) + '%' : '—'}</td>
        <td class="${pcls(x.orgNet)}">${typeof x.orgNet === 'number' ? (x.orgNet > 0 ? '+' : '') + amt(x.orgNet) : '—'}</td>
        <td class="${pcls(x.hotNet)}">${typeof x.hotNet === 'number' ? (x.hotNet > 0 ? '+' : '') + amt(x.hotNet) : '—'}</td>
        <td>${(x.concepts || []).map(c => `<span class="tag">${esc(c)}</span>`).join('')}</td></tr>`);
    }
    $('#hotListTitle').textContent = title;
    $('#hotListSum').textContent = sum;
    $('#hotListTbl').innerHTML = '<thead>' + head + '</thead><tbody>' + rows.join('') + '</tbody>';
  }
  $('#hotSubtabs').addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    $$('#hotSubtabs .stab').forEach(x => x.classList.toggle('on', x === b));
    renderHotList(b.dataset.hot);
  });

  /* app.js 已在可见的 pane-mingyue 内完成图表初始化，此时再切到默认「行情」 */
  switchMain('market');
})();
