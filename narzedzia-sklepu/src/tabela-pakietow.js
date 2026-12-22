/*!
 * Tabela pakietów (progi ilościowe) — Shoper / Shopify / dowolny sklep.
 * Pokazuje pod ceną tabelę: ilość → cena za sztukę → rabat → razem.
 * Klik w wiersz ustawia ilość w polu „ilość” sklepu.
 *
 * Użycie (w szablonie sklepu, na karcie produktu):
 *   <div data-tabela-pakietow
 *        data-cena="2.49"                 // cena za 1 szt. (albo data-cena-z=".price" — selektor elementu z ceną)
 *        data-progi="1:0,10:5,50:12,100:18,500:25"   // ilość:rabat%
 *        data-ilosc="input[name=quantity]" // selektor pola ilości w Twoim sklepie
 *        data-waluta="PLN"></div>
 *   <script src="tabela-pakietow.js" defer></script>
 */
(function () {
  "use strict";
  function liczba(text) {
    var clean = String(text || "").replace(/[^\d,.-]/g, "");
    if (clean.indexOf(",") > -1 && clean.indexOf(".") > -1) clean = clean.replace(/\./g, "").replace(",", ".");
    else clean = clean.replace(",", ".");
    return parseFloat(clean) || 0;
  }
  function zl(value, waluta) {
    return new Intl.NumberFormat("pl-PL", { style: "currency", currency: waluta || "PLN" }).format(value);
  }
  function zbuduj(box) {
    var cena = box.dataset.cenaZ ? liczba((document.querySelector(box.dataset.cenaZ) || {}).textContent) : liczba(box.dataset.cena);
    var waluta = box.dataset.waluta || "PLN";
    var progi = (box.dataset.progi || "1:0").split(",").map(function (p) { var a = p.split(":"); return { ile: parseInt(a[0], 10), rabat: parseFloat(a[1] || "0") }; })
      .filter(function (p) { return p.ile > 0; }).sort(function (a, b) { return a.ile - b.ile; });
    if (!cena || !progi.length) return;
    var pole = box.dataset.ilosc ? document.querySelector(box.dataset.ilosc) : null;
    var html = '<table class="tp-tabela"><thead><tr><th>Ilość</th><th>Cena za szt.</th><th>Rabat</th><th>Razem</th></tr></thead><tbody>';
    progi.forEach(function (p) {
      var szt = cena * (1 - p.rabat / 100);
      html += '<tr data-ile="' + p.ile + '" tabindex="0"><td>od ' + p.ile + ' szt.</td><td>' + zl(szt, waluta) + '</td><td>' + (p.rabat ? "−" + p.rabat + "%" : "—") + '</td><td>' + zl(szt * p.ile, waluta) + '</td></tr>';
    });
    box.innerHTML = html + "</tbody></table>";
    function zaznacz(ile) {
      var aktywny = null;
      progi.forEach(function (p) { if (ile >= p.ile) aktywny = p.ile; });
      Array.prototype.forEach.call(box.querySelectorAll("tr[data-ile]"), function (tr) { tr.classList.toggle("tp-aktywny", Number(tr.dataset.ile) === aktywny); });
    }
    box.addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-ile]"); if (!tr) return;
      if (pole) { pole.value = tr.dataset.ile; pole.dispatchEvent(new Event("input", { bubbles: true })); pole.dispatchEvent(new Event("change", { bubbles: true })); }
      zaznacz(Number(tr.dataset.ile));
    });
    if (pole) { pole.addEventListener("input", function () { zaznacz(parseInt(pole.value, 10) || 0); }); zaznacz(parseInt(pole.value, 10) || 1); }
  }
  function start() { Array.prototype.forEach.call(document.querySelectorAll("[data-tabela-pakietow]"), zbuduj); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
