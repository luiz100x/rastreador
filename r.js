/* Rastreador 100x · pixel da página (igual ao script da UTMify).
   Colar antes do </body> de toda página de vendas, VSL ou quiz:
   <script src="r.js" defer></script>
   O que faz: guarda as UTMs e o fbclid do anúncio (30 dias) e coloca tudo em
   cada link de checkout (Cakto, Kiwify, Hotmart, etc.) e de WhatsApp, junto com
   o sck/src. Assim o webhook da venda volta dizendo de qual anúncio ela veio.
   Domínios próprios (outras páginas do funil, em outro endereço) também recebem
   as UTMs: <script src="r.js" data-proprios="luiz100x.github.io,meusite.com" defer>
   ou window.R100X_PROPRIOS = ["meusite.com"] antes do script.
   Lugar do funil (r5): <a href="https://pay..." data-lugar="popup"> manda src=popup|<utm_content>
   (e o mesmo no sck). Página de voltar: window.R100X_LUGAR = "voltar" antes do script vale
   para todos os links de checkout dela que não tiverem data-lugar.
   Visita de teste (r7): abra a página com ?teste=1 (junto das UTMs do anúncio). O r.js avisa o
   painel (tela Teste) na visita e no clique do checkout, com campanha, anúncio e src.
   Endereço da função: data-medir="https://<projeto>.supabase.co/functions/v1/medir" ou window.R100X_MEDIR. */
(function () {
  var CHAVES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "mlid", "src", "sck"];
  var CHECKOUT = /cakto|kiwify|hotmart|eduzz|monetizze|perfectpay|kirvano|ticto|braip|greenn|lastlink|attractpay|pay\.|checkout|wa\.me|whatsapp/i;
  var GUARDA = "r100x", DIAS = 30;
  var eu = document.currentScript || document.querySelector("script[data-proprios]");
  var PROPRIOS = window.R100X_PROPRIOS || (eu && eu.getAttribute("data-proprios")) || "luiz100x.github.io";
  if (typeof PROPRIOS === "string") PROPRIOS = PROPRIOS.split(",");
  PROPRIOS = PROPRIOS.map(function (x) { return String(x).trim().toLowerCase(); }).filter(Boolean);
  function proprio(host) { host = host.toLowerCase(); return PROPRIOS.some(function (p) { return host === p || host.slice(-p.length - 1) === "." + p; }); }
  // corta no tamanho sem perder o "|id" do fim (nome|id do anúncio)
  function corta(t, n) { if (t.length <= n) return t; var m = t.match(/\|\d{6,}\s*$/); return m && m[0].length < n ? t.slice(0, n - m[0].length) + m[0] : t.slice(0, n); }
  var u = new URL(location.href), salvo = {};
  try { salvo = JSON.parse(localStorage.getItem(GUARDA) || "{}"); } catch (e) {}
  if (salvo.t && Date.now() - salvo.t > DIAS * 864e5) salvo = {};
  var veio = false;
  // chegou por um anúncio novo (utm_* ou fbclid): apaga a origem antiga inteira (sem misturar UTM de dois anúncios)
  var novaOrigem = CHAVES.some(function (k) { return (/^utm_/.test(k) || k === "fbclid") && u.searchParams.get(k); });
  if (novaOrigem) CHAVES.forEach(function (k) { delete salvo[k]; });
  CHAVES.forEach(function (k) { var v = u.searchParams.get(k); if (v) { salvo[k] = v; veio = true; } });
  if (veio || !salvo.t) salvo.t = Date.now();
  // src/sck: se não veio, leva o anúncio (nome|id) para a venda voltar com a origem
  // veio por outro anúncio: o src/sck acompanham (a não ser que a URL já traga os próprios)
  if (novaOrigem && !u.searchParams.get("src")) delete salvo.src;
  if (novaOrigem && !u.searchParams.get("sck")) delete salvo.sck;
  if (!salvo.src && (salvo.utm_campaign || salvo.utm_content)) salvo.src = corta(salvo.utm_content || salvo.utm_campaign, 120); // anúncio nome|id: liga a venda ao gasto
  if (!salvo.sck && salvo.src) salvo.sck = salvo.src;
  // r7: visita de teste (?teste=1), lida ANTES de marcar os links (senão o "teste|" não entra no src)
  if (u.searchParams.get("teste") === "1") { salvo.teste = 1; salvo.sid = salvo.sid || Math.random().toString(36).slice(2, 10); }
  else if (novaOrigem) { delete salvo.teste; delete salvo.sid; }
  try { localStorage.setItem(GUARDA, JSON.stringify(salvo)); } catch (e) {}

  // devolve o endereço com as UTMs (serve para link, formulário e botão que muda de página por código)
  var LUGAR_PAGINA = window.R100X_LUGAR ? String(window.R100X_LUGAR) : "";
  var TOKEN = /^k[0-9a-f]{12}$/;
  function limpaLugar(l) { return String(l || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30); }
  // src = <lugar>|<utm_content>; o sck leva o token do WhatsApp (se houver) para o webhook achar o clique
  function comLugar(d, lugar) {
    lugar = limpaLugar(lugar); if (!lugar) return;
    var base = salvo.utm_content || (salvo.src && !TOKEN.test(salvo.src) ? salvo.src.replace(/^[a-z0-9_-]+\|(?=.*\|)/i, "") : "") || salvo.utm_campaign || "";
    var src = corta(lugar + (base ? "|" + base : ""), 120);
    d.searchParams.set("src", src);
    d.searchParams.set("sck", salvo.sck && TOKEN.test(salvo.sck) ? lugar + "|" + salvo.sck : src);
  }
  function link(href, lugar) {
    try {
      var d = new URL(href, location.href), srcProprio = d.searchParams.get("src"), zap = /wa\.me|whatsapp/i.test(d.host);
      var meu = d.host !== location.host && proprio(d.host); // outra página minha: leva as UTMs
      if (!meu && (!CHECKOUT.test(d.href) || d.host === location.host && !/checkout/i.test(d.pathname))) return href;
      if (zap) { // no WhatsApp vai um código curto no fim da mensagem
        var cod = salvo.utm_content ? " [" + salvo.utm_content + "]" : "";
        if (cod && d.searchParams.get("text") && d.searchParams.get("text").indexOf(cod) < 0) d.searchParams.set("text", d.searchParams.get("text") + cod);
      } else {
        CHAVES.forEach(function (k) { if (salvo[k] && !d.searchParams.get(k)) d.searchParams.set(k, salvo[k]); });
        // botões diferentes (plano, pop-up, voltar) mantêm o src próprio se já tiverem
        // data-lugar vale sempre; o R100X_LUGAR da página só nos links sem src próprio
        if (!meu && lugar) comLugar(d, lugar);
        else if (!meu && LUGAR_PAGINA && !srcProprio) comLugar(d, LUGAR_PAGINA);
        // r7: visita de teste: src/sck com "teste|" na frente, para a venda entrar como teste
        if (!meu && salvo.teste) ["src", "sck"].forEach(function (k) { var x = d.searchParams.get(k); if (x && !/^teste\|/.test(x)) d.searchParams.set(k, corta("teste|" + x, 120)); });
      }
      return d.toString();
    } catch (e) { return href; }
  }
  function marcar(a) {
    if (!a || !a.href || a.dataset.r100x === a.href) return; // o link mudou (plano, pop-up): marca de novo
    var novo = link(a.href, a.getAttribute("data-lugar")); if (novo !== a.href) a.href = novo; a.dataset.r100x = a.href;
  }
  function marcarForm(f) {
    if (!f.action || f.dataset.r100x === f.action) return;
    var novo = link(f.action, f.getAttribute("data-lugar")); if (novo !== f.action) f.action = novo; f.dataset.r100x = f.action;
  }
  function tudo() {
    Array.prototype.forEach.call(document.querySelectorAll("a[href]"), marcar);
    Array.prototype.forEach.call(document.querySelectorAll("form[action]"), marcarForm);
  }
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); if (a) marcar(a); }, true);
  if (document.readyState !== "loading") tudo(); else document.addEventListener("DOMContentLoaded", tudo);
  var espera; new MutationObserver(function () { clearTimeout(espera); espera = setTimeout(tudo, 200); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "action"] });
  document.addEventListener("submit", function (e) { if (e.target && e.target.action) marcarForm(e.target); }, true);
  // r7: visita de teste (?teste=1): avisa o painel na visita e no clique do checkout. Fora do teste, não manda nada
  var MEDIR = window.R100X_MEDIR || (eu && eu.getAttribute("data-medir")) || "https://ijgiuailawfjhundgosr.supabase.co/functions/v1/medir";
  // (r7) o "teste" é lido antes de marcar os links: ver o começo do arquivo
  var ultimoAviso = "";
  function avisoTeste(tipo, destino) {
    if (!salvo.teste) return;
    var chave = tipo + "|" + String(destino || "").split("?")[0]; // r7: um aviso por checkout, mesmo com clique duplo ou r100x.link + clique
    if (tipo === "checkout" && chave === ultimoAviso) return; ultimoAviso = chave;
    var c = JSON.stringify({ teste: true, tipo: tipo, pagina: location.href, destino: destino || "", sid: salvo.sid, utm_source: salvo.utm_source, utm_campaign: salvo.utm_campaign, utm_medium: salvo.utm_medium, utm_content: salvo.utm_content, src: salvo.src });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon(MEDIR + "/t", c))) fetch(MEDIR + "/t", { method: "POST", body: c, keepalive: true }); } catch (e) {}
  }
  avisoTeste("visita");
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); if (a && CHECKOUT.test(a.href) && !proprio(new URL(a.href, location.href).host)) avisoTeste("checkout", a.href); }, true);
  // r10: funil da página, só contagem (sem nome, sem IP, sem identificador): visita, viu a oferta e o 1º botão de checkout.
  // Cada etapa conta uma vez por aba e página. Teste (?teste=1) e robô não contam. Oferta = [data-r100x-oferta] ou o botão com data-lugar de preço
  var ROBO = navigator.webdriver || /bot|crawl|spider|facebookexternalhit|headless|lighthouse/i.test(navigator.userAgent);
  function passo(etapa, lugar) {
    if (salvo.teste || ROBO || !/^https?:$/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return;
    var k = "r100x_" + etapa + location.pathname;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) { if (passo[k]) return; } passo[k] = 1;
    var fuso = ""; try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    var c = JSON.stringify({ etapa: etapa, pagina: location.origin + location.pathname, lugar: lugar || "", fuso: fuso, utm_campaign: salvo.utm_campaign, utm_content: salvo.utm_content });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon(MEDIR + "/f", c))) fetch(MEDIR + "/f", { method: "POST", body: c, keepalive: true }); } catch (e) {}
  }
  function olhaOferta() {
    var alvo = document.querySelector("[data-r100x-oferta]") || document.querySelector('[data-lugar*="preco"],[data-lugar*="precio"]');
    if (!alvo || !window.IntersectionObserver) return;
    var o = new IntersectionObserver(function (l) { if (l.some(function (x) { return x.isIntersecting; })) { passo("oferta"); o.disconnect(); } }, { threshold: 0.5 }); o.observe(alvo);
  }
  passo("visita");
  if (document.readyState !== "loading") olhaOferta(); else document.addEventListener("DOMContentLoaded", olhaOferta);
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); try { if (a && CHECKOUT.test(a.href) && !proprio(new URL(a.href, location.href).host)) passo("checkout", a.getAttribute("data-lugar") || LUGAR_PAGINA); } catch (x) {} }, true);
  // botão que vai para o checkout por código: location.href = r100x.link("https://pay.cakto.com.br/...", "popup")
  window.r100x = { dados: salvo, link: function (h, l) { var d = link(h, l); avisoTeste("checkout", d); try { if (CHECKOUT.test(d) && !proprio(new URL(d, location.href).host)) passo("checkout", l || LUGAR_PAGINA); } catch (e) {} return d; } };
})();
