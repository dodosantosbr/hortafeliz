/* ===========================================================
   Roça Feliz - menus-compacto.js
   Deixa TODOS os menus menores, com altura fixa e barra de
   rolagem, no estilo do Colheita Feliz (ícone + preço embaixo).
   Funciona no PC e no celular.

   Carregar POR ÚLTIMO, depois do menus-novos.js:
     <script src="menus-compacto.js"></script>
   =========================================================== */
(function () {
  "use strict";
  var css =
    /* janela menor, altura fixa: o conteúdo rola dentro */
    "#app .panel:not([data-p=entregas]){width:min(470px,94vw);height:min(430px,80vh);max-height:88vh;border-width:2px;border-radius:14px}" +
    /* título mais fino */
    "#app .phead{padding:4px 10px 4px 40px}" +
    "#app .phead h2,#app #ptitle{font-size:16px}" +
    "#app #pclose{width:26px;height:26px}" +
    "#app #pclose::before{font-size:13px}" +
    /* corpo rola */
    "#app .pbody{overflow-y:auto;overflow-x:hidden;padding:6px 8px 8px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#6fbf4a #e3f3d3}" +
    /* barra de rolagem visível e fácil de pegar */
    "#app .pbody::-webkit-scrollbar{width:10px}" +
    "#app .pbody::-webkit-scrollbar-track{background:#e3f3d3;border-radius:6px}" +
    "#app .pbody::-webkit-scrollbar-thumb{background:#6fbf4a;border:2px solid #e3f3d3;border-radius:6px}" +
    /* abas menores */
    ".mn-tabs{gap:3px;padding:0 2px}" +
    ".mn-tab{padding:5px 6px;font-size:12px;max-width:110px;border-radius:9px 9px 0 0}" +
    ".mn-tab[aria-pressed=true]{padding-bottom:7px}" +
    ".mn-board{padding:6px;border-radius:0 10px 10px 10px}" +
    ".mn-hint{font-size:11px;padding:3px 7px;margin-bottom:6px}" +
    /* grade densa: ícone + preço */
    ".mn-grid{grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px}" +
    ".mn-card{padding:5px 3px;gap:2px;border-radius:10px;border-width:2px}" +
    ".mn-ico{width:40px;height:40px;border-radius:9px}" +
    ".mn-emo{font-size:22px}" +
    ".mn-name{min-height:22px;font-size:10.5px}" +
    ".mn-price{padding:1px 6px;font-size:11px}" +
    ".mn-coin{width:10px;height:10px}" +
    ".mn-state{padding:2px 6px;font-size:10px}" +
    ".mn-lv{top:3px;left:3px;padding:1px 4px;font-size:9px}" +
    ".mn-qty{top:3px;right:3px;font-size:10px;padding:0 5px}" +
    ".mn-mini{padding:3px 0;font-size:10px}" +
    /* descrições longas somem (a grade fica curta como no original).
       Para voltar a ver o texto, apague a linha abaixo. */
    ".mn-sub{display:none}" +
    ".mn-foot{margin-top:6px;padding:5px 8px;font-size:12px}" +
    ".mn-main{padding:5px 10px;font-size:12px}" +
    /* demais painéis (listas, missões, amigos...) mais compactos */
    "#app .panel .item{padding:5px 8px;margin-bottom:5px;border-radius:10px;font-size:13px}" +
    "#app .panel .btn{padding:5px 10px;font-size:12px;min-height:0}" +
    /* celular deitado: ocupa quase toda a altura */
    "@media (orientation:landscape) and (max-height:520px){" +
    "#app .panel:not([data-p=entregas]){width:min(440px,70vw);height:92vh}" +
    ".mn-grid{grid-template-columns:repeat(auto-fill,minmax(68px,1fr))}" +
    ".mn-ico{width:34px;height:34px}}" +
    /* celular em pé */
    "@media (orientation:portrait) and (max-width:520px){" +
    "#app .panel:not([data-p=entregas]){width:96vw;height:72vh}}";

  var st = document.createElement("style");
  st.id = "menus-compacto";
  st.textContent = css;
  document.head.appendChild(st);
})();
