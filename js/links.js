/* Acesso rápido: o brilho do cartão acompanha o ponteiro (só enfeite; sem isso os atalhos funcionam igual). */
(function(){
  if(!window.matchMedia || !matchMedia("(hover:hover)").matches) return;
  var g = document.getElementById("lk-grid"); if(!g) return;
  g.addEventListener("pointermove", function(e){
    var c = e.target.closest ? e.target.closest(".lk-card") : null; if(!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
  });
})();
