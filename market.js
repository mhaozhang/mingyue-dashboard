/* 明月行情与策略 · 顶部主导航 + 行情 / 策略广场 / 情绪周期（总览·竞价·天梯·涨停池·重点监控·龙虎榜·溢价率·龙头追踪）
 * 数据来源：window.MKT（fetch-market.mjs）+ window.LEADER（fetch-leader.mjs）
 * 红涨绿跌符合中国区惯例；全部为行情展示，不构成投资建议。
 */
(function () {
  const M = window.MKT || {};
  const L = window.LEADER || {};
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n2 = (v) => typeof v === 'number' ? v.toFixed(2) : '—';
  const fmtNum = (v, d = 2) => typeof v === 'number' && isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  const amt = (v) => {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e12) return (v / 1e12).toFixed(2) + '万亿';
    if (a >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (a >= 1e4) return (v / 1e4).toFixed(0) + '万';
    return v.toFixed(0);
  };
  const signedAmt = (v) => typeof v !== 'number' ? '—' : (v > 0 ? '+' : '') + amt(v);
  const pcls = (v) => (typeof v === 'number' ? (v > 0 ? 'up' : (v < 0 ? 'down' : '')) : '');
  const psign = (v) => typeof v === 'number' ? (v > 0 ? '+' : '') + n2(v) + '%' : '—';
  const pcell = (v) => v == null ? '—' : `<span class="${pcls(v)}">${psign(v)}</span>`;
  const pct1 = (v) => typeof v === 'number' ? (v * 100).toFixed(1) + '%' : '—';
  const splitTags = (s) => String(s || '').split(/[+＋、，,；;]/).map(x => x.trim()).filter(Boolean);

  function sparkSVG(vals, up) {
    if (!vals || vals.length < 2) return '<svg class="spk" viewBox="0 0 78 26"><path d="M4 13h70" stroke="#2a3546" stroke-width="1" stroke-dasharray="2 3"/></svg>';
    const w = 78, h = 26, pad = 2.5;
    const mn = Math.min(...vals), mx = Math.max(...vals), rng = (mx - mn) || 1;
    const pts = vals.map((v, i) => [pad + i * (w - pad * 2) / (vals.length - 1), pad + (h - pad * 2) * (1 - (v - mn) / rng)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const c = up ? '#ff4d5e' : '#25c98a';
    const area = `${d} L ${pts[pts.length - 1][0].toFixed(1)} ${h} L ${pts[0][0].toFixed(1)} ${h} Z`;
    return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${area}" fill="${c}" fill-opacity=".16"/><path d="${d}" fill="none" stroke="${c}" stroke-width="1.5"/></svg>`;
  }

  /* ---------------- 顶部主导航 ---------------- */
  function switchMain(k) {
    $$('#mainTabs .mtab').forEach(b => b.classList.toggle('on', b.dataset.main === k));
    $$('.pane').forEach(p => { p.hidden = p.id !== 'pane-' + k; });
    if (k === 'hot') setTimeout(() => { if (hotView === 'overview') drawHotChart(); }, 40);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('#mainTabs').addEventListener('click', e => {
    const b = e.target.closest('.mtab');
    if (b) switchMain(b.dataset.main);
  });

  /* ============================================================
   * 行情
   * ============================================================ */
  const B = M.breadth || {};
  const ind = (M.industry || []).slice().sort((a, b) => b.pct - a.pct);
  const con = (M.concept || []).slice().sort((a, b) => b.pct - a.pct);
  const H = M.hot || {};
  const ST = H.stats || {};
  const upPool = H.up || [], brkPool = H.brk || [], dnPool = H.down || [];
  const S = M.strategy || {};

  function drawGauge(cv, val) {
    if (!cv) return;
    const ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    cv.width = 120 * dpr; cv.height = 120 * dpr; cv.style.width = '120px'; cv.style.height = '120px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = 60, cy = 62, r = 47, s = Math.PI * 0.75, e = Math.PI * 2.25;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, s, e); ctx.strokeStyle = '#1f2836'; ctx.lineWidth = 9; ctx.stroke();
    const p = Math.max(0, Math.min(100, val)) / 100;
    if (p > 0.004) {
      ctx.beginPath(); ctx.arc(cx, cy, r, s, s + (e - s) * p);
      ctx.strokeStyle = val >= 65 ? '#ff4d5e' : (val >= 40 ? '#e3b85f' : '#25c98a');
      ctx.lineWidth = 9; ctx.stroke();
    }
  }

  function renderMarket() {
    $('#mktAt').textContent = '截至 ' + (M.at || '—');
    $('#mktStatus').textContent = `${(M.idx || []).length} 指数 · ${ind.length} 行业 · ${con.length} 概念 · ${B.total || 0} 只A股`;
    const tradeDate = ST.trade_date || '';
    const ztCount = ST.limit_up_stock_count != null ? ST.limit_up_stock_count : upPool.length;
    const facts = [
      ['上涨', B.up, 'up', '只', ''],
      ['涨停', ztCount, 'up', '只', tradeDate],
      ['平盘', B.flat, '', '只', ''],
      ['下跌', B.down, 'down', '只', ''],
      ['跌停', dnPool.length, 'down', '只', tradeDate],
      ['红盘率', B.total ? (B.up / B.total * 100).toFixed(2) : '—', 'up', '%', ''],
      ['沪深成交', amt(B.amount), '', '', ''],
      ['沪深300 · 20日年化波动率', M.vol20 != null ? M.vol20.toFixed(2) : '—', '', '%', '截至最近收盘']
    ];
    $('#mktFacts').innerHTML = facts.map(([label, value, color, unit, stamp]) =>
      `<div class="fact"><small>${esc(label)}</small><b class="${color}">${value == null ? '—' : esc(value) + unit}</b>${stamp ? `<small>${esc(stamp)}</small>` : '<small>&nbsp;</small>'}</div>`).join('');
    $('#mktFactsTime').textContent = M.at || '';

    /* 指数卡片墙 */
    const series = M.idxSeries || {};
    const idxDate = (M.idx || []).map(x => series[x.code] && series[x.code].date).filter(Boolean).sort().pop() || '';
    $('#mktIdxDate').textContent = idxDate ? '日线至 ' + idxDate + ' · 20 日走势' : 'A 股主要指数';
    $('#mktIndexGrid').innerHTML = (M.idx || []).map(x => {
      const sr = series[x.code];
      const up = (x.pct || 0) >= 0;
      return `<article class="market-index-card">
        <div class="mic-top"><b>${esc(x.name)}</b><small>${esc(x.code)}</small></div>
        <div class="mic-price ${pcls(x.pct)}">${n2(x.last)}</div>
        <div class="mic-chg ${pcls(x.pct)}">${x.chg > 0 ? '+' : ''}${n2(x.chg)} · ${psign(x.pct)}</div>
        <div class="mic-spark">${sparkSVG(sr ? sr.closes : [], up)}</div>
        <div class="mic-foot">20日走势 · 成交 ${amt(x.amount)}</div>
      </article>`;
    }).join('');

    /* 全球市场 */
    const W = M.world || { groups: [] };
    $('#mktWorldSub').textContent = `${W.total || 0} 个标的 · 涨跌按昨收`;
    const wcard = (it) => {
      const d = it.digits == null ? 2 : it.digits;
      return `<div class="world-card">
        <div class="wc-top"><b>${esc(it.name)}</b><span>${esc(it.id)}</span></div>
        <div class="wc-price ${pcls(it.pct)}">${fmtNum(it.price, d)}</div>
        <div class="wc-chg ${pcls(it.pct)}">${it.chg > 0 ? '+' : ''}${fmtNum(it.chg, d)} · ${psign(it.pct)}</div>
        <div class="wc-foot">${esc(it.note || it.source || '')}${it.stamp ? ' · ' + esc(String(it.stamp).slice(5)) : ''}</div>
      </div>`;
    };
    $('#mktWorld').innerHTML = (W.groups || []).map(g =>
      `<h4 class="world-group-title">${esc(g.name)} · ${g.items.length} 项</h4><div class="world-grid">${g.items.map(wcard).join('')}</div>`).join('')
      || '<div class="empty">暂无全球行情</div>';

    /* 港美个股 */
    const gh = M.ghot || [];
    $('#mktGhotSub').textContent = gh.length ? `${gh.length} 只热门 · 行情快照` : '暂无数据';
    $('#mktGhot').innerHTML = gh.map(x => `<div class="gh-card">
      <div class="gh-n"><b>${esc(x.name)}</b><span>${esc(x.symbol)} · ${esc(x.market)}</span></div>
      <div class="gh-v"><b>${fmtNum(x.price, 2)}</b><em class="${pcls(x.pct)}">${x.chg > 0 ? '+' : ''}${n2(x.chg)} · ${psign(x.pct)}</em></div>
    </div>`).join('') || '<div class="empty">暂无数据</div>';

    /* 市场宽度 */
    const tot = Math.max(B.total || 1, 1);
    const pu = B.up / tot * 100, pd = B.down / tot * 100, pf = B.flat / tot * 100;
    $('#mktBreadthSum').textContent = `共 ${B.total || 0} 只 · 成交 ${amt(B.amount)}`;
    $('#mktBreadth').innerHTML = `
      <div class="bd-bar wide">
        <i class="bd-up" style="width:${pu}%">${pu > 7 ? B.up : ''}</i>
        <i class="bd-flat" style="width:${pf}%">${pf > 7 ? B.flat : ''}</i>
        <i class="bd-down" style="width:${pd}%">${pd > 7 ? B.down : ''}</i>
      </div>
      <div class="bd-nums">
        <div class="stat"><span>上涨</span><b class="up">${B.up || 0} 只</b></div>
        <div class="stat"><span>平盘</span><b>${B.flat || 0} 只</b></div>
        <div class="stat"><span>下跌</span><b class="down">${B.down || 0} 只</b></div>
      </div>`;
    const SEC = M.sectors || { total: 0, up: [], down: [] };
    $('#mktSecSub').textContent = `${SEC.total || 0} 个行业板块`;
    const sup = (SEC.up || [])[0], sdn = (SEC.down || [])[0];
    $('#mktSecDist').innerHTML = [
      ['行业板块数', `${SEC.total || 0} 个`, ''],
      ['最强板块', sup ? `${sup.name} +${n2(sup.pct)}%` : '—', 'up'],
      ['最弱板块', sdn ? `${sdn.name} ${psign(sdn.pct)}` : '—', 'down']
    ].map(([k, v, c]) => `<div class="kv"><span>${k}</span><span><b class="${c}">${esc(v)}</b></span></div>`).join('');

    /* 市场情绪 */
    const mood = B.total ? Math.round(B.up / B.total * 100) : 50;
    drawGauge($('#mktGauge'), mood);
    $('#mktMoodNum').textContent = mood;
    $('#mktMoodNote').innerHTML = mood >= 70
      ? `<b class="up">普涨格局</b>　上涨家数占 ${mood}%<br>情绪偏热，追高需留意分化`
      : mood >= 45
        ? `<b style="color:var(--gold)">多空拉锯</b>　上涨家数占 ${mood}%<br>结构性行情，看板块轮动`
        : `<b class="down">普跌格局</b>　上涨家数占 ${mood}%<br>情绪偏冷，控制仓位`;

    /* 领涨 / 领跌板块 */
    const secRows = (arr) => {
      if (!arr || !arr.length) return '<div class="empty">暂无</div>';
      const mx = Math.max(...arr.map(s => Math.abs(s.pct || 0)), 0.01);
      return arr.map(s => {
        const w = Math.abs(s.pct || 0) / mx * 100;
        const col = (s.pct || 0) >= 0
          ? 'linear-gradient(90deg,rgba(255,77,94,.45),#ff4d5e)'
          : 'linear-gradient(90deg,rgba(37,201,138,.45),#25c98a)';
        return `<div class="sec-row">
          <span class="nm" title="${esc(s.name)}">${esc(s.name)}</span>
          <span class="lead" title="领涨股 ${esc(s.leadName)} ${psign(s.leadPct)}">${esc(s.leadName || '—')}<i class="${pcls(s.leadPct)}">${psign(s.leadPct)}</i></span>
          <span class="sec-bar"><i style="width:${w}%;background:${col}"></i></span>
          <span class="pct ${pcls(s.pct)}">${psign(s.pct)}</span>
        </div>`;
      }).join('');
    };
    $('#mktUpSub').textContent = `涨幅前 ${(SEC.up || []).length} · 含领涨股`;
    $('#mktDownSub').textContent = `跌幅前 ${(SEC.down || []).length} · 含领涨股`;
    $('#mktSecUp').innerHTML = secRows(SEC.up);
    $('#mktSecDown').innerHTML = secRows(SEC.down);

    /* 全部行业 / 概念指数 */
    $('#mktIdxSum').textContent = `${ind.length} 行业 · ${con.length} 概念`;
    const boardRows = (list, tbl, sumEl) => {
      const top = list.slice(0, 18), bot = list.slice(-8).reverse();
      const rows = top.concat(bot);
      $(tbl).innerHTML = '<thead><tr><th>板块</th><th>最新</th><th>涨跌幅</th><th>成交额</th></tr></thead><tbody>' +
        rows.map(x => `<tr><td>${esc(x.name)}<span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
          <td>${n2(x.last)}</td><td>${pcell(x.pct)}</td><td>${amt(x.amount)}</td></tr>`).join('') + '</tbody>';
      $(sumEl).textContent = `${list.length} 个 · 领涨 ${top[0] ? top[0].name : '—'}`;
    };
    boardRows(ind, '#mktIndTbl', '#mktIndSum');
    boardRows(con, '#mktConTbl', '#mktConSum');
  }
  renderMarket();

  /* ============================================================
   * 策略广场
   * ============================================================ */
  let stTab = 'consensus', stFilter = 'all', stQ = '';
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
          <td class="${pcls(x.net)}">${signedAmt(x.net)}</td>
          <td>${typeof x.rate === 'number' ? (x.rate * 100).toFixed(2) + '%' : '—'}</td>
          <td class="${pcls(x.orgNet)}">${signedAmt(x.orgNet)}</td>
          <td class="${pcls(x.hotNet)}">${signedAmt(x.hotNet)}</td>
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

  /* ============================================================
   * 情绪周期
   * ============================================================ */
  const cur = L.current || {};
  const ladderAll = (H.ladder || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);

  $('#hotAt').textContent = ST.trade_date ? '交易日 ' + ST.trade_date : (M.at ? '截至 ' + M.at : '—');
  $('#hotStatus').textContent = `涨停 ${upPool.length} · 炸板 ${brkPool.length} · 跌停 ${dnPool.length}`;

  /* ---------- 总览 ---------- */
  function kpi(label, value, unit, sub, cls) {
    return `<div class="ov-card"><div class="l">${esc(label)}</div><div class="v ${cls || ''}">${esc(value)}${unit ? `<span style="font-size:12px;margin-left:3px;color:var(--sub)">${esc(unit)}</span>` : ''}</div><div class="s">${esc(sub || '')}</div></div>`;
  }
  function renderOverview() {
    const maxBoard = upPool.reduce((m, x) => Math.max(m, x.continue_day_cnt || 1), 0);
    const connBoard = upPool.filter(x => (x.continue_day_cnt || 1) >= 2).length;
    const topStock = upPool.find(x => (x.continue_day_cnt || 1) === maxBoard);
    const promo = (cur.stats && cur.stats.promo) || {};
    const p12 = promo.p12 || null, p23 = promo.p23 || null;
    const sealRate = typeof ST.seal_rate === 'number' ? ST.seal_rate : (cur.stats ? cur.stats.sealRate : null);
    $('#hotKpis').innerHTML = [
      kpi('涨停', upPool.length, '家', `连板 ${connBoard} · 首板 ${upPool.length - connBoard}`, 'up'),
      kpi('炸板', ST.open_stock_count != null ? ST.open_stock_count : brkPool.length, '只', `封板率 ${pct1(sealRate)}`, ''),
      kpi('封板率', sealRate != null ? (sealRate * 100).toFixed(1) + '%' : '—', '', `${ST.touched_limit_up_stock_count || '—'} 只触及涨停`, sealRate >= 0.7 ? 'up' : (sealRate != null && sealRate < 0.6 ? 'down' : '')),
      kpi('最高连板', maxBoard, '板', topStock ? `${topStock.name} ${topStock.continue_day_text || ''}` : '今日无涨停', 'up'),
      kpi('跌停', dnPool.length, '家', dnPool.length > 10 ? '亏钱效应放大' : (dnPool.length ? '情绪偏弱' : '无跌停'), dnPool.length > 10 ? 'down' : ''),
      kpi('连板股', connBoard, '只', upPool.length ? `占涨停 ${(connBoard / upPool.length * 100).toFixed(1)}%` : '', 'up'),
      kpi('1进2', p12 ? `${p12.ok}/${p12.base}` : '—', '', p12 ? `晋级率 ${pct1(p12.rate)}` : '昨日首板样本不足', p12 && p12.rate >= 0.35 ? 'up' : (p12 && p12.rate < 0.2 ? 'down' : '')),
      kpi('2进3', p23 ? `${p23.ok}/${p23.base}` : '—', '', p23 ? `晋级率 ${pct1(p23.rate)}` : '昨日2板样本不足', p23 && p23.rate >= 0.35 ? 'up' : (p23 && p23.rate < 0.2 ? 'down' : ''))
    ].join('');

    /* 题材热度 */
    $('#hotThemeSum').textContent = `${(H.themes || []).length} 个活跃题材`;
    $('#hotThemeTbl').innerHTML = '<thead><tr><th>题材 / 涨停原因</th><th>涨停数</th><th>封单额</th><th>最高连板</th></tr></thead><tbody>' +
      (H.themes || []).map(x => `<tr><td><span class="tag gold">${esc(x.name)}</span></td>
        <td class="up"><b>${x.count}</b></td><td>${amt(x.seal)}</td><td>${x.maxBoard} 板</td></tr>`).join('') + '</tbody>';

    /* 连板梯队 · 今日 */
    const byBoard = new Map();
    for (const x of upPool) {
      const b = x.continue_day_cnt || 1;
      if (!byBoard.has(b)) byBoard.set(b, []);
      byBoard.get(b).push(x);
    }
    const levels = Array.from(byBoard.keys()).sort((a, b) => b - a);
    $('#hotLadderSub2').textContent = `最高 ${maxBoard} 板 · 连板 ${connBoard} 只`;
    $('#hotLadderToday').innerHTML = levels.slice(0, 6).map(b => {
      const arr = byBoard.get(b).slice().sort((a, c) => (c.seal_money || 0) - (a.seal_money || 0));
      const chips = arr.slice(0, 12).map(x => `<span class="lchip" title="${esc(x.limit_up_reason || '')}">${esc(x.name)}<i>${amt(x.seal_money)}</i></span>`).join('');
      return `<div class="ladder-row"><div class="ladder-badge ${b >= 4 ? 'hot' : (b >= 2 ? 'warm' : '')}">${b === 1 ? '首板' : b + ' 板'} · ${arr.length}</div><div class="ladder-items">${chips}${arr.length > 12 ? `<span class="lchip more">还有 ${arr.length - 12} 只</span>` : ''}</div></div>`;
    }).join('') || '<div class="empty">今日无涨停</div>';

    /* 昨日涨停今日表现 */
    const auc = H.auction || {};
    const snaps = auc.snapshots || [];
    const yest = snaps.filter(s => s.status && s.status !== 'broken' && typeof s.todayPct === 'number');
    const eff = document.querySelector('#hotEff');
    if (yest.length) {
      const avg = yest.reduce((s, x) => s + x.todayPct, 0) / yest.length;
      const upR = yest.filter(x => x.todayPct > 0).length / yest.length * 100;
      const again = yest.filter(x => x.todayPct >= 9.8).length;
      $('#hotEffSub').textContent = `${auc.prevDate || '昨日'} 涨停样本 ${yest.length} 只`;
      eff.innerHTML = [
        ['昨日涨停', `${yest.length} 只`, ''],
        ['今日平均涨幅', `${avg > 0 ? '+' : ''}${avg.toFixed(2)}%`, pcls(avg)],
        ['今日上涨占比', `${upR.toFixed(1)}%`, pcls(upR - 50)],
        ['今日再涨停', `${again} 只 · ${(again / yest.length * 100).toFixed(1)}%`, 'up'],
        ['1进2 晋级率', p12 ? pct1(p12.rate) : '—', p12 && p12.rate >= 0.35 ? 'up' : 'down'],
        ['昨日炸板竞价跟踪', `${snaps.filter(s => s.status === 'broken').length} 只`, '']
      ].map(([k, v, c]) => `<div class="kv"><span>${k}</span><span><b class="${c}">${esc(v)}</b></span></div>`).join('');
    } else {
      $('#hotEffSub').textContent = '暂无昨日样本';
      eff.innerHTML = '<div class="empty">暂无昨日涨停/炸板竞价样本</div>';
    }

    /* 风险快照 */
    const abn = H.abnormal || [], ana = H.anomaly || [];
    const severe = abn.filter(x => x.severe).length;
    $('#hotRiskSnap').innerHTML = [
      ['严重异动监控', `${severe} 只`, 'down'],
      ['重点监控', `${abn.length - severe} 只`, ''],
      ['异动解读 · 涨停', `${ana.filter(x => x.tag === '涨停').length} 条`, 'up'],
      ['异动解读 · 跌停', `${ana.filter(x => x.tag === '跌停').length} 条`, 'down'],
      ['跌停家数', `${dnPool.length} 家`, dnPool.length > 10 ? 'down' : ''],
      ['炸板家数', `${ST.open_stock_count != null ? ST.open_stock_count : brkPool.length} 只`, '']
    ].map(([k, v, c]) => `<div class="kv"><span>${k}</span><span><b class="${c}">${v}</b></span></div>`).join('');

    /* 龙头速览 */
    const st = cur.stage || { name: '—', why: '', act: '' };
    const ld = cur.leaders || [];
    $('#hotLeaderSnap').innerHTML = `<div class="ld-snap-state"><b>${esc(st.name || '—')}</b><span>温度 ${cur.temp != null ? cur.temp : '—'} · ${esc(cur.date || '')}</span></div>
      <div class="ld-snap-why">${esc(st.why || '')}</div>
      <div class="chips-wrap" style="margin:8px 0">${ld.map(x => `<span class="lchip">${esc(x.n)} <i>${x.b} 板</i></span>`).join('')}</div>
      <ul class="ld-review-mini">${(cur.review || []).slice(0, 2).map(r => `<li>${esc(r)}</li>`).join('')}</ul>`;
  }

  let hotChart = null;
  function drawHotChart() {
    if (!ladderAll.length || !window.echarts) return;
    const el = $('#hotChart');
    if (!el || !el.offsetHeight) return;
    if (hotChart) { hotChart.resize(); return; }
    hotChart = echarts.init(el);
    const histByDate = new Map((L.history || []).map(x => [x.date, x]));
    const dates = ladderAll.map(x => x.date.slice(5));
    const totals = ladderAll.map(x => Object.values(x.boards || {}).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0));
    const conns = ladderAll.map(x => Object.keys(x.boards || {}).filter(k => /two|three|four|five|six/i.test(k)).reduce((s, k) => s + (Array.isArray(x.boards[k]) ? x.boards[k].length : 0), 0));
    const seals = ladderAll.map(x => {
      const h = histByDate.get(x.date);
      return h && typeof h.sealRate === 'number' ? +(h.sealRate * 100).toFixed(1) : null;
    });
    hotChart.setOption({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#161e2b', borderColor: '#2a3546', textStyle: { color: '#e7ecf5' } },
      legend: { show: false },
      grid: { left: 42, right: 46, top: 16, bottom: 28 },
      xAxis: { type: 'category', data: dates, axisLabel: { color: '#616d82', fontSize: 10 }, axisLine: { lineStyle: { color: '#2a3546' } } },
      yAxis: [
        { type: 'value', splitLine: { lineStyle: { color: '#1f2836' } }, axisLabel: { color: '#616d82', fontSize: 10 } },
        { type: 'value', min: 0, max: 100, splitLine: { show: false }, axisLabel: { color: '#616d82', fontSize: 10, formatter: '{value}%' } }
      ],
      series: [
        { name: '涨停家数', type: 'bar', data: totals, itemStyle: { color: 'rgba(255,77,94,.62)', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 14 },
        { name: '连板股', type: 'line', yAxisIndex: 1, data: conns, smooth: true, symbolSize: 4, lineStyle: { color: '#e3b85f', width: 2 }, itemStyle: { color: '#e3b85f' } },
        { name: '封板率', type: 'line', yAxisIndex: 1, data: seals, smooth: true, symbolSize: 3, connectNulls: true, lineStyle: { color: '#48c9de', width: 2, type: 'dashed' }, itemStyle: { color: '#48c9de' } }
      ]
    });
  }
  renderOverview();

  /* ---------- 竞价情况 ---------- */
  let aucTab = 'all';
  function renderAuction() {
    const A = H.auction || {};
    const bench = A.benchmark || [];
    $('#aucBenchSub').textContent = A.date ? `交易日 ${A.date} · 风向标 ${bench.length} 只` : '暂无数据';
    $('#aucBench').innerHTML = bench.length ? bench.map(x => `<div class="auc-bench-card">
        <div class="ab-n"><b>${esc(x.name)}</b><span>${esc(x.code)}</span></div>
        <div class="ab-p ${pcls(x.pct)}">${psign(x.pct)}</div>
        <div class="ab-tags">${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      </div>`).join('') : '<div class="empty">暂无竞价风向标数据</div>';

    const snaps = A.snapshots || [];
    const list = snaps.filter(x => aucTab === 'all' || x.status === aucTab);
    $('#aucSub').textContent = A.prevDate ? `${A.prevDate} 涨停/炸板股 · 今日竞价（终态）· ${list.length} 只` : '暂无数据';
    const stName = { '1': '昨日1板', '2': '昨日2板', '3': '昨日3板+', broken: '昨日炸板' };
    $('#aucTbl').innerHTML = '<thead><tr><th>标的</th><th>昨日状态</th><th>竞价涨幅</th><th>竞价金额</th><th>竞价量比</th><th>今日涨跌</th><th>昨日涨停原因</th></tr></thead><tbody>' +
      (list.slice(0, 80).map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td><span class="tag ${x.status === 'broken' ? '' : 'gold'}">${stName[x.status] || '—'}</span></td>
        <td><b class="${pcls(x.auctionPct)}">${psign(x.auctionPct)}</b></td>
        <td>${amt(x.auctionAmount)}</td><td>${x.volRatio == null ? '—' : n2(x.volRatio)}</td>
        <td>${x.todayPct == null ? '—' : `<span class="${pcls(x.todayPct)}">${psign(x.todayPct)}</span>`}</td>
        <td>${splitTags(x.prevReason).slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</td></tr>`).join('')
      || '<tr><td colspan="7"><div class="empty">暂无竞价样本</div></td></tr>') + '</tbody>';

    const types = (cur.auction && cur.auction.types) || [];
    $('#aucTypeSub').textContent = types.length ? `交易日 ${cur.auction.date} · ${cur.auction.total || 0} 条异动 · ${types.length} 类` : '暂无数据';
    $('#aucTypes').innerHTML = types.length ? types.map(t => `<div class="auc-type">
        <div class="at-h"><b>${esc(t.name)}</b><span>${t.count} 条</span></div>
        <div class="at-items">${(t.items || []).slice(0, 3).map(it => `<div class="at-row"><span>${esc(it.n)}</span><em class="${pcls(it.bidPct)}">${psign(it.bidPct)}</em></div>`).join('')}</div>
      </div>`).join('') : '<div class="empty">暂无竞价异动数据</div>';
  }

  /* ---------- 连板天梯 ---------- */
  function renderLadder() {
    const cst = cur.stats || {};
    const promo = cst.promo || {};
    const p12 = promo.p12, p23 = promo.p23, rel = cst.relay;
    $('#ladKpis').innerHTML = [
      kpi('涨停', cst.zt != null ? cst.zt : upPool.length, '家', `炸板 ${cst.brk != null ? cst.brk : '—'}`, 'up'),
      kpi('连板股', cst.conn != null ? cst.conn : upPool.filter(x => (x.continue_day_cnt || 1) >= 2).length, '只', `首板 ${cst.first != null ? cst.first : '—'}`, ''),
      kpi('最高连板', cst.height != null ? cst.height : '—', '板', cur.leaders && cur.leaders[0] ? cur.leaders[0].n : '', 'up'),
      kpi('封板率', typeof cst.sealRate === 'number' ? (cst.sealRate * 100).toFixed(1) + '%' : '—', '', `触及 ${cst.touched != null ? cst.touched : '—'}`, ''),
      kpi('1进2', p12 ? `${p12.ok}/${p12.base}` : '—', '', p12 ? `晋级率 ${pct1(p12.rate)}` : '', p12 && p12.rate >= 0.35 ? 'up' : ''),
      kpi('2进3', p23 ? `${p23.ok}/${p23.base}` : '—', '', p23 ? `晋级率 ${pct1(p23.rate)}` : '', ''),
      kpi('昨日涨停再封', rel ? `${rel.ok}/${rel.base}` : '—', '', rel ? `再封率 ${pct1(rel.rate)}` : '', ''),
      kpi('情绪温度', cur.temp != null ? cur.temp : '—', '', cur.stage ? cur.stage.name : '', '')
    ].join('');

    const themes = cur.themes || [];
    $('#ladThemeSub').textContent = `${themes.length} 个活跃题材`;
    $('#ladThemes').innerHTML = themes.slice(0, 14).map(t => `<span class="theme-chip"><b>${esc(t.name)}</b><em>${t.count} 只 · 最高 ${t.maxBoard} 板</em></span>`).join('') || '<div class="empty">暂无题材</div>';

    const lad = cur.ladder || [];
    $('#ladLadderSub').textContent = `${cur.date || ''} · 最高 ${cst.height != null ? cst.height : '—'} 板`;
    const ladderHtml = lad.map(g => {
      const cls = g.b >= 4 ? 'hot' : (g.b >= 2 ? 'warm' : '');
      const its = g.items.slice(0, 12).map(r => `<span class="lchip" title="${esc(r.r || '')}">${esc(r.n)}<i>${amt(r.s)}</i></span>`).join('');
      const more = g.items.length > 12 ? `<span class="lchip more">还有 ${g.items.length - 12} 只</span>` : '';
      return `<div class="ladder-row"><div class="ladder-badge ${cls}">${g.b === 1 ? '首板' : g.b + ' 板'} · ${g.items.length}</div><div class="ladder-items">${its}${more}</div></div>`;
    }).join('');
    const $lad = $('#ladLadder');
    if ($lad) $lad.innerHTML = ladderHtml || '<div class="empty">今日无涨停</div>';

    // 天梯历史表（最新在上）
    const rows = (H.ladder || []).slice().reverse().map(x => {
      const b = x.boards || {};
      const cell = (keys) => {
        const arr = keys.reduce((a, k) => a.concat(Array.isArray(b[k]) ? b[k] : []), []);
        if (!arr.length) return '<span class="muted">—</span>';
        return arr.slice(0, 4).map(s => `<span class="tag ${arr.length >= 3 ? 'red' : ''}">${esc(s.name)}</span>`).join('') +
          (arr.length > 4 ? `<span class="muted" style="font-size:10.5px">+${arr.length - 4}</span>` : '');
      };
      return `<tr><td><b>${esc(x.date)}</b></td><td>${cell(['two_board'])}</td><td>${cell(['three_board'])}</td>
        <td>${cell(['four_board'])}</td><td>${cell(['five_board', 'six_board', 'seven_over'])}</td></tr>`;
    }).join('');
    $('#ladHistSub').textContent = `${(H.ladder || []).length} 个交易日`;
    $('#ladHistTbl').innerHTML = '<thead><tr><th>交易日</th><th>2板</th><th>3板</th><th>4板</th><th>5板+</th></tr></thead><tbody>' + rows + '</tbody>';
  }

  /* ---------- 涨停池 ---------- */
  let poolTab = 'up', poolQ = '';
  function renderPool() {
    const q = poolQ.toLowerCase();
    let head = '', rows = [], title = '';
    if (poolTab === 'up') {
      const src = upPool.filter(x => !q || (x.name + x.trade_code + x.code + (x.limit_up_reason || '')).toLowerCase().includes(q) || String(x.name + x.thscode + (x.limit_up_reason || '')).toLowerCase().includes(q));
      title = `涨停一览 · ${src.length} 只`;
      head = '<tr><th>标的</th><th>最新价</th><th>涨幅</th><th>首封</th><th>连板</th><th>开板</th><th>封单额</th><th>峰值封单</th><th>成交额</th><th>涨停原因</th></tr>';
      rows = src.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.ticker || x.thscode)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.limit_up_time || '—')}</td>
        <td><span class="tag ${(x.continue_day_cnt || 1) >= 2 ? 'red' : ''}">${esc(x.continue_day_text || '首板')}</span></td>
        <td>${x.open_times || 0}</td><td>${amt(x.seal_money)}</td><td>${amt(x.max_seal_money)}</td>
        <td>${amt(x.amount)}</td><td>${splitTags(x.limit_up_reason).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</td></tr>`);
    } else if (poolTab === 'brk') {
      const src = brkPool.filter(x => !q || String(x.name + x.ticker + x.thscode + (x.limit_up_reason || '')).toLowerCase().includes(q));
      title = `炸板池 · ${src.length} 只`;
      head = '<tr><th>标的</th><th>最新价</th><th>涨幅</th><th>首次封板</th><th>最后封板</th><th>开板</th><th>换手率</th><th>成交额</th><th>涨停原因</th></tr>';
      rows = src.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.ticker || x.thscode)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.first_seal_time || '—')}</td>
        <td>${esc(x.last_seal_time || '—')}</td><td>${x.open_times || 0}</td><td>${n2(x.turnover_ratio_pct)}%</td>
        <td>${amt(x.turnover)}</td><td>${splitTags(x.limit_up_reason).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</td></tr>`);
    } else {
      const src = dnPool.filter(x => !q || String(x.name + x.ticker + x.thscode + (x.limit_down_reason || '')).toLowerCase().includes(q));
      title = `跌停池 · ${src.length} 只`;
      head = '<tr><th>标的</th><th>最新价</th><th>跌幅</th><th>首次跌停</th><th>最后跌停</th><th>换手率</th><th>成交额</th></tr>';
      rows = src.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.ticker || x.thscode)}</span></td>
        <td>${n2(x.last_price)}</td><td>${pcell(x.price_change_ratio_pct)}</td><td>${esc(x.first_limit_time || '—')}</td>
        <td>${esc(x.last_limit_time || '—')}</td><td>${n2(x.turnover_ratio_pct)}%</td><td>${amt(x.turnover)}</td></tr>`);
    }
    $('#poolSum').textContent = title;
    $('#poolTbl').innerHTML = '<thead>' + head + '</thead><tbody>' + (rows.join('') || '<tr><td colspan="10"><div class="empty">无匹配数据</div></td></tr>') + '</tbody>';
  }

  /* ---------- 重点监控 ---------- */
  let regTab = 'severe', regQ = '';
  function renderReg() {
    const q = regQ.toLowerCase();
    const abn = H.abnormal || [], ana = H.anomaly || [];
    let html = '', n = 0;
    if (regTab === 'severe' || regTab === 'watch') {
      const wantSev = regTab === 'severe';
      const list = abn.filter(x => (!!x.severe === wantSev) && (!q || (x.name + x.code).toLowerCase().includes(q)));
      n = list.length;
      html = `<table class="hot-table"><thead><tr><th>标的</th><th>类型</th><th>监控开始</th><th>监控结束</th><th>状态</th></tr></thead><tbody>` +
        (list.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
          <td><span class="tag ${x.severe ? 'red' : 'gold'}">${esc(x.label)}</span></td>
          <td>${esc(x.from || '—')}</td><td>${esc(x.to || '—')}</td>
          <td>${x.to ? '<span class="muted">监控区间</span>' : '<span class="up">监控中</span>'}</td></tr>`).join('')
          || '<tr><td colspan="5"><div class="empty">暂无记录</div></td></tr>') + '</tbody></table>';
    } else {
      const list = ana.filter(x => x.tag === regTab && (!q || (x.name + x.code + (x.kw || []).join('') + (x.text || '')).toLowerCase().includes(q)));
      n = list.length;
      html = `<table class="hot-table"><thead><tr><th>标的</th><th>标签</th><th>关键词</th><th>异动解读</th></tr></thead><tbody>` +
        (list.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
          <td><span class="tag ${x.tag === '涨停' || x.tag === '大涨' ? 'red' : 'green'}">${esc(x.tag)}</span></td>
          <td>${(x.kw || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</td>
          <td class="reg-text">${esc(x.text)}</td></tr>`).join('')
          || '<tr><td colspan="4"><div class="empty">暂无解读</div></td></tr>') + '</tbody></table>';
    }
    $('#regSum').textContent = `${n} 条`;
    $('#regBody').innerHTML = html;
  }

  /* ---------- 龙虎榜 ---------- */
  let billTab = 'all', billQ = '';
  const dragon = S.dragon || [];
  const dragonHm = S.dragonHotMoney || [];
  function renderBill() {
    const sum = S.dragonSummary || {};
    $('#billSummary').innerHTML = [
      ['上榜股票', `${sum.count != null ? sum.count : dragon.length} 只`, '', `区间/当日榜 ${S.dtDate || '—'}`, ''],
      ['总净买入', signedAmt(sum.totalNet), pcls(sum.totalNet), '上榜个股合计', ''],
      ['机构净买入', signedAmt(sum.orgNet), pcls(sum.orgNet), '机构专用席位', ''],
      ['游资净买入', signedAmt(sum.hotNet), pcls(sum.hotNet), '游资席位合计', ''],
      ['上涨家数', `${sum.upCount != null ? sum.upCount : '—'} 只`, 'up', '上榜股当日上涨', '']
    ].map(([l, v, c, s]) => `<div class="ov-card"><div class="l">${l}</div><div class="v ${c}">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join('');

    const q = billQ.toLowerCase();
    let list = dragon.filter(x => {
      if (billTab === 'netbuy' && !(x.net > 0)) return false;
      if (billTab === 'netsell' && !(x.net < 0)) return false;
      if (billTab === 'org' && !(x.orgNet > 0)) return false;
      if (billTab === 'hot' && !(x.hotNet > 0)) return false;
      if (q && !(x.name + x.code + (x.reason || '') + (x.concepts || []).join('')).toLowerCase().includes(q)) return false;
      return true;
    });
    $('#billSum').textContent = `${list.length} 只`;
    $('#billTbl').innerHTML = '<thead><tr><th>标的</th><th>涨跌幅</th><th>净买入</th><th>净买占比</th><th>机构净买</th><th>游资净买</th><th>买入额</th><th>卖出额</th><th>榜单</th><th>概念 / 上榜原因</th></tr></thead><tbody>' +
      (list.map(x => `<tr><td><b>${esc(x.name)}</b><span class="cd muted" style="margin-left:5px;font-size:10px">${esc(x.code)}</span></td>
        <td>${pcell(x.pct)}</td>
        <td class="${pcls(x.net)}"><b>${signedAmt(x.net)}</b></td>
        <td>${typeof x.rate === 'number' ? (x.rate * 100).toFixed(2) + '%' : '—'}</td>
        <td class="${pcls(x.orgNet)}">${signedAmt(x.orgNet)}</td>
        <td class="${pcls(x.hotNet)}">${signedAmt(x.hotNet)}</td>
        <td>${amt(x.buy)}</td><td>${amt(x.sell)}</td>
        <td>${x.rangeDays === 3 ? '3日榜' : '当日榜'}</td>
        <td>${(x.concepts || []).slice(0, 3).map(c => `<span class="tag">${esc(c)}</span>`).join('')}${x.reason ? `<span class="muted" style="font-size:11px">${esc(x.reason)}</span>` : ''}</td></tr>`).join('')
        || '<tr><td colspan="10"><div class="empty">无匹配数据</div></td></tr>') + '</tbody>';

    $('#billHmSub').textContent = `${dragonHm.length} 个游资席位`;
    $('#billHmTbl').innerHTML = '<thead><tr><th>游资</th><th>净买入</th><th>关联个股</th></tr></thead><tbody>' +
      (dragonHm.map(h => `<tr><td><b>${esc(h.name)}</b></td><td class="${pcls(h.buying)}"><b>${signedAmt(h.buying)}</b></td>
        <td>${(h.stocks || []).map(s => `<span class="tag ${s.pct > 0 ? 'red' : ''}">${esc(s.name)} ${psign(s.pct)}</span>`).join('')}</td></tr>`).join('')
        || '<tr><td colspan="3"><div class="empty">暂无游资榜</div></td></tr>') + '</tbody>';
  }

  /* ---------- 龙虎榜溢价率 ---------- */
  let bwPeriod = 1;
  function renderBillWin() {
    const bill = L.bill || {};
    const sum = bill.summary || {};
    const d = bwPeriod === 1 ? '1' : '3';
    const periodLabel = bwPeriod === 1 ? '次日' : '第 3 个交易日';
    $('#bwRange').textContent = bill.days ? `${bill.days} 个交易日 · ${bill.start} ~ ${bill.end}` : '暂无数据';
    const n = bwPeriod === 1 ? sum.n : sum.n3;
    const avg = bwPeriod === 1 ? sum.avgNext1 : sum.avgNext3;
    const up = bwPeriod === 1 ? sum.upRate1 : sum.upRate3;
    const cards = [
      ['样本（股票·日）', n != null ? n : '—', '', '上榜个股披露后'],
      [`平均${periodLabel}溢价`, avg != null ? `${avg > 0 ? '+' : ''}${avg.toFixed(2)}%` : '—', pcls(avg), `${periodLabel}收盘 / 披露日收盘 − 1`],
      [`${periodLabel}上涨占比`, up != null ? (up * 100).toFixed(1) + '%' : '—', pcls(up - 0.5), '正溢价记录占比'],
      ['机构净买 · 次日平均', sum.orgAvg1 != null ? `${sum.orgAvg1 > 0 ? '+' : ''}${sum.orgAvg1.toFixed(2)}%` : '—', pcls(sum.orgAvg1), `样本 ${sum.orgN != null ? sum.orgN : '—'}`],
      ['游资净买 · 次日平均', sum.hotAvg1 != null ? `${sum.hotAvg1 > 0 ? '+' : ''}${sum.hotAvg1.toFixed(2)}%` : '—', pcls(sum.hotAvg1), `样本 ${sum.hotN != null ? sum.hotN : '—'}`],
      ['3日上涨占比', sum.upRate3 != null ? (sum.upRate3 * 100).toFixed(1) + '%' : '—', pcls(sum.upRate3 - 0.5), `样本 ${sum.n3 != null ? sum.n3 : '—'}`]
    ];
    $('#bwSummary').innerHTML = cards.map(([l, v, c, s]) => `<div class="ov-card"><div class="l">${l}</div><div class="v ${c}">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join('');
    $('#bwNote').textContent = '口径：取近 ' + (bill.days || 0) + ' 个交易日龙虎榜「个股榜 + 游资榜」披露记录，溢价率 = 观察日收盘价 ÷ 披露日收盘价 − 1（前复权）。同席位同股同日按披露记录计；缺价剔除。样本量小的席位波动大，仅供复盘参考，不构成投资建议。';

    const key = bwPeriod === 1 ? 'next1' : 'next3';
    const stocks = (bill.stocks || []).filter(x => x[key] != null);
    $('#bwStockSub').textContent = `${stocks.length} 条`;
    $('#bwStockTbl').innerHTML = '<thead><tr><th>日期</th><th>标的</th><th>当日</th><th>净买入</th><th>机构净买</th><th>游资净买</th><th>次日溢价</th><th>3日溢价</th></tr></thead><tbody>' +
      (stocks.slice(0, 120).map(x => `<tr><td class="muted">${esc(String(x.date).slice(5))}</td>
        <td><b>${esc(x.n)}</b><span class="cd muted" style="margin-left:4px;font-size:10px">${esc(String(x.c).split('.')[0])}</span></td>
        <td>${pcell(x.pct)}</td><td class="${pcls(x.net)}">${signedAmt(x.net)}</td>
        <td class="${pcls(x.orgNet)}">${x.orgNet ? signedAmt(x.orgNet) : '—'}</td>
        <td class="${pcls(x.hotNet)}">${x.hotNet ? signedAmt(x.hotNet) : '—'}</td>
        <td class="${pcls(x.next1)}">${x.next1 == null ? '—' : (x.next1 > 0 ? '+' : '') + x.next1.toFixed(2) + '%'}</td>
        <td class="${pcls(x.next3)}">${x.next3 == null ? '—' : (x.next3 > 0 ? '+' : '') + x.next3.toFixed(2) + '%'}</td></tr>`).join('')
        || '<tr><td colspan="8"><div class="empty">暂无有效样本</div></td></tr>') + '</tbody>';

    const hr = (bill.hotRank || []).slice();
    const hk = bwPeriod === 1 ? 'avgNext1' : 'avgNext3';
    hr.sort((a, b) => (b[hk] == null ? -99 : b[hk]) - (a[hk] == null ? -99 : a[hk]));
    $('#bwHotSub').textContent = `${hr.length} 个游资`;
    $('#bwHotTbl').innerHTML = '<thead><tr><th>游资</th><th>样本</th><th>平均' + periodLabel + '</th><th>胜率</th><th>平均次日</th><th>平均3日</th></tr></thead><tbody>' +
      (hr.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.n}</td>
        <td class="${pcls(x[hk])}"><b>${x[hk] == null ? '—' : (x[hk] > 0 ? '+' : '') + x[hk].toFixed(2) + '%'}</b></td>
        <td>${typeof x.winRate === 'number' ? (x.winRate * 100).toFixed(0) + '%' : '—'}</td>
        <td class="${pcls(x.avgNext1)}">${x.avgNext1 == null ? '—' : (x.avgNext1 > 0 ? '+' : '') + x.avgNext1.toFixed(2) + '%'}</td>
        <td class="${pcls(x.avgNext3)}">${x.avgNext3 == null ? '—' : (x.avgNext3 > 0 ? '+' : '') + x.avgNext3.toFixed(2) + '%'}</td></tr>`).join('')
        || '<tr><td colspan="6"><div class="empty">暂无游资样本</div></td></tr>') + '</tbody>';

    const bd = (bill.byDay || []).slice().reverse();
    $('#bwDayTbl').innerHTML = '<thead><tr><th>交易日</th><th>上榜数</th><th>次日平均溢价</th><th>次日上涨占比</th></tr></thead><tbody>' +
      bd.map(x => `<tr><td>${esc(x.date)}</td><td>${x.n}</td>
        <td class="${pcls(x.avgNext1)}">${x.avgNext1 == null ? '—' : (x.avgNext1 > 0 ? '+' : '') + x.avgNext1.toFixed(2) + '%'}</td>
        <td>${x.upRate == null ? '—' : (x.upRate * 100).toFixed(1) + '%'}</td></tr>`).join('') + '</tbody>';
  }

  /* ---------- 龙头追踪 ---------- */
  let leaderView = 'current';
  const STAGE_CLASS = { S0: 's0', S1: 's1', S2: 's2', S3: 's3', S4: 's4' };
  function renderLeader() {
    const body = $('#leaderBody'), status = $('#leaderStatus');
    if (!cur.date) { status.textContent = '暂无数据'; body.innerHTML = '<div class="empty">龙头追踪数据尚未生成</div>'; return; }
    if (leaderView === 'current') {
      status.textContent = `${cur.date} · ${cur.stage ? cur.stage.name : ''} · 温度 ${cur.temp != null ? cur.temp : '—'}`;
      const st = cur.stage || { key: 'S1', name: '—', why: '', act: '' };
      const cls = STAGE_CLASS[st.key] || 's1';
      const cst = cur.stats || {};
      const promo = cst.promo || {};
      const leaders = cur.leaders || [];
      const review = cur.review || [];
      const yest = cur.yesterday || null;
      const risk = (cur.risk && cur.risk.items) || [];
      const reads = [
        ['首板数', cst.first != null ? cst.first + ' 只' : '—', '昨日首板成活看 1进2', ''],
        ['最高板', cst.height != null ? cst.height + ' 板' : '—', leaders[0] ? leaders[0].n : '', cst.height >= 4 ? 'ok' : 'mid'],
        ['封板率', typeof cst.sealRate === 'number' ? (cst.sealRate * 100).toFixed(1) + '%' : '—', `炸板 ${cst.brk != null ? cst.brk : '—'} 家`, cst.sealRate >= 0.7 ? 'ok' : (cst.sealRate < 0.6 ? 'bad' : 'mid')],
        ['1进2', promo.p12 ? `${promo.p12.ok}/${promo.p12.base}` : '—', promo.p12 ? `晋级率 ${pct1(promo.p12.rate)}` : '样本不足', promo.p12 && promo.p12.rate >= 0.35 ? 'ok' : (promo.p12 && promo.p12.rate < 0.2 ? 'bad' : 'mid')],
        ['2进3', promo.p23 ? `${promo.p23.ok}/${promo.p23.base}` : '—', promo.p23 ? `晋级率 ${pct1(promo.p23.rate)}` : '样本不足', promo.p23 && promo.p23.rate >= 0.35 ? 'ok' : (promo.p23 && promo.p23.rate < 0.2 ? 'bad' : 'mid')],
        ['昨日再封', cst.relay ? `${cst.relay.ok}/${cst.relay.base}` : '—', cst.relay ? `再封率 ${pct1(cst.relay.rate)}` : '', cst.relay && cst.relay.rate >= 0.3 ? 'ok' : 'mid']
      ];
      const leadCards = leaders.map(x => `<div class="ld-card">
          <div class="ld-card-h"><b>${esc(x.n)}</b><span class="cd">${esc(x.c)}</span><span class="tag red">${esc(x.role || '')}</span></div>
          <div class="ld-card-b"><span>${x.b} 板${x.one ? ' · 一字' : ''}</span><span>封单 ${amt(x.s)}</span><span>首封 ${esc(x.t || '—')}</span><span>开板 ${x.o || 0} 次</span><span>评分 ${x.score}</span></div>
          <div class="ld-card-r">${(x.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          ${x.detail ? `<div class="ld-card-d">${esc(x.detail)}</div>` : ''}
        </div>`).join('');
      const yRows = yest && yest.leaders && yest.leaders.length
        ? `<table class="hot-table"><thead><tr><th>昨日龙头</th><th>昨日板数</th><th>今日涨跌</th><th>今日表现</th><th>5日</th></tr></thead><tbody>${yest.leaders.map(x => `<tr>
            <td><b>${esc(x.n)}</b><span class="cd muted" style="margin-left:4px;font-size:10px">${esc(x.c)}</span></td>
            <td>${x.b} 板</td><td class="${pcls(x.nextPct)}">${x.nextPct == null ? '—' : (x.nextPct > 0 ? '+' : '') + x.nextPct.toFixed(2) + '%'}</td>
            <td>${esc(x.verdict || '—')}</td>
            <td class="${pcls(x.next5Pct)}">${x.next5Pct == null ? '—' : (x.next5Pct > 0 ? '+' : '') + x.next5Pct.toFixed(2) + '%'}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty">昨日无龙头样本</div>';
      const ladRows = (cur.ladder || []).map(g => `<div class="ladder-row"><div class="ladder-badge ${g.b >= 4 ? 'hot' : (g.b >= 2 ? 'warm' : '')}">${g.b === 1 ? '首板' : g.b + ' 板'} · ${g.items.length}</div><div class="ladder-items">${g.items.slice(0, 14).map(r => `<span class="lchip" title="${esc(r.r || '')}">${esc(r.n)}<i>${amt(r.s)}</i></span>`).join('')}${g.items.length > 14 ? `<span class="lchip more">还有 ${g.items.length - 14} 只</span>` : ''}</div></div>`).join('') || '<div class="empty">今日无涨停</div>';
      body.innerHTML = `
        <div class="ld-top">
          <div class="ld-state ${cls}">
            <div class="lbl">当前周期 · ${esc(cur.date)}</div>
            <div class="big">${esc(st.name)}</div>
            <div class="why">${esc(st.why || '')}</div>
            <div class="act">${esc(st.act || '')}</div>
          </div>
          <div class="ld-reads">${reads.map(([k, v, n, c]) => `<div class="ld-read ${c}"><div class="k">${k}</div><div class="v ${c === 'ok' ? 'ok' : c === 'bad' ? 'bad' : c === 'mid' ? 'mid' : ''}">${esc(v)}</div><div class="n">${esc(n)}</div></div>`).join('')}</div>
        </div>
        <section class="ld-node"><h5>今日龙头候选 · ${esc(cur.date)}</h5><div class="ld-cards">${leadCards || '<div class="empty">今日无可锚定涨停</div>'}</div></section>
        <section class="ld-node"><h5>复盘要点（每日自动生成 · 随晚报更新）</h5><ul class="ld-review">${review.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>
        <section class="ld-node"><h5>昨日龙头验证 · ${esc(yest ? yest.date : '—')} → ${esc(cur.date)}</h5>${yRows}</section>
        <section class="ld-node"><h5>全市场连板梯队 · ${esc(cur.date)}</h5>${ladRows}</section>
        <section class="ld-node"><h5>风险监控（严重异动 / 重点监控）</h5>${risk.length ? risk.slice(0, 10).map(x => `<span class="tag ${x.severe ? 'red' : 'gold'}" style="margin-bottom:5px;display:inline-block">${esc(x.n)} · ${esc(x.label)} · ${esc(x.from || '')}${x.to ? ' ~ ' + esc(x.to) : ''}</span>`).join('') : '<span class="muted">暂无监控记录</span>'}</section>`;
    } else if (leaderView === 'review') {
      status.textContent = `${(L.history || []).length} 个交易日 · 次日/5日自动验证`;
      const hist = L.history || [];
      const rows = hist.map(h => {
        const lead = (h.leaders || [])[0] || {};
        const pct = lead.nextPct, p5 = lead.next5Pct;
        return `<tr><td><b>${esc(h.date)}</b></td><td><span class="stage-pill ${STAGE_CLASS[h.stage && h.stage.key] || ''}">${esc(h.stage ? h.stage.name : '—')}</span></td>
          <td>${h.zt}</td><td>${h.height}</td><td>${h.temp}</td>
          <td><b>${esc(lead.n || '—')}</b>${lead.b ? ` ${lead.b}板` : ''}</td>
          <td class="${pcls(pct)}">${pct == null ? '—' : (pct > 0 ? '+' : '') + pct.toFixed(2) + '%'}</td>
          <td class="${pcls(p5)}">${p5 == null ? '—' : (p5 > 0 ? '+' : '') + p5.toFixed(2) + '%'}</td>
          <td><span class="tag ${/晋级/.test(lead.verdict || '') ? 'red' : (/面/.test(lead.verdict || '') ? 'green' : '')}">${esc(lead.verdict || '—')}</span></td></tr>`;
      }).join('');
      const details = hist.slice(0, 18).map(h => `<details class="ld-day"><summary><b>${esc(h.date)}</b> · <span class="stage-pill ${STAGE_CLASS[h.stage && h.stage.key] || ''}">${esc(h.stage ? h.stage.name : '')}</span> · 最高 ${h.height} 板 · 温度 ${h.temp}</summary>
          <ul class="ld-review">${(h.review || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>`).join('');
      body.innerHTML = `<div class="tbl-wrap"><table class="hot-table"><thead><tr><th>日期</th><th>阶段</th><th>涨停</th><th>最高板</th><th>温度</th><th>龙头</th><th>次日</th><th>5日</th><th>判定</th></tr></thead><tbody>${rows}</tbody></table></div>
        <section class="ld-node"><h5>每日复盘要点存档（点开查看）</h5>${details}</section>`;
    } else {
      const sp = L.stats || {}, win = sp.win || {};
      status.textContent = `${sp.days || 0} 个交易日 · ${sp.start || ''} ~ ${sp.end || ''}`;
      const cards = [
        ['覆盖交易日', `${sp.days || 0} 日`, `${sp.start || ''} ~ ${sp.end || ''}`, ''],
        ['龙头次日上涨率', win.winRate != null ? (win.winRate * 100).toFixed(1) + '%' : '—', `样本 ${win.n || 0} 次`, pcls((win.winRate || 0.5) - 0.5)],
        ['龙头次日涨停率', win.limitRate != null ? (win.limitRate * 100).toFixed(1) + '%' : '—', '晋级连板', 'up'],
        ['平均次日溢价', win.avgNext != null ? (win.avgNext > 0 ? '+' : '') + win.avgNext.toFixed(2) + '%' : '—', '龙头候选首只', pcls(win.avgNext)],
        ['平均5日溢价', win.avg5 != null ? (win.avg5 > 0 ? '+' : '') + win.avg5.toFixed(2) + '%' : '—', '5 个交易日后', pcls(win.avg5)],
        ['次日上涨 / 总数', `${win.up || 0}/${win.n || 0}`, '含断板', '']
      ];
      const dist = sp.stageDist || [];
      const distMax = Math.max(...dist.map(x => x.count), 1);
      const tops = sp.top || [];
      body.innerHTML = `
        <div class="mkt-overview" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${cards.map(([l, v, s, c]) => `<div class="ov-card"><div class="l">${l}</div><div class="v ${c}">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join('')}</div>
        <section class="ld-node"><h5>周期阶段分布</h5>${dist.map(x => `<div class="bar-line"><span>${esc(x.name)}</span><div class="bar-track"><i style="width:${x.count / distMax * 100}%"></i></div><b>${x.count} 日</b></div>`).join('')}</section>
        <section class="ld-node"><h5>阶段龙头榜 · 近 ${sp.days || 0} 个交易日</h5><div class="tbl-wrap"><table class="hot-table"><thead><tr><th>标的</th><th>最高板</th><th>涨停次数</th><th>区间累计涨幅</th><th>最近涨停</th><th>驱动</th></tr></thead><tbody>
          ${tops.map(x => `<tr><td><b>${esc(x.n)}</b><span class="cd muted" style="margin-left:4px;font-size:10px">${esc(x.c)}</span></td>
            <td><span class="tag red">${x.maxB} 板</span></td><td>${x.apps} 次</td>
            <td class="${pcls(x.cum)}"><b>${x.cum == null ? '—' : (x.cum > 0 ? '+' : '') + x.cum.toFixed(2) + '%'}</b></td>
            <td class="muted">${esc(x.last)}</td><td>${esc(x.reason || '')}</td></tr>`).join('')}
        </tbody></table></div></section>`;
    }
  }

  /* ---------- 情绪周期子标签切换 ---------- */
  const HOT_PANES = {
    overview: '#hotOverview', auction: '#hotAuctionPane', ladder: '#hotLadderPane', pool: '#hotPoolPane',
    reg: '#hotRegPane', bill: '#hotBillPane', billwin: '#hotBillWinPane', leader: '#hotLeaderPane'
  };
  let hotView = 'overview';
  function renderHotView(v) {
    hotView = v;
    Object.keys(HOT_PANES).forEach(k => { const el = $(HOT_PANES[k]); if (el) el.hidden = k !== v; });
    if (v === 'overview') { renderOverview(); setTimeout(drawHotChart, 30); }
    else if (v === 'auction') renderAuction();
    else if (v === 'ladder') renderLadder();
    else if (v === 'pool') renderPool();
    else if (v === 'reg') renderReg();
    else if (v === 'bill') renderBill();
    else if (v === 'billwin') renderBillWin();
    else if (v === 'leader') renderLeader();
  }
  function gotoHot(v) {
    $$('#hotSubtabs .stab').forEach(x => x.classList.toggle('on', x.dataset.hot === v));
    renderHotView(v);
  }
  $('#hotSubtabs').addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    gotoHot(b.dataset.hot);
  });
  const goLeader = $('#hotGoLeader');
  if (goLeader) goLeader.addEventListener('click', () => gotoHot('leader'));
  const aucTabs = $('#aucTabs');
  if (aucTabs) aucTabs.addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    aucTab = b.dataset.auc;
    $$('#aucTabs .stab').forEach(x => x.classList.toggle('on', x === b));
    renderAuction();
  });
  const poolTabs = $('#poolTabs');
  if (poolTabs) poolTabs.addEventListener('click', e => {
    const b = e.target.closest('[data-pool]'); if (!b) return;
    poolTab = b.dataset.pool; poolQ = ($('#poolQ').value || '').trim().toLowerCase();
    $$('#poolTabs [data-pool]').forEach(x => x.classList.toggle('on', x === b));
    renderPool();
  });
  const poolQEl = $('#poolQ');
  if (poolQEl) poolQEl.addEventListener('input', e => { poolQ = e.target.value.trim().toLowerCase(); renderPool(); });
  const regTabs = $('#regTabs');
  if (regTabs) regTabs.addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    regTab = b.dataset.reg;
    $$('#regTabs .stab').forEach(x => x.classList.toggle('on', x === b));
    renderReg();
  });
  const regQEl = $('#regQ');
  if (regQEl) regQEl.addEventListener('input', e => { regQ = e.target.value.trim().toLowerCase(); renderReg(); });
  const billTabs = $('#billTabs');
  if (billTabs) billTabs.addEventListener('click', e => {
    const b = e.target.closest('.stab'); if (!b) return;
    billTab = b.dataset.bill;
    $$('#billTabs .stab').forEach(x => x.classList.toggle('on', x === b));
    renderBill();
  });
  const billQEl = $('#billQ');
  if (billQEl) billQEl.addEventListener('input', e => { billQ = e.target.value.trim().toLowerCase(); renderBill(); });
  const bwPeriodEl = $('#bwPeriod');
  if (bwPeriodEl) bwPeriodEl.addEventListener('click', e => {
    const b = e.target.closest('[data-bw]'); if (!b) return;
    bwPeriod = +b.dataset.bw;
    $$('#bwPeriod [data-bw]').forEach(x => x.classList.toggle('on', x === b));
    renderBillWin();
  });
  const leaderViewsEl = $('#leaderViews');
  if (leaderViewsEl) leaderViewsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-lv]'); if (!b) return;
    leaderView = b.dataset.lv;
    $$('#leaderViews [data-lv]').forEach(x => x.classList.toggle('on', x === b));
    renderLeader();
  });

  /* 首屏先渲染每个子视图一次（隐藏状态下也能拿到数据），默认显示总览 */
  renderMarket();
  renderHotView('overview');
  window.addEventListener('resize', () => { if (hotChart) hotChart.resize(); });

  /* app.js 已在可见的 pane-mingyue 内完成图表初始化，此时再切到默认「行情」 */
  switchMain('market');
})();
