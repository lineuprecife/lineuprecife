/* Comunicado Geral em janela de destaque.
   · Aparece sozinho quando há comunicado: ao abrir o Line-up e de novo ao entrar no sistema (login ou recarregar a página).
   · Fecha no X, em "Entendi", na tecla Esc ou tocando fora da janela. Fechado, não volta a cada atualização dos dados:
     só reaparece se o texto mudar, ou ao entrar no sistema.
   · app.js chama Comunicado.mostrar(lista de textos) a cada leitura; sistema.js chama Comunicado.reabrir() ao entrar. */
(function(){
  var KEY = "lu_comunicado", el = null, aberto = false, textoAtual = "", ultimoFoco = null, trava = "";
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function limpa(t){ t = String(t||"").trim(); if(t && t === t.toUpperCase()){ t = t.toLowerCase(); t = t.charAt(0).toUpperCase()+t.slice(1); } return t; }
  function lido(){ try{ return sessionStorage.getItem(KEY) || ""; }catch(e){ return ""; } }
  function marca(v){ try{ if(v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); }catch(e){} }
  var ICO = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  function monta(){
    if(el) return;
    el = document.createElement("div"); el.id = "comu"; el.hidden = true; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "comu-t"); el.setAttribute("aria-describedby", "comu-x");
    el.innerHTML = '<div class="comu-card" tabindex="-1">'+
      '<button class="comu-x" id="comu-fecha" type="button" aria-label="Fechar comunicado"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>'+
      '<div class="comu-top"><span class="comu-ico">'+ICO+'</span><div><div class="comu-eye">Atenção</div><h2 id="comu-t">Comunicado Geral</h2></div></div>'+
      '<div class="comu-body" id="comu-x"></div>'+
      '<div class="comu-foot"><button class="comu-ok" id="comu-ok" type="button">Entendi</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener("click", function(e){ if(e.target === el) fecha(); });
    el.querySelector("#comu-fecha").onclick = fecha; el.querySelector("#comu-ok").onclick = fecha;
    document.addEventListener("keydown", function(e){
      if(!aberto) return;
      if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); fecha(); }
      else if(e.key === "Tab"){   /* o foco fica preso entre o X e o "Entendi" */
        var a = el.querySelector("#comu-fecha"), b = el.querySelector("#comu-ok");
        if(e.shiftKey && document.activeElement === a){ e.preventDefault(); b.focus(); }
        else if(!e.shiftKey && document.activeElement === b){ e.preventDefault(); a.focus(); }
      }
    }, true);
  }
  function abre(txt){
    monta(); textoAtual = txt;
    el.querySelector("#comu-x").textContent = txt;
    if(aberto) return;
    ultimoFoco = document.activeElement; aberto = true; el.hidden = false;
    trava = document.body.style.overflow; document.body.style.overflow = "hidden";
    void el.offsetWidth; el.classList.add("on");
    setTimeout(function(){ var b = el.querySelector("#comu-ok"); if(b) b.focus({preventScroll:true}); }, 30);
  }
  function fecha(){
    if(!aberto) return;
    aberto = false; marca(textoAtual); el.classList.remove("on"); el.hidden = true; document.body.style.overflow = trava;
    try{ if(ultimoFoco && ultimoFoco.focus) ultimoFoco.focus({preventScroll:true}); }catch(e){}
  }
  window.Comunicado = {
    mostrar: function(lista){
      var txt = (lista || []).map(limpa).filter(Boolean).join("\n\n");
      if(!txt){ if(aberto){ aberto = true; fecha(); } marca(""); return; }   /* o comunicado foi retirado */
      if(aberto){ if(txt !== textoAtual) abre(txt); return; }
      if(lido() !== txt) abre(txt);
    },
    reabrir: function(){ marca(""); }   /* ao entrar no sistema o comunicado volta a aparecer, uma vez */
  };
})();
