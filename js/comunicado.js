/* Comunicado Geral em janela de destaque.
   · Aparece sozinho quando há comunicado: ao abrir o Line-up e de novo ao entrar no sistema (login ou recarregar a página).
   · Fecha só no botão "Entendi" (ou na tecla Esc). Fechado, não volta a cada atualização dos dados:
     só reaparece se o texto mudar, ou ao entrar no sistema.
   · app.js chama Comunicado.mostrar(lista de textos) a cada leitura; sistema.js chama Comunicado.reabrir() ao entrar. */
(function(){
  var KEY = "lu_comunicado", el = null, aberto = false, textoAtual = "", ultimoFoco = null, trava = "";
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function limpa(t){ t = String(t||"").trim(); if(t && t === t.toUpperCase()){ t = t.toLowerCase(); t = t.charAt(0).toUpperCase()+t.slice(1); } return t; }
  function lido(){ try{ return sessionStorage.getItem(KEY) || ""; }catch(e){ return ""; } }
  function marca(v){ try{ if(v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); }catch(e){} }
  var ICO = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="17.4" r=".7" fill="currentColor" stroke="none"/></svg>';
  /* ---------- Som: buzina de navio (sintetizada na hora, não usa arquivo) ----------
     Três notas graves somadas, com filtro que tira o chiado e um volume baixo (pico ~0,1). Dura uns 2 segundos e para ao fechar.
     O navegador só libera som depois de um toque na página (touchend/click/tecla; touchstart NÃO conta). Se ainda não houve toque, a buzina toca no primeiro toque (fora do botão "Entendi"); qualquer toque anterior na página já libera o som para os próximos comunicados. */
  var audioCtx = null, buzinaAtual = null, espera = null;
  function desenhaBuzina(c, t0){
    var master = c.createGain(), lp = c.createBiquadFilter();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.linearRampToValueAtTime(0.11, t0 + 0.14);
    master.gain.setValueAtTime(0.11, t0 + 1.5);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.3);
    lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.7;
    [110, 138.6, 165].forEach(function(f){
      var o = c.createOscillator(), g = c.createGain();
      o.type = "sawtooth"; g.gain.value = 0.3;
      o.frequency.setValueAtTime(f * 0.96, t0); o.frequency.linearRampToValueAtTime(f, t0 + 0.3);   /* a nota "sobe" um pouco ao começar, como a buzina de verdade */
      o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + 2.4);
    });
    lp.connect(master); master.connect(c.destination);
    return master;
  }
  function toca(){ try{ tocadas++; buzinaAtual = desenhaBuzina(audioCtx, audioCtx.currentTime + 0.05); }catch(e){} }
  function limpaEspera(){ if(!espera) return; ["pointerup", "touchend", "click", "keydown", "mousedown"].forEach(function(ev){ document.removeEventListener(ev, espera, true); }); espera = null; }
  function buzina(){
    try{
      var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      if(!audioCtx) audioCtx = new AC();
      if(audioCtx.state === "running"){ toca(); return; }
      audioCtx.resume();
      if(audioCtx.state === "running"){ toca(); return; }
      limpaEspera();
      espera = function(e){
        if(!aberto){ limpaEspera(); return; }
        if(e.target && e.target.closest && e.target.closest("#comu-ok")) return;   /* tocar em "Entendi" só fecha, sem buzina */
        limpaEspera();
        audioCtx.resume().then(function(){ if(aberto && audioCtx.state === "running") toca(); }, function(){});
      };
      ["pointerup", "touchend", "click", "keydown", "mousedown"].forEach(function(ev){ document.addEventListener(ev, espera, true); });
    }catch(e){}
  }
  function calaBuzina(){
    limpaEspera();
    try{ if(buzinaAtual && audioCtx){ var t = audioCtx.currentTime; buzinaAtual.gain.cancelScheduledValues(t); buzinaAtual.gain.setValueAtTime(buzinaAtual.gain.value, t); buzinaAtual.gain.linearRampToValueAtTime(0.0001, t + 0.12); } }catch(e){}
    buzinaAtual = null;
  }
  var tocadas = 0;
  function destrava(){
    try{
      var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      if(!audioCtx) audioCtx = new AC();
      audioCtx.resume().then(function(){ if(audioCtx.state === "running") ["pointerup", "touchend", "click", "keydown", "mousedown"].forEach(function(ev){ document.removeEventListener(ev, destrava, true); }); }, function(){});
    }catch(e){}
  }
  ["pointerup", "touchend", "click", "keydown", "mousedown"].forEach(function(ev){ document.addEventListener(ev, destrava, true); });
  function monta(){
    if(el) return;
    el = document.createElement("div"); el.id = "comu"; el.hidden = true; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "comu-t"); el.setAttribute("aria-describedby", "comu-x");
    el.innerHTML = '<div class="comu-card" tabindex="-1">'+
      '<div class="comu-top"><span class="comu-ico">'+ICO+'</span><div class="comu-eye">Atenção</div><h2 id="comu-t">Comunicado Geral</h2></div>'+
      '<div class="comu-body" id="comu-x"></div>'+
      '<div class="comu-foot"><button class="comu-ok" id="comu-ok" type="button">Entendi</button></div></div>';
    document.body.appendChild(el);
    el.querySelector("#comu-ok").onclick = fecha;
    document.addEventListener("keydown", function(e){
      if(!aberto) return;
      if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); fecha(); }
      else if(e.key === "Tab"){ e.preventDefault(); el.querySelector("#comu-ok").focus(); }   /* o foco fica preso no "Entendi" */
    }, true);
  }
  function abre(txt){
    monta(); textoAtual = txt;
    el.querySelector("#comu-x").textContent = txt;
    if(aberto) return;
    ultimoFoco = document.activeElement; aberto = true; el.hidden = false;
    trava = document.body.style.overflow; document.body.style.overflow = "hidden";
    void el.offsetWidth; el.classList.add("on");
    buzina();
    setTimeout(function(){ var b = el.querySelector("#comu-ok"); if(b) b.focus({preventScroll:true}); }, 30);
  }
  function fecha(){
    if(!aberto) return;
    aberto = false; calaBuzina(); marca(textoAtual); el.classList.remove("on"); el.hidden = true; document.body.style.overflow = trava;
    try{ if(ultimoFoco && ultimoFoco.focus) ultimoFoco.focus({preventScroll:true}); }catch(e){}
  }
  window.Comunicado = {
    mostrar: function(lista){
      var txt = (lista || []).map(limpa).filter(Boolean).join("\n\n");
      if(!txt){ if(aberto){ aberto = true; fecha(); } marca(""); return; }   /* o comunicado foi retirado */
      if(aberto){ if(txt !== textoAtual) abre(txt); return; }
      if(lido() !== txt) abre(txt);
    },
    _horn: desenhaBuzina, _estado: function(){ return {ctx: audioCtx && audioCtx.state, tocadas: tocadas}; },   /* só para teste do volume */
    reabrir: function(){ marca(""); }   /* ao entrar no sistema o comunicado volta a aparecer, uma vez */
  };
})();
