/*!
 * Cena za sztukę przy produktach sprzedawanych w paczkach („Paczka 25 szt.” → „0,99 zł / szt.”).
 *
 *   <span class="price">24,75 zł</span>
 *   <span data-cena-za-sztuke data-cena-z=".price" data-sztuk="25"></span>
 *   <script src="cena-za-sztuke.js" defer></script>
 * Liczba sztuk może też pochodzić z nazwy wariantu: data-sztuk-z=".variant-name" (szuka „25 szt.”).
 */
(function () {
  "use strict";
  function liczba(t) { var c = String(t || "").replace(/[^\d,.-]/g, ""); if (c.indexOf(",") > -1 && c.indexOf(".") > -1) c = c.replace(/\./g, "").replace(",", "."); else c = c.replace(",", "."); return parseFloat(c) || 0; }
  function odswiez(el) {
    var cena = liczba((document.querySelector(el.dataset.cenaZ) || {}).textContent);
    var sztuk = +el.dataset.sztuk || 0;
    if (!sztuk && el.dataset.sztukZ) { var m = ((document.querySelector(el.dataset.sztukZ) || {}).textContent || "").match(/(\d+)\s*szt/i); sztuk = m ? +m[1] : 0; }
    el.textContent = cena && sztuk > 1 ? new Intl.NumberFormat("pl-PL", { style: "currency", currency: el.dataset.waluta || "PLN" }).format(cena / sztuk) + " / szt." : "";
  }
  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cena-za-sztuke]"), function (el) {
      odswiez(el);
      var cel = document.querySelector(el.dataset.cenaZ); // cena zmienia się po wyborze wariantu
      if (cel && window.MutationObserver) new MutationObserver(function () { odswiez(el); }).observe(cel, { childList: true, characterData: true, subtree: true });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
