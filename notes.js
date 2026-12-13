(function () {
  var D = window.NOTES_DATA || { groups: [] };
  var list = document.getElementById('list');
  var frame = document.getElementById('frame');
  var head = document.getElementById('stageHead');
  var cnt = document.getElementById('cnt');
  var q = document.getElementById('q');
  var layout = document.querySelector('.layout');
  var toggle = document.getElementById('sideToggle');
  var moreBar = document.getElementById('moreBar');
  var moreText = document.getElementById('moreText');
  var sideClose = document.getElementById('sideClose');
  var dirNum = document.getElementById('dirNum');
  var total = 0;
  var groupCount = D.groups.length;
  var rows = [];   // 搜索用：{ el, sec, hay }

  /* 手机端：目录展开/收起统一入口（顶栏按钮、底部提示条、抽屉底部收起按钮共用） */
  function showList(v) {
    if (!layout) return;
    layout.classList.toggle('side-hidden', !v);
  }

  function url(it) {
    var u = it.type === 'html' ? it.file : 'viewer.html?f=' + encodeURIComponent(it.file);
    /* 分享链接场景由页面头部脚本提供 __withSC（独立域名下不存在，原样返回） */
    return window.__withSC ? window.__withSC(u) : u;
  }
  function cleanTitle(t) {
    return String(t).replace(/\s*[|｜].*$/, '').slice(0, 30);
  }
  /* 具体时间：优先用源文件修改时间（生成时刻），缺了就留空 */
  function hhmm(it) {
    var ts = it.ts || (it.date ? Date.parse(it.date) : 0);
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function open(it, g, el) {
    frame.src = url(it);
    head.className = '';
    head.innerHTML = '<span class="mkt m-' + g.market + '">' + g.market + '</span>' +
      '<span>' + g.name + '</span><span class="dt">' + it.date + '</span>';
    var prev = document.querySelector('.item.on');
    if (prev) prev.classList.remove('on');
    if (el) el.classList.add('on');
    /* 手机上选完自动收起目录，直接看正文 */
    if (window.innerWidth <= 780) showList(false);
  }

  var firstPick = null;
  var freshest = null; // 默认打开「最近生成」的那一份

  D.groups.forEach(function (g) {
    var sec = document.createElement('div');
    sec.className = 'group';
    var gh = document.createElement('div');
    gh.className = 'g-head';
    gh.innerHTML = '<span class="mkt m-' + g.market + '">' + g.market + '</span><b>' + g.name + '</b><em>' + g.time + '</em>';
    sec.appendChild(gh);

    if (!g.items.length) {
      var em = document.createElement('div');
      em.className = 'empty';
      em.textContent = '暂无纪要产出';
      sec.appendChild(em);
    } else {
      g.items.forEach(function (it) {
        total++;
        var el = document.createElement('button');
        el.className = 'item';
        el.type = 'button';
        el.innerHTML = '<span class="d">' + (it.date || '').slice(5) + '</span>' +
          '<span class="h">' + hhmm(it) + '</span>' +
          '<span class="t">' + cleanTitle(it.title) + '</span>';
        el.title = it.title + '\n' + (it.summary || '');
        el.addEventListener('click', function () { open(it, g, el); });
        sec.appendChild(el);
        rows.push({
          el: el, sec: sec,
          hay: ((it.title || '') + ' ' + (it.summary || '') + ' ' + (it.date || '')).toLowerCase()
        });
        if (!firstPick) firstPick = { it: it, g: g, el: el };
        var ts = it.ts || (it.date ? Date.parse(it.date) : 0);
        if (!freshest || ts > freshest.ts) freshest = { it: it, g: g, el: el, ts: ts };
      });
    }
    list.appendChild(sec);
  });

  /* ---- 搜索：按标题 / 摘要 / 日期实时过滤，空组一起收起 ---- */
  function applyFilter() {
    var kw = (q && q.value || '').trim().toLowerCase();
    var hit = 0;
    rows.forEach(function (r) {
      var ok = !kw || r.hay.indexOf(kw) > -1;
      r.el.style.display = ok ? '' : 'none';
      if (ok) hit++;
    });
    /* 逐组判断是否还有可见条目 */
    Array.prototype.forEach.call(document.querySelectorAll('.group'), function (sec) {
      var any = Array.prototype.some.call(sec.querySelectorAll('.item'), function (b) {
        return b.style.display !== 'none';
      });
      sec.classList.toggle('hide', kw ? !any : false);
    });
    cnt.textContent = kw
      ? '命中 ' + hit + ' 份'
      : total + ' 份 · ' + groupCount + ' 类 · 更新 ' + (D.updated || '');
  }
  if (q) q.addEventListener('input', applyFilter);

  cnt.textContent = total + ' 份 · ' + groupCount + ' 类 · 更新 ' + (D.updated || '');
  if (dirNum) dirNum.textContent = total;
  if (moreText) moreText.textContent = '点列表展开 · 共 ' + total + ' 份纪要（' + groupCount + ' 类）';

  /* ---- 手机端 目录/正文 切换：三个入口都能用 ---- */
  if (toggle) toggle.addEventListener('click', function () {
    showList(layout && layout.classList.contains('side-hidden'));
  });
  if (moreBar) moreBar.addEventListener('click', function () { showList(true); });
  if (sideClose) sideClose.addEventListener('click', function () { showList(false); });

  var pick = freshest || firstPick;
  if (pick) open(pick.it, pick.g, pick.el);
})();
