/*!
 * Kalkulator na wymiar — cena produktu liczona z wymiarów podanych przez klienta.
 * Zamiast „zapytaj o cenę” klient od razu widzi kwotę.
 *
 * Wzór: cena = (start + powierzchnia_m2 × cena_m2) × ilość, z rabatem od ilości (opcjonalnie).
 * Powierzchnia rozłożonego kartonu klapowego: (2×(A+B) + zakładka) × (C + B), w metrach.
 *
 *   <div data-kalkulator-wymiar
 *        data-cena-m2="3.20" data-start="0.35"
 *        data-min="50" data-max="1200"             // zakres boków w mm
 *        data-rabaty="1:0,50:8,200:15"
 *        data-waluta="PLN"></div>
 *   <script src="kalkulator-wymiar.js" defer></script>
 */
(function () {
  "use strict";
  function zl(v, w) { return new Intl.NumberFormat("pl-PL", { style: "currency", currency: w || "PLN" }).format(v); }
  function zbuduj(box) {
    var d = box.dataset, min = +d.min || 50, max = +d.max || 1200, w = d.waluta || "PLN";
    var rabaty = (d.rabaty || "1:0").split(",").map(function (p) { var a = p.split(":"); return [+a[0], +a[1] || 0]; }).sort(function (a, b) { return a[0] - b[0]; });
    box.innerHTML =
      '<div class="kw-pola">' +
      ['dlugosc|Długość A (mm)|300', 'szerokosc|Szerokość B (mm)|200', 'wysokosc|Wysokość C (mm)|150', 'ilosc|Ilość (szt.)|50'].map(function (f) {
        var p = f.split("|"); return '<label><span>' + p[1] + '</span><input type="number" name="' + p[0] + '" value="' + p[2] + '" min="1"></label>';
      }).join("") + '</div><div class="kw-wynik" aria-live="polite"></div>';
    function licz() {
      var v = {}; Array.prototype.forEach.call(box.querySelectorAll("input"), function (i) { v[i.name] = parseFloat(i.value) || 0; });
      var poza = ["dlugosc", "szerokosc", "wysokosc"].filter(function (k) { return v[k] < min || v[k] > max; });
      var wynik = box.querySelector(".kw-wynik");
      if (poza.length) { wynik.innerHTML = '<span class="kw-blad">Wymiary muszą być od ' + min + ' do ' + max + ' mm.</span>'; return; }
      var m2 = ((2 * (v.dlugosc + v.szerokosc) + 30) * (v.wysokosc + v.szerokosc)) / 1e6;
      var rabat = 0; rabaty.forEach(function (r) { if (v.ilosc >= r[0]) rabat = r[1]; });
      var szt = ((+d.start || 0) + m2 * (+d.cenaM2 || 0)) * (1 - rabat / 100);
      wynik.innerHTML = '<strong>' + zl(szt * v.ilosc, w) + '</strong><span>' + zl(szt, w) + ' / szt.' + (rabat ? ' · rabat ' + rabat + '%' : '') + ' · ' + m2.toFixed(3).replace(".", ",") + ' m² tektury na sztukę</span>';
      box.dispatchEvent(new CustomEvent("kalkulator:cena", { bubbles: true, detail: { sztuka: szt, razem: szt * v.ilosc, wymiary: v } }));
    }
    box.addEventListener("input", licz); licz();
  }
  function start() { Array.prototype.forEach.call(document.querySelectorAll("[data-kalkulator-wymiar]"), zbuduj); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
