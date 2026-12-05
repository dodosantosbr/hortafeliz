/* ===========================================================
   Horta Feliz - config.js  (configuração do JOGO)
   Carregar ANTES dos outros scripts no index.html:
     <script src="config.js"></script>
   Aqui vai só o endereço do servidor. NUNCA coloque senhas ou
   segredos neste arquivo: qualquer pessoa consegue abri-lo.
   =========================================================== */
(function () {
  /* ---------- EDITE SÓ ESTAS LINHAS ---------- */

  /* Navegador no PC (testes) */
  var URL_NAVEGADOR = "http://localhost:3000";

  /* App Android (Capacitor). Escolha UMA:
       Emulador Android ......... "http://10.0.2.2:3000"
       Celular real, mesmo Wi-Fi  "http://192.168.x.x:3000"  (IP do PC, rode ipconfig)
  */
  var URL_ANDROID = "http://10.0.2.2:3000";

  /* Quando o servidor estiver online (HTTPS), coloque aqui.
     Se preenchido, ele passa a valer em TODOS os casos. */
  var URL_PRODUCAO = "";

  /* ------------------------------------------- */

  var plataforma = "web";
  try {
    if (
      window.Capacitor &&
      typeof window.Capacitor.getPlatform === "function"
    ) {
      plataforma =
        window.Capacitor.getPlatform(); /* "android", "ios" ou "web" */
    }
  } catch (e) {}

  var url =
    URL_PRODUCAO || (plataforma === "android" ? URL_ANDROID : URL_NAVEGADOR);

  window.HF_CONFIG = {
    API_URL: url,

    /* tempo máximo de espera por uma resposta do servidor (ms) */
    TIMEOUT: 10000,
  };
})();
