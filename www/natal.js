/* =========================================================
   MODO NATAL - Horta Feliz
   Como usar: adicione antes do </body> do index.html:
   <script src="natal.js"></script>
   Para desligar depois do evento: NATAL.enabled = false (ou remova o script)
   ========================================================= */
(function () {
  const NATAL = {
    enabled: typeof isNatal === "function" ? isNatal() : true,
    snowFlakes: 140, // quantidade de flocos
    snowSpeed: 1, // 0.5 = lento, 2 = rápido
    lights: true, // pisca-pisca no topo
    tint: true, // leve tom frio de inverno sobre o cenário
  };
  window.NATAL = NATAL;
  if (!NATAL.enabled) return;

  /* ---------- CSS ---------- */
  const css = `
  #natal-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50}
  #natal-tint{position:fixed;inset:0;pointer-events:none;z-index:49;
    background:
      radial-gradient(ellipse at center, rgba(255,255,255,0) 55%, rgba(120,170,230,.22) 100%),
      linear-gradient(rgba(190,220,255,.14), rgba(190,220,255,.14));
    mix-blend-mode:screen}
  #natal-lights{position:fixed;top:0;left:0;width:100%;height:70px;pointer-events:none;z-index:51}
  #natal-lights svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .natal-bulb{position:absolute;width:12px;height:16px;border-radius:50% 50% 55% 55%;
    transform:translate(-50%,0);animation:natalBlink 1.6s infinite ease-in-out}
  .natal-bulb::before{content:"";position:absolute;left:50%;top:-4px;width:6px;height:5px;
    background:#3a3a3a;border-radius:1px;transform:translateX(-50%)}
  @keyframes natalBlink{
    0%,100%{opacity:1;filter:brightness(1.25)}
    50%{opacity:.35;filter:brightness(.7);box-shadow:none}
  }`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- TOM FRIO ---------- */
  if (NATAL.tint) {
    const t = document.createElement("div");
    t.id = "natal-tint";
    document.body.appendChild(t);
  }

  /* ---------- NEVE ---------- */
  const canvas = document.createElement("canvas");
  canvas.id = "natal-snow";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  let W = 0,
    H = 0,
    flakes = [];

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  function newFlake(randomY) {
    return {
      x: Math.random() * W,
      y: randomY ? Math.random() * H : -10,
      r: Math.random() * 2.6 + 1,
      vy: Math.random() * 0.9 + 0.5,
      sway: Math.random() * 0.02 + 0.005,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.5 + 0.4,
    };
  }
  for (let i = 0; i < NATAL.snowFlakes; i++) flakes.push(newFlake(true));

  let running = true;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) requestAnimationFrame(draw);
  });

  function draw() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.phase += f.sway;
      f.y += f.vy * NATAL.snowSpeed;
      f.x += Math.sin(f.phase) * 0.6;
      if (f.y > H + 10 || f.x < -10 || f.x > W + 10)
        Object.assign(f, newFlake(false));
      ctx.beginPath();
      ctx.fillStyle = "rgba(255,255,255," + f.alpha + ")";
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  /* ---------- PISCA-PISCA ---------- */
  if (NATAL.lights) {
    const box = document.createElement("div");
    box.id = "natal-lights";
    document.body.appendChild(box);
    const colors = ["#ff3b3b", "#ffd23b", "#3bff6a", "#3bb4ff", "#ff7ad9"];

    function buildLights() {
      box.innerHTML = "";
      const w = window.innerWidth;
      const seg = 220; // largura de cada "arco" do fio
      const n = Math.ceil(w / seg);
      const sag = 28; // quanto o fio cai no meio
      let path = "M0,6";
      for (let i = 0; i < n; i++) {
        const x0 = i * seg,
          x1 = (i + 1) * seg;
        path += ` Q${(x0 + x1) / 2},${6 + sag * 2} ${x1},6`;
      }
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.innerHTML = `<path d="${path}" fill="none" stroke="#1f2b1f" stroke-width="2"/>`;
      box.appendChild(svg);

      // lâmpadas ao longo da curva
      const perSeg = 6;
      let idx = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 1; j <= perSeg; j++) {
          const t = j / (perSeg + 1);
          const x = i * seg + t * seg;
          const y = 6 + 2 * sag * t * (1 - t) * 2 * 0.5 * 2; // aproxima a curva quadrática
          const b = document.createElement("div");
          const c = colors[idx % colors.length];
          b.className = "natal-bulb";
          b.style.left = x + "px";
          b.style.top = y + "px";
          b.style.background = c;
          b.style.boxShadow = `0 0 10px 3px ${c}`;
          b.style.animationDelay = (idx % 5) * 0.32 + "s";
          box.appendChild(b);
          idx++;
        }
      }
    }
    buildLights();
    let rt;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(buildLights, 150);
    });
  }
})();
