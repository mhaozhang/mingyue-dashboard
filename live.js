/* 自动生成，请勿手改。源：refresh-quotes.mjs */
window.LIVE = {"at":"2026-12-14 10:11","end":"2026-12-11","pxDate":{"cn":"2026-12-11","hk":"2026-12-11","us":"2026-12-11"},"px":{"SNDK":{"p":85.59,"c":0.19},"MU":{"p":756.75,"c":6.62},"SKHY":{"p":128.85,"c":3.39},"WDC":{"p":303.89,"c":2.41},"STX":{"p":509.54,"c":0.98},"P":{"p":105.23,"c":-3.53},"LITE":{"p":574.78,"c":4.01},"COHR":{"p":255.83,"c":6.96},"AAOI":{"p":34.99,"c":1.54},"AVGO":{"p":350.8,"c":8.72},"MRVL":{"p":148.86,"c":2.54},"CIEN":{"p":243.01,"c":4.04},"FN":{"p":332.9,"c":2.18},"GLW":{"p":101.88,"c":0.83},"CRDO":{"p":88.39,"c":1.86},"AXTI":{"p":33.66,"c":3.03},"POET":{"p":3.91,"c":-0.13},"NOK":{"p":7.47,"c":-0.93},"AMD":{"p":420.28,"c":3.15},"INTC":{"p":54.65,"c":2.57},"QCOM":{"p":155.65,"c":2.43},"ARM":{"p":156.95,"c":3.18},"TSM":{"p":330.97,"c":2.07},"ASML":{"p":1313.11,"c":5.3},"KLAC":{"p":142.1,"c":4.29},"LRCX":{"p":182.15,"c":2.41},"AMAT":{"p":309.87,"c":4.37},"ON":{"p":63.77,"c":3.41},"DELL":{"p":300.8,"c":-8.85},"SMCI":{"p":21.58,"c":-3.53},"VRT":{"p":172.29,"c":1.07},"TSEM":{"p":128.85,"c":6.1},"NVTS":{"p":6.96,"c":0.87},"NVDA":{"p":127.53,"c":1.56},"AAPL":{"p":338.65,"c":-0.81},"MSFT":{"p":439.91,"c":-0.38},"GOOGL":{"p":268.85,"c":-1.15},"AMZN":{"p":252.39,"c":1},"META":{"p":687.34,"c":5.85},"TSLA":{"p":349.17,"c":0.37},"SPCX":{"p":144.76,"c":3.98},"CRWV":{"p":40.75,"c":-7.24},"NBIS":{"p":84.29,"c":-6.58},"IREN":{"p":12.06,"c":-12.23},"ORCL":{"p":97.18,"c":0.43}},"bench":{"cn":{"date":"2026-12-11","close":{"000001.SH":3629.1,"000688.SH":1347.97}},"us":{"date":"2026-12-11","close":{"SMH":427.03,"SOXX":133.75,"QQQ":640.57}}}};
(function(){ if (typeof BENCH_RAW === 'undefined') return; var B = window.LIVE.bench || {}; var hit = [];
  ['cn','us'].forEach(function(k){ var d = B[k]; if (!d || !d.date) return; var raw = BENCH_RAW[k]; if (!raw) return;
    if (raw.datesDesc[0] >= d.date) return;
    raw.datesDesc.unshift(d.date);
    raw.series.forEach(function(s){ var v = d.close[s.code]; s.closeDesc.unshift(Number.isFinite(v) ? v : s.closeDesc[0]); });
    hit.push(k);
  });
  /* benchmarks.js 在加载时就已经把 BENCH 算好了，这里必须重建一次才会生效 */
  if (hit.length && typeof BENCH !== 'undefined' && typeof buildBench === 'function'){
    hit.forEach(function(k){ BENCH[k] = buildBench(k); });
  }
})();
