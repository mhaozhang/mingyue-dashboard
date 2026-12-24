/* 明月策略 · 民企甄选（同花顺全市场数据 × stock_tool 硬筛与五维评分）
 * 数据来自 private-data.js（本地构建，无 API Key 落地）；实时价由腾讯 JSONP 在浏览器刷新。
 */
(function () {
  'use strict';
  const P = window.PRIV;
  if (!P) return;
  const $ = id => document.getElementById(id);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = (v, d = 2) => (v == null || !isFinite(v)) ? '—' : Number(v).toFixed(d);
  const cls = v => v == null ? '' : (v > 0 ? 'up' : v < 0 ? 'down' : '');
  const sgn = (v, d = 2) => (v == null || !isFinite(v)) ? '—' : (v > 0 ? '+' : '') + Number(v).toFixed(d) + '%';
  const up = v => '<span class="' + cls(v) + '">' + sgn(v) + '</span>';
  const I = { c: 0, n: 1, x: 2, p: 3, ch: 4, pe: 5, pb: 6, ps: 7, pcf: 8, dv: 9, dy: 10, clr: 11, mv: 12, m10: 13, vol: 14, soe: 15, tr: 16, sc: 17, dh: 18 };
  const S = P.stocks.map(a => ({
    c: a[0], n: a[1], x: a[2], p: a[3], ch: a[4], pe: a[5], pb: a[6], ps: a[7], pcf: a[8],
    dv: a[9], dy: a[10], clr: !!a[11], mv: a[12], m10: a[13], vol: a[14], soe: !!a[15],
    tr: a[16], sc: a[17], dh: a[18] || []
  }));
  const BY = Object.fromEntries(S.map(s => [s.c, s]));
  const POOL = P.pool || [];
  const HOLD = P.holdings || [];
  const poolSet = new Set(POOL.map(s => s.c));
  let live = {};

  function thead(cols) {
    return '<thead><tr>' + cols.map(c => '<th class="' + (c[2] || '') + '">' + c[0] + '</th>').join('') + '</tr></thead>';
  }
  function checks(s, fd) {
    return [
      ['非北交所', s.x !== 'BJ'], ['非疑似国资', !s.soe], ['PE_TTM 1~30', s.pe > 0 && s.pe <= 30],
      ['股息率≥2%', s.dv != null && s.dv >= 2], ['总市值≤100亿', s.mv != null && s.mv <= 100],
      ['连续分红≥3年', (s.dy || 0) >= 3], ['排除清仓式分红', !s.clr],
      ['负债率≤70%', fd == null ? null : fd <= 70],
      ['CFO/净利≥0.5', null]
    ];
  }
  const px = s => live[s.c] ? { p: live[s.c].p, ch: live[s.c].ch } : { p: s.p, ch: s.ch };
  function holdPassReason(s) {
    const reasons = [];
    if (s.x === 'BJ') reasons.push('北交所');
    if (s.soe) reasons.push('疑似国资');
    if (!(s.pe > 0 && s.pe <= 30)) reasons.push('PE');
    if (!(s.dv != null && s.dv >= 2)) reasons.push('股息');
    if (!(s.mv != null && s.mv <= 100)) reasons.push('市值');
    if ((s.dy || 0) < 3) reasons.push('分红连续');
    if (s.clr) reasons.push('清仓式分红');
    return reasons;
  }

  /* ---------- KPI ---------- */
  function renderKpis() {
    const c = P.counts, passHold = HOLD.filter(h => poolSet.has(h.c)).length;
    $('privKpis').innerHTML = [
      ['全市场 A股', c.all, '同花顺代码表 · 行情/估值全覆盖', ''],
      ['财务核验候选', c.cand, '非北交所/疑似国资 · PE≤30 · 股息≥1%', 'gold'],
      ['硬筛+五维评分', c.pool, 'stock_tool 口径 · 连续分红≥3年', 'cyan'],
      ['明月持仓入池', passHold + ' / ' + HOLD.length, '明月策略 A股持仓符合民企硬筛数量', 'gold']
    ].map(x => '<div class="kpi"><div class="lab">' + x[0] + '</div><div class="val ' + x[3] + '">' + x[1] + '</div><div class="note">' + x[2] + '</div></div>').join('');
  }

  /* ---------- 明月持仓 × 民企口径体检 ---------- */
  function renderHold() {
    const pass = HOLD.filter(h => poolSet.has(h.c)).length;
    $('privHoldSum').textContent = '入池 ' + pass + ' / ' + HOLD.length + ' 只 · 数据 ' + P.at;
    const cols = [['策略', 'l'], ['代码', 'l'], ['名称', 'l'], ['现价', ''], ['涨跌幅', ''], ['PE_TTM', ''], ['股息率%', ''], ['连分红', ''], ['总市值(亿)', ''], ['10日动量', ''], ['评分', 'c'], ['民企硬筛', 'l']];
    /* 交叉结论：统计持仓被硬筛拦下的主因，说明两个模型的风格互补性 */
    const rc = { 市值: 0, 股息: 0, PE: 0, 分红连续: 0, 疑似国资: 0 };
    HOLD.forEach(h => holdPassReason(BY[h.c] || h).forEach(r => { if (rc[r] != null) rc[r]++; }));
    const note = '<tr><td colspan="12" class="l hint" style="padding:9px 10px;background:rgba(227,184,95,.05)">' +
      '交叉结论：明月策略持仓偏<b>大市值科技成长</b>，与「小盘民企红利」口径风格互补 —— 未入池主因 ' +
      Object.entries(rc).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0] + ' ' + x[1] + ' 只').join(' · ') +
      '（点击任意持仓行可查看该股逐条体检）</td></tr>';
    $('privHoldTbl').innerHTML = thead(cols) + '<tbody>' + HOLD.map(h => {
      const s = BY[h.c] || h, rs = holdPassReason(s), ok = poolSet.has(h.c), q = px(s);
      return '<tr data-pcode="' + h.c + '"><td class="l hint">' + esc(h.sn) + '</td><td class="l">' + h.c + '</td><td class="l"><b>' + esc(s.n) + '</b></td>' +
        '<td>' + f(q.p) + '</td><td>' + up(q.ch) + '</td><td>' + f(s.pe) + '</td><td>' + (s.dv != null ? '<b class="up">' + f(s.dv) + '</b>' : '—') + '</td>' +
        '<td>' + (s.dy || 0) + '年</td><td>' + f(s.mv, 1) + '</td><td>' + up(s.m10) + '</td>' +
        '<td class="c">' + (s.sc != null ? '<span class="gold">' + f(s.sc, 1) + '</span>' : '—') + '</td>' +
        '<td class="l">' + (ok ? '<span class="tag pass">通过</span>' : '<span class="tag fail">' + esc(rs.slice(0, 3).join(' / ') || '未核验') + '</span>') + '</td></tr>';
    }).join('') + note + '</tbody>';
  }

  /* ---------- 评分池 ---------- */
  function poolRows() {
    const pe = +$('pvPe').value || 0, dv = +$('pvDv').value || 0, mv = +$('pvMv').value || 0, dy = +$('pvDy').value || 0;
    const q = ($('pvQ').value || '').trim();
    return POOL.filter(s => {
      if (pe > 0 && !(s.pe > 0 && s.pe <= pe)) return false;
      if (dv > 0 && !(s.dv != null && s.dv >= dv)) return false;
      if (mv > 0 && !(s.mv != null && s.mv <= mv)) return false;
      if (dy > 0 && (s.dy || 0) < dy) return false;
      if (q && !(s.c.includes(q) || s.n.includes(q))) return false;
      return true;
    });
  }
  function renderPool() {
    const list = poolRows();
    $('privPoolSum').textContent = list.length + ' 只 · 估值/成长/稳定/分红/安全各 20%';
    const cols = [['#', 'c'], ['代码', 'l'], ['名称', 'l'], ['评分', 'c'], ['现价', ''], ['PE_TTM', ''], ['PB', ''], ['股息率%', ''], ['连分红', ''], ['总市值(亿)', ''], ['营收增速', ''], ['扣非ROE', ''], ['负债率%', ''], ['10日动量', '']];
    $('privPoolTbl').innerHTML = thead(cols) + '<tbody>' + list.slice(0, 300).map((s, i) => {
      const fd = s.f || {}, q = px(s);
      return '<tr data-pcode="' + s.c + '"><td class="c hint">' + (i + 1) + '</td><td class="l">' + s.c + '</td><td class="l"><b>' + esc(s.n) + '</b></td>' +
        '<td class="c gold"><b>' + f(s.sc, 1) + '</b></td><td>' + f(q.p) + '</td><td>' + f(s.pe) + '</td><td>' + f(s.pb) + '</td>' +
        '<td class="up">' + f(s.dv) + '</td><td>' + (s.dy || 0) + '年</td><td>' + f(s.mv, 1) + '</td>' +
        '<td>' + up(fd.calculate_operating_income_yoy_growth_ratio) + '</td><td>' + f(fd.index_deduct_weighted_avg_roe) + '</td>' +
        '<td>' + f(fd.assets_debt_ratio) + '</td><td>' + up(s.m10) + '</td></tr>';
    }).join('') + '</tbody>';
  }

  /* ---------- 全市场速查 ---------- */
  function renderAll() {
    const q = ($('pvAllQ').value || '').trim();
    const list = q ? S.filter(s => s.c.includes(q) || s.n.includes(q)).slice(0, 80) : [];
    $('privAllSum').textContent = q ? '命中 ' + list.length + ' 只' : '5589 只';
    const cols = [['代码', 'l'], ['名称', 'l'], ['现价', ''], ['PE_TTM', ''], ['股息率%', ''], ['连分红', ''], ['总市值(亿)', '']];
    $('privAllTbl').innerHTML = thead(cols) + '<tbody>' + (list.length ? list.map(s =>
      '<tr data-pcode="' + s.c + '"><td class="l">' + s.c + '</td><td class="l"><b>' + esc(s.n) + '</b></td><td>' + f(s.p) + '</td>' +
      '<td>' + f(s.pe) + '</td><td>' + (s.dv != null ? '<span class="up">' + f(s.dv) + '</span>' : '—') + '</td>' +
      '<td>' + (s.dy || 0) + '年</td><td>' + f(s.mv, 1) + '</td></tr>').join('')
      : '<tr><td colspan="7" class="l hint" style="padding:22px;text-align:center">输入代码或名称查询全市场任意标的</td></tr>') + '</tbody>';
  }

  /* ---------- 个股体检卡 ---------- */
  function renderDetail(c) {
    const s = BY[c], p = POOL.find(x => x.c === c);
    if (!s) return;
    $('privDetailName').textContent = s.n + ' · ' + c;
    const fd = (p && p.f) || {}, dim = (p && p.dim) || {};
    const dims = [['估值', 'value'], ['成长', 'growth'], ['稳定', 'stability'], ['分红', 'dividend'], ['安全', 'safety']];
    const ck = checks(s, fd.assets_debt_ratio);
    const tags = [];
    if (s.dv != null && s.dv > 10) tags.push('股息率偏高，可能含特别分红');
    if (s.pe > 0 && s.pe < 5) tags.push('PE 极低，可能含非经常性损益');
    if (s.soe) tags.push('名称命中国资/央企关键词，非民企口径');
    $('privDetail').innerHTML =
      '<div style="display:flex;align-items:baseline;gap:12px;margin-bottom:10px;flex-wrap:wrap">' +
        '<span style="font-size:24px;font-weight:700" class="' + cls(s.ch) + '">' + f(s.p) + '</span>' +
        '<span class="' + cls(s.ch) + '">' + sgn(s.ch) + '</span>' +
        '<span class="hint">总市值 ' + f(s.mv, 1) + ' 亿 · 10日动量 ' + sgn(s.m10) + ' · 年化波动 ' + f(s.vol, 1) + '%</span>' +
      '</div>' +
      '<div class="priv-cells">' +
        [['PE_TTM', f(s.pe)], ['PB_MRQ', f(s.pb)], ['PS_TTM', f(s.ps)], ['PCF_TTM', f(s.pcf)],
         ['近12月股息率', f(s.dv) + '%'], ['连续分红', (s.dy || 0) + '年'],
         ['营收增速', sgn(fd.calculate_operating_income_yoy_growth_ratio)],
         ['净利增速', sgn(fd.calculate_parent_holder_net_profit_yoy_growth_ratio)],
         ['扣非ROE', f(fd.index_deduct_weighted_avg_roe)],
         ['资产负债率', f(fd.assets_debt_ratio)], ['CFO/净利', f(fd.net_profit_cash_content)]].map(x =>
          '<div class="priv-cell"><div class="hint">' + x[0] + '</div><div class="v">' + x[1] + '</div></div>').join('') +
      '</div>' +
      (tags.length ? '<div class="priv-warn">' + tags.join('；') + '</div>' : '') +
      '<div class="priv-sub">五维评分 ' + (s.sc != null ? '<b class="gold">' + f(s.sc, 1) + '</b>' : '未入评分池') + '</div>' +
      dims.map(d => '<div class="priv-dim"><span>' + d[0] + '</span><div class="bar"><i style="width:' + (dim[d[1]] || 0) + '%"></i></div><span class="hint">' + (dim[d[1]] != null ? f(dim[d[1]], 0) : '—') + '</span></div>').join('') +
      '<div class="priv-sub">硬性筛选逐条判定</div>' +
      '<div class="priv-checks">' + ck.map(x => '<span class="tag ' + (x[1] === null ? 'warn' : x[1] ? 'pass' : 'fail') + '">' + x[0] + ' ' + (x[1] === null ? '无数据' : x[1] ? '✓' : '✗') + '</span>').join('') + '</div>' +
      '<div class="priv-sub">分红历史（每股税前派现）</div>' +
      (s.dh.length ? '<div class="priv-checks">' + s.dh.map(h => '<span class="tag">' + h.y + ' 年 ' + f(h.d, 4) + ' 元</span>').join('') + '</div>' : '<div class="hint">近 5 年无现金分红事件</div>');
  }

  /* ---------- 腾讯实时行情（免 key） ---------- */
  function tqKey(c) { return (c.endsWith('.SH') ? 'sh' : c.endsWith('.SZ') ? 'sz' : 'bj') + c.split('.')[0]; }
  function refreshLive() {
    const codes = [...new Set([...HOLD.map(h => h.c), ...POOL.slice(0, 60).map(s => s.c)])];
    for (let i = 0; i < codes.length; i += 60) {
      const part = codes.slice(i, i + 60), sc = document.createElement('script');
      sc.src = 'https://qt.gtimg.cn/q=' + part.map(tqKey).join(',') + '&_=' + Date.now();
      sc.onload = () => {
        part.forEach(c => {
          const raw = window['v_' + tqKey(c)];
          if (!raw || typeof raw !== 'string') return;
          const a = raw.split('~'), p = parseFloat(a[3]), ch = parseFloat(a[32]);
          if (isFinite(p)) live[c] = { p, ch: isFinite(ch) ? ch : null, ts: a[30] };
        });
        try { sc.remove(); } catch (e) {}
        renderHold(); renderPool();
      };
      sc.onerror = () => { try { sc.remove(); } catch (e) {} };
      document.head.appendChild(sc);
    }
  }

  /* ---------- 事件 ---------- */
  ['pvPe', 'pvDv', 'pvMv', 'pvDy', 'pvQ'].forEach(id => $(id).addEventListener('input', renderPool));
  $('pvAllQ').addEventListener('input', renderAll);
  $('pvCsv').addEventListener('click', () => {
    const list = poolRows();
    const head = ['代码', '名称', '评分', '现价', '涨跌幅%', 'PE_TTM', 'PB', '股息率%', '连续分红年', '总市值亿', '营收增速%', '净利增速%', '扣非ROE%', '负债率%', '10日动量%'];
    const rows = list.map(s => [s.c, s.n, s.sc ?? '', s.p ?? '', s.ch ?? '', s.pe ?? '', s.pb ?? '', s.dv ?? '', s.dy ?? '', s.mv ?? '',
      s.f?.calculate_operating_income_yoy_growth_ratio ?? '', s.f?.calculate_parent_holder_net_profit_yoy_growth_ratio ?? '',
      s.f?.index_deduct_weighted_avg_roe ?? '', s.f?.assets_debt_ratio ?? '', s.m10 ?? '']);
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = '明月民企甄选_' + P.at.slice(0, 10) + '.csv'; a.click();
  });
  $('pane-private').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-pcode]');
    if (tr) renderDetail(tr.dataset.pcode);
  });
  /* 切到本页签时刷新一次实时价 */
  $('mainTabs').addEventListener('click', e => {
    if (e.target.closest('[data-main="private"]')) setTimeout(refreshLive, 150);
  });

  renderKpis(); renderHold(); renderPool(); renderAll();
  if (POOL.length) renderDetail(POOL[0].c);
})();
