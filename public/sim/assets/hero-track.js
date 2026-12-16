// Sim hero: a hilly circuit drawn around the headline, with three cars lapping it.
// The loop is measured from the text, so it frames the words and never crosses them.
(function () {
  var hero = document.querySelector(".hero");
  var canvas = hero && hero.querySelector("canvas.track");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var back = document.createElement("canvas"); // the track itself, painted once per size
  var toggle = hero.querySelector(".track-toggle");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var TAU = Math.PI * 2, N = 900;
  var CARS = [
    { color: "#00d1da", at: 0.06, speed: 0.052 },
    { color: "#8b5cf6", at: 0.40, speed: 0.047 },
    { color: "#e879f9", at: 0.73, speed: 0.050 }
  ];
  var pts = [], len = [], total = 0, W = 0, H = 0, road = 26, dpr = 1;
  var paused = false, visible = true, frame = 0, last = 0, clock = 0;

  function box(sel) {
    var h = hero.getBoundingClientRect(), r = hero.querySelector(sel).getBoundingClientRect();
    return { left: r.left - h.left, right: r.right - h.left, top: r.top - h.top, bottom: r.bottom - h.top };
  }

  // Widest line of real text, not the width of its block.
  function textHalfWidth() {
    var widest = 0;
    ["h1", ".lead", ".ctas", ".eyebrow"].forEach(function (sel) {
      var range = document.createRange();
      range.selectNodeContents(hero.querySelector(sel));
      Array.prototype.forEach.call(range.getClientRects(), function (r) {
        var h = hero.getBoundingClientRect();
        widest = Math.max(widest, Math.abs(r.left - h.left - W / 2), Math.abs(r.right - h.left - W / 2));
      });
    });
    return widest;
  }

  function layout() {
    var h = hero.getBoundingClientRect();
    W = h.width; H = h.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    [canvas, back].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    var half = textHalfWidth(), cx = W / 2, cy, rx, ry, hill;
    var around = !window.matchMedia("(max-width: 1100px)").matches; // wide: room beside the words for the loop
    if (around) {
      var top = box(".eyebrow").top - 58, bottom = box(".ctas").bottom + 62;
      cy = (top + bottom) / 2; ry = (bottom - top) / 2;
      rx = Math.min(W / 2 - 46, Math.max(half + 110, W * 0.4));
      road = 26; hill = 13;
    } else { // narrow screens: a small circuit in its own strip under the buttons
      var gap = box(".track-strip");
      cy = (gap.top + gap.bottom) / 2; ry = (gap.bottom - gap.top) / 2 - 22;
      rx = W / 2 - 30;
      road = 16; hill = 9;
    }
    pts = []; len = [0]; total = 0;
    var p = around ? 0.34 : 0.7; // superellipse: squarer when it has to clear the text
    for (var i = 0; i <= N; i++) {
      var t = (i / N) * TAU, c = Math.cos(t), s = Math.sin(t);
      var wob = 1 + 0.018 * Math.sin(5 * t + 0.6);
      var x = cx + rx * wob * Math.sign(c) * Math.pow(Math.abs(c), around ? 0.42 : p);
      var y = cy + ry * Math.sign(s) * Math.pow(Math.abs(s), p);
      var z = hill * (Math.sin(3 * t + 1.1) + 0.6 * Math.sin(7 * t));
      pts.push({ x: x, y: y - z, gy: y + hill * 2.2, z: z });
      if (i) { total += Math.hypot(x - pts[i - 1].x, pts[i].y - pts[i - 1].y); len.push(total); }
    }
    paintTrack();
    draw();
  }

  function path(g, key) {
    g.beginPath();
    pts.forEach(function (p, i) { i ? g.lineTo(p.x, p[key]) : g.moveTo(p.x, p[key]); });
    g.closePath();
  }

  function paintTrack() {
    var g = back.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = g.lineCap = "round";
    // the ground under the road, and the struts that show how high it stands
    path(g, "gy"); g.strokeStyle = "rgba(124,92,255,.16)"; g.lineWidth = 1; g.stroke();
    g.strokeStyle = "rgba(255,255,255,.07)";
    for (var i = 0; i < N; i += 9) { g.beginPath(); g.moveTo(pts[i].x, pts[i].y); g.lineTo(pts[i].x, pts[i].gy); g.stroke(); }
    // kerbs, then asphalt laid over them
    path(g, "y");
    g.lineCap = "butt";
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = road + 6; g.stroke();
    g.setLineDash([10, 10]); g.strokeStyle = "#c92a3c"; g.stroke(); g.setLineDash([]);
    g.strokeStyle = "#161829"; g.lineWidth = road; g.stroke();
    g.setLineDash([6, 14]); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.stroke(); g.setLineDash([]);
  }

  function at(d) { // the point d pixels round the loop, with its heading
    d = ((d % total) + total) % total;
    var lo = 0, hi = N;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (len[m] <= d) lo = m; else hi = m; }
    var a = pts[lo], b = pts[hi], f = (d - len[lo]) / ((len[hi] - len[lo]) || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, a: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(back, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var s = road / 26;
    CARS.forEach(function (car) {
      var d = (car.at + clock * car.speed) * total;
      // tail light trail
      ctx.lineCap = "round";
      for (var k = 26; k > 0; k--) {
        var u = at(d - k * 6 * s), v = at(d - (k - 1) * 6 * s);
        ctx.globalAlpha = 0.55 * Math.pow(1 - k / 27, 1.6);
        ctx.strokeStyle = car.color; ctx.lineWidth = 6 * s;
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(v.x, v.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      var p = at(d);
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(s, s);
      ctx.shadowColor = car.color; ctx.shadowBlur = 16;
      ctx.fillStyle = "#05050a"; // wheels
      [[-11, -10], [-11, 5], [6, -10], [6, 5]].forEach(function (w) { ctx.fillRect(w[0], w[1], 8, 5); });
      ctx.fillStyle = car.color; // body
      ctx.beginPath(); ctx.moveTo(-13, -6); ctx.lineTo(7, -6); ctx.lineTo(15, -3); ctx.lineTo(15, 3); ctx.lineTo(7, 6); ctx.lineTo(-13, 6); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(-13, -8, 3, 16); // rear wing
      ctx.fillStyle = "#0b0c16"; ctx.fillRect(1, -3, 5, 6); // camera deck
      ctx.restore();
    });
  }

  function running() { return visible && !paused && !still.matches && !document.hidden; }
  function tick(now) {
    frame = 0;
    if (!running()) return;
    clock += Math.min(0.05, (now - last) / 1000 || 0); last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function go() {
    if (toggle) toggle.hidden = still.matches;
    if (running() && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }

  if (toggle) toggle.addEventListener("click", function () {
    paused = !paused;
    toggle.textContent = paused ? "▶ Play" : "❚❚ Pause";
    toggle.setAttribute("aria-label", paused ? "Play the track animation" : "Pause the track animation");
    go();
  });
  document.addEventListener("visibilitychange", go);
  still.addEventListener("change", function () { draw(); go(); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; go(); }).observe(hero);
  if ("ResizeObserver" in window) new ResizeObserver(function () { layout(); }).observe(hero);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { layout(); go(); });
})();
