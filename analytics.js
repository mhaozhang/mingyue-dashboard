/*!
 * 访问统计（51.LA）
 * ------------------------------------------------------------------
 * 配置：把 51.LA 后台「统计代码」里的 id / ck 填到下面
 *   - id 必填；ck 留空则自动使用 id
 *   - 未填 id 时：本文件不做任何事，不发任何请求
 * ------------------------------------------------------------------
 * 已在以下页面引用：index.html / notes.html / dram.html / lyte.html / viewer.html
 * 关键保护：iframe 内（notes.html 的内容页 viewer.html）不计数，避免 PV 翻倍
 */
window.MY_ANALYTICS = window.MY_ANALYTICS || {
  la: {
    id: '3Rb1NJixxbRfh8XF',   // 51.LA 站点 ID
    ck: '3Rb1NJixxbRfh8XF'    // 校验码
  }
};

(function () {
  var cfg = window.MY_ANALYTICS && window.MY_ANALYTICS.la;
  if (!cfg || !cfg.id) return;                       // 未配置：静默退出

  // 被 iframe 嵌入时不统计（否则父页 + 内容页会各记一次 PV）
  try {
    if (window.self !== window.top) return;
  } catch (e) {
    return;                                          // 跨域访问 window.top 抛错，同样视为 iframe
  }

  var s = document.createElement('script');
  s.id = 'LA_COLLECT';
  s.charset = 'UTF-8';
  s.async = true;
  s.src = 'https://sdk.51.la/js-sdk-pro.min.js';
  s.onload = function () {
    if (window.LA && typeof window.LA.init === 'function') {
      try {
        window.LA.init({
          id: cfg.id,
          ck: cfg.ck || cfg.id,
          autoTrack: true,    // 自动记录页面浏览
          hashMode: false     // 看板的 #k=代码 是弹窗深链，不当作独立页面
        });
      } catch (e) { /* 统计异常不影响看板 */ }
    }
  };
  s.onerror = function () { /* SDK 拉取失败静默忽略 */ };
  document.head.appendChild(s);

  // 访问告知（合规）：仅在统计真正启用时出现在页脚
  function notice() {
    var f = document.querySelector('footer');
    if (!f || f.querySelector('.an-tip')) return;
    var tip = document.createElement('div');
    tip.className = 'an-tip';
    tip.style.cssText = 'margin-top:10px;font-size:11px;opacity:.5;line-height:1.6';
    tip.textContent = '本页使用 51.LA 统计访问量，会记录访问 IP 及归属地区。';
    f.appendChild(tip);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', notice);
  } else {
    notice();
  }
})();
