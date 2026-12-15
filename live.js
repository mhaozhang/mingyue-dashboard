/* 自动生成，请勿手改。源：refresh-quotes.mjs */
window.LIVE = {"at":"2026-12-15 10:19","end":"2026-12-14","pxDate":{"cn":"2026-12-14","hk":"2026-12-14","us":"2026-12-14"},"px":{"SNDK":{"p":86.2,"c":0.71},"MU":{"p":739.65,"c":-2.26},"SKHY":{"p":124.14,"c":-3.66},"WDC":{"p":315.35,"c":3.77},"STX":{"p":525.71,"c":3.17},"P":{"p":107.22,"c":1.89},"LITE":{"p":575.05,"c":0.05},"COHR":{"p":252.12,"c":-1.45},"AAOI":{"p":32.97,"c":-5.77},"AVGO":{"p":348.12,"c":-0.76},"MRVL":{"p":147.51,"c":-0.91},"CIEN":{"p":249.96,"c":2.86},"FN":{"p":315.9,"c":-5.11},"GLW":{"p":100.25,"c":-1.6},"CRDO":{"p":83.7,"c":-5.31},"AXTI":{"p":32.41,"c":-3.71},"POET":{"p":3.73,"c":-4.48},"NOK":{"p":7.49,"c":0.27},"AMD":{"p":408.5,"c":-2.8},"INTC":{"p":51.86,"c":-5.11},"QCOM":{"p":148.35,"c":-4.69},"ARM":{"p":151.9,"c":-3.22},"TSM":{"p":323.2,"c":-2.35},"ASML":{"p":1271.57,"c":-3.16},"KLAC":{"p":135.3,"c":-4.79},"LRCX":{"p":174.49,"c":-4.21},"AMAT":{"p":297.27,"c":-4.07},"ON":{"p":61,"c":-4.34},"DELL":{"p":298.61,"c":-0.73},"SMCI":{"p":21.2,"c":-1.76},"VRT":{"p":170.58,"c":-0.99},"TSEM":{"p":125.53,"c":-2.58},"NVTS":{"p":6.66,"c":-4.31},"NVDA":{"p":123.62,"c":-3.07},"AAPL":{"p":332.67,"c":-1.77},"MSFT":{"p":428.19,"c":-2.66},"GOOGL":{"p":266.59,"c":-0.84},"AMZN":{"p":253.28,"c":0.35},"META":{"p":659.14,"c":-4.03},"TSLA":{"p":362.57,"c":3.84},"SPCX":{"p":146.95,"c":1.51},"CRWV":{"p":39.55,"c":-2.94},"NBIS":{"p":84.4,"c":0.13},"IREN":{"p":11.54,"c":-4.31},"ORCL":{"p":98.6,"c":1.46}},"bench":{"cn":{"date":"2026-12-14","close":{"000001.SH":3632.59,"000688.SH":1333.12}},"us":{"date":"2026-12-14","close":{"SMH":414.88,"SOXX":129.36,"QQQ":631.8}}}};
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
