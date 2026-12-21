/* Rastreador 100x · pixel da página (igual ao script da UTMify).
   Colar antes do </body> de toda página de vendas, VSL ou quiz:
   <script src="r.js" defer></script>
   O que faz: guarda as UTMs e o fbclid do anúncio (30 dias) e coloca tudo em
   cada link de checkout (Cakto, Kiwify, Hotmart, etc.) e de WhatsApp, junto com
   o sck/src. Assim o webhook da venda volta dizendo de qual anúncio ela veio. */
(function () {
  var CHAVES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "mlid", "src", "sck"];
  var CHECKOUT = /cakto|kiwify|hotmart|eduzz|monetizze|perfectpay|kirvano|ticto|braip|greenn|lastlink|attractpay|pay\.|checkout|wa\.me|whatsapp/i;
  var GUARDA = "r100x", DIAS = 30;
  var u = new URL(location.href), salvo = {};
  try { salvo = JSON.parse(localStorage.getItem(GUARDA) || "{}"); } catch (e) {}
  if (salvo.t && Date.now() - salvo.t > DIAS * 864e5) salvo = {};
  var veio = false;
  // chegou por um anúncio novo: apaga a origem antiga inteira (sem misturar UTM de dois anúncios)
  if (CHAVES.some(function (k) { return u.searchParams.get(k); })) CHAVES.forEach(function (k) { delete salvo[k]; });
  CHAVES.forEach(function (k) { var v = u.searchParams.get(k); if (v) { salvo[k] = v; veio = true; } });
  if (veio || !salvo.t) salvo.t = Date.now();
  // src/sck: se não veio, leva o anúncio (nome|id) para a venda voltar com a origem
  // veio por outro anúncio: o src/sck acompanham (a não ser que a URL já traga os próprios)
  if (veio && !u.searchParams.get("src")) delete salvo.src;
  if (veio && !u.searchParams.get("sck")) delete salvo.sck;
  if (!salvo.src && (salvo.utm_campaign || salvo.utm_content)) salvo.src = (salvo.utm_content || salvo.utm_campaign).slice(0, 120); // anúncio nome|id: liga a venda ao gasto
  if (!salvo.sck && salvo.src) salvo.sck = salvo.src;
  try { localStorage.setItem(GUARDA, JSON.stringify(salvo)); } catch (e) {}

  // devolve o endereço com as UTMs (serve para link, formulário e botão que muda de página por código)
  function link(href) {
    try {
      var d = new URL(href, location.href), zap = /wa\.me|whatsapp/i.test(d.host);
      if (!CHECKOUT.test(d.href) || d.host === location.host && !/checkout/i.test(d.pathname)) return href;
      if (zap) { // no WhatsApp vai um código curto no fim da mensagem
        var cod = salvo.utm_content ? " [" + salvo.utm_content + "]" : "";
        if (cod && d.searchParams.get("text") && d.searchParams.get("text").indexOf(cod) < 0) d.searchParams.set("text", d.searchParams.get("text") + cod);
      } else {
        CHAVES.forEach(function (k) { if (salvo[k] && !d.searchParams.get(k)) d.searchParams.set(k, salvo[k]); });
        // botões diferentes (plano, pop-up, voltar) mantêm o src próprio se já tiverem
      }
      return d.toString();
    } catch (e) { return href; }
  }
  function marcar(a) {
    if (!a || !a.href || a.dataset.r100x === a.href) return; // o link mudou (plano, pop-up): marca de novo
    var novo = link(a.href); if (novo !== a.href) a.href = novo; a.dataset.r100x = a.href;
  }
  function marcarForm(f) {
    if (!f.action || f.dataset.r100x === f.action) return;
    var novo = link(f.action); if (novo !== f.action) f.action = novo; f.dataset.r100x = f.action;
  }
  function tudo() {
    Array.prototype.forEach.call(document.querySelectorAll("a[href]"), marcar);
    Array.prototype.forEach.call(document.querySelectorAll("form[action]"), marcarForm);
  }
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); if (a) marcar(a); }, true);
  if (document.readyState !== "loading") tudo(); else document.addEventListener("DOMContentLoaded", tudo);
  var espera; new MutationObserver(function () { clearTimeout(espera); espera = setTimeout(tudo, 200); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "action"] });
  document.addEventListener("submit", function (e) { if (e.target && e.target.action) marcarForm(e.target); }, true);
  // botão que vai para o checkout por código: location.href = r100x.link("https://pay.cakto.com.br/...")
  window.r100x = { dados: salvo, link: link };
})();
