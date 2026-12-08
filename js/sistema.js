/* =====================================================================================
   MENU DO SISTEMA (js/sistema.js)
   Depois do login (cadeado) abre esta tela: Cadastros, Operacional, Armazenagem, Relatórios e Sobre.
   · Tudo do modo edição vive aqui dentro. Operacional > Line-up de embarcações mostra a própria página do Line-up (movida para dentro desta tela);
     "Nova embarcação" e "Comunicado Geral" são itens do mesmo menu; Minha senha, Usuários e Sair ficam no pé do menu lateral.
   · Cadastros: uma tela só serve para todos; os campos de cada cadastro vêm do servidor (apps-script/Code.gs, lista CAD_).
   Depende de edit.js (EDIT, post, dlg, toast, say, sair, openSenha, openUsuarios, abrirNovo, openAviso, opcoesNovo, podeAviso) e de app.js (esc).
   ===================================================================================== */
var SIS = (function(){
  var $ = function(id){ return document.getElementById(id); };
  function ic(d){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'; }
  var CV = '<svg class="cv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  var SECOES = [
    {id:"cadastros", nome:"Cadastros", desc:"Áreas, equipamentos, berços, clientes, produtos e outros dados-base.", ic:ic('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v14.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/><path d="M9 8.5h6"/>'), itens:[
      ["areas","Áreas","Cais, pátios, armazéns e tanques"],["equipamentos","Equipamentos","Guindastes, empilhadeiras, balanças…"],["bercos","Berços","Comprimento, calado e situação"],["clientes","Clientes","Donos das cargas"],
      ["embalagens","Embalagens","Granel, sacos, big bags…"],["produtos","Produtos","Lista usada no Line-up (com NCM)"],["motoristas","Motoristas","Condutores e empresas"],["veiculos","Veículos","Placas e transportadoras"],
      ["agencias","Agências","Agências de navegação"],["operadores","Operadores","Operadores portuários"]]},
    {id:"operacional", nome:"Operacional", desc:"O dia a dia do porto: movimentação de embarcações.", ic:ic('<path d="M12 3v11"/><circle cx="12" cy="5" r="1.6"/><path d="M5 12a7 7 0 0 0 14 0"/><path d="M8.5 9h7"/>'), itens:[
      ["lineup","Line-up de embarcações","Previstos, fundeados, atracados e desatracados"],
      ["nova","+ Nova embarcação","Cadastrar uma escala (rascunho ou previsão)", function(){ return opcoesNovo().length > 0; }],
      ["aviso","Comunicado Geral","Faixa amarela de aviso no topo do Line-up", function(){ return podeAviso(); }]]},
    {id:"armazenagem", nome:"Armazenagem", desc:"Controle de estoque em pátios e armazéns.", ic:ic('<path d="M3 10.5 12 4l9 6.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/>'), itens:[], breve:"O controle de armazenagem ainda será construído. Os cadastros de Áreas, Produtos e Embalagens já servem de base para ele."},
    {id:"relatorios", nome:"Relatórios", desc:"Consultas e impressões.", ic:ic('<path d="M5 20V10M12 20V4M19 20v-7"/><path d="M3 20h18"/>'), itens:[
      ["filtros","Filtrar / Imprimir o Line-up","Abre o Line-up já com o painel de filtros"]], breve:"Os relatórios do sistema ainda serão construídos. Por enquanto, a impressão e o filtro por período ficam no Line-up."},
    {id:"sobre", nome:"Sobre", desc:"Versão, desenvolvedor e sua conta.", ic:ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.2"/><circle cx="12" cy="7.9" r=".6" fill="currentColor"/>'), itens:[]}
  ];
  var VERSAO = "1.0 · dezembro de 2026";
  var st = {sec:"", item:"", cache:{}, busca:""}, montado = false, el = {};

  function sec(id){ return SECOES.filter(function(s){ return s.id === id; })[0]; }
  function itemNome(s, k){ var x = s.itens.filter(function(i){ return i[0] === k; })[0]; return x ? x[1] : ""; }
  function memo(v){ try{ sessionStorage.setItem("lu_sis", v); }catch(x){} }
  function visiveis(x){ return x.itens.filter(function(i){ return !i[3] || i[3](); }); }
  var LU = {nos:null, ref:null};   /* a página do Line-up (aviso de erro + conteúdo) é movida para dentro desta tela e devolvida ao sair */
  function lineupPara(destino){
    if(!LU.nos){ var w = $("warn"), m = document.querySelector("main.wrap"); if(!w || !m) return; LU.ref = document.createComment("lineup"); w.parentNode.insertBefore(LU.ref, w); LU.nos = [w, m]; }
    LU.nos.forEach(function(n){ destino.appendChild(n); });
  }
  function lineupDevolve(){
    if(!LU.nos || !LU.ref || !LU.ref.parentNode) return;
    var p = LU.ref.parentNode; LU.nos.forEach(function(n){ p.insertBefore(n, LU.ref); });
  }

  /* ---------- estrutura ---------- */
  function montar(){
    if(montado) return; montado = true;
    var d = document.createElement("div"); d.className = "sis"; d.id = "sis"; d.hidden = true;
    d.innerHTML =
      '<aside class="sis-nav" id="sis-nav" aria-label="Menu do sistema">'+
        '<div class="sis-brand"><img src="assets/logo/logo.png" alt=""><div><b>Line-up Recife</b><span>Porto do Recife S.A.</span></div></div>'+
        '<nav class="sis-menu" id="sis-menu"></nav>'+
        '<div class="sis-user"><b id="sis-un"></b><small id="sis-uc"></small><div class="sis-bt"><button type="button" data-a="senha">Minha senha</button><button type="button" data-a="usuarios" id="sis-bu" hidden>Usuários</button><button type="button" data-a="sair">Sair</button></div></div>'+
      '</aside><div class="sis-bg" id="sis-bg"></div>'+
      '<section class="sis-main"><header class="sis-bar"><button class="mn" id="sis-mn" type="button" aria-label="Abrir menu" aria-controls="sis-nav">'+ic('<path d="M4 7h16M4 12h16M4 17h16"/>').replace('<svg','<svg width="22" height="22"')+'</button><h1 id="sis-h"></h1><span class="sis-mode" title="Você está editando: o que for salvo vale para todos"><i aria-hidden="true"></i><span class="sm-t">Modo </span>edição</span><button class="go" id="sis-go" type="button">Abrir o Line-up</button></header><div class="sis-body" id="sis-body"><div class="sis-in" id="sis-in"></div></div></section>';
    document.body.appendChild(d);
    el.root = d; el.menu = $("sis-menu"); el.in = $("sis-in"); el.h = $("sis-h"); el.body = $("sis-body");
    $("sis-mn").onclick = function(){ d.classList.toggle("open"); };
    $("sis-bg").onclick = function(){ d.classList.remove("open"); };
    $("sis-go").onclick = function(){ ir("operacional", "lineup"); };
    d.addEventListener("click", function(e){
      var b = e.target.closest("[data-a]"); if(!b) return;
      var a = b.getAttribute("data-a");
      if(a === "senha") openSenha(); else if(a === "usuarios") openUsuarios(); else if(a === "sair") sair();
    });
    document.addEventListener("keydown", function(e){ if(e.key === "Escape") d.classList.remove("open"); });
    pintarMenu();
  }
  function pintarMenu(){
    el.menu.innerHTML = '<button class="sis-sec" type="button" data-s="inicio">'+ic('<path d="M4 11.5 12 5l8 6.5V20H4z"/>')+'Início</button>' + SECOES.map(function(s){
      var its = visiveis(s);
      return '<button class="sis-sec" type="button" data-s="'+s.id+'" aria-expanded="false">'+s.ic+s.nome+(its.length ? CV : "")+'</button>'+
        (its.length ? '<div class="sis-sub" data-sub="'+s.id+'">'+its.map(function(i){ return '<button class="sis-it" type="button" data-s="'+s.id+'" data-i="'+i[0]+'">'+esc(i[1])+'</button>'; }).join("")+'</div>' : "");
    }).join("");
    el.menu.onclick = function(e){
      var b = e.target.closest("button"); if(!b) return;
      var s = b.getAttribute("data-s"), i = b.getAttribute("data-i");
      if(s === "inicio") return ir("", "");
      if(i) return ir(s, i);
      var x = sec(s);
      if(visiveis(x).length && st.sec === s && !st.item){ var sub = el.menu.querySelector('[data-sub="'+s+'"]'); sub.classList.toggle("on"); b.setAttribute("aria-expanded", sub.classList.contains("on")); return; }
      ir(s, "");
    };
  }
  function marcarMenu(){
    Array.prototype.forEach.call(el.menu.querySelectorAll(".sis-sec[data-s]"), function(b){
      var s = b.getAttribute("data-s"), aberto = s === st.sec && s !== "inicio";
      if(b.hasAttribute("aria-expanded")) b.setAttribute("aria-expanded", aberto ? "true" : "false");
    });
    Array.prototype.forEach.call(el.menu.querySelectorAll(".sis-sub"), function(sub){ sub.classList.toggle("on", sub.getAttribute("data-sub") === st.sec); });
    Array.prototype.forEach.call(el.menu.querySelectorAll(".sis-it"), function(b){
      if(b.getAttribute("data-s") === st.sec && b.getAttribute("data-i") === st.item) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }

  /* ---------- navegação ---------- */
  function ir(s, i){
    if(!EDIT.on) return;
    if(s === "operacional" && (i === "nova" || i === "aviso")){   /* ações: mostram o Line-up por trás e abrem a janela */
      ir("operacional", "lineup");
      setTimeout(function(){ if(i === "nova") abrirNovo(); else openAviso(); }, 60);
      return;
    }
    if(s === "relatorios" && i === "filtros"){ ir("operacional", "lineup"); setTimeout(function(){ var b = $("btn-filtros"); if(b) b.click(); }, 60); return; }
    st.sec = s; st.item = i || ""; st.busca = "";
    el.root.classList.remove("open"); marcarMenu(); el.body.scrollTop = 0; memo(s + "|" + (i || ""));
    if(!(s === "operacional" && i === "lineup")){ lineupDevolve(); el.root.classList.remove("lu"); }
    var x = sec(s);
    if(!s) return inicio();
    if(s === "operacional" && i === "lineup") return lineup();
    if(s === "cadastros" && i) return cadastro(i);
    if(s === "sobre") return sobre();
    secao(x);
  }
  function lineup(){
    titulo("Line-up de embarcações", false);
    el.in.innerHTML = ""; el.root.classList.add("lu");
    lineupPara(el.in);
    if(typeof renderAll === "function") renderAll();
    window.dispatchEvent(new Event("resize"));
  }
  function titulo(t, mostrarGo){ el.h.textContent = t; $("sis-go").hidden = !mostrarGo; document.title = t + " · Line-up Porto do Recife"; }
  function tiles(arr){
    return '<div class="sis-tiles">'+arr.map(function(t){ return '<button class="sis-tile'+(t.off ? " off" : "")+'" type="button" data-s="'+t.s+'"'+(t.i ? ' data-i="'+t.i+'"' : "")+'>'+(t.ic || "")+'<b>'+esc(t.nome)+'</b><span>'+esc(t.desc)+'</span></button>'; }).join("")+'</div>';
  }
  function ligarTiles(){ Array.prototype.forEach.call(el.in.querySelectorAll(".sis-tile[data-s]"), function(b){ b.onclick = function(){ ir(b.getAttribute("data-s"), b.getAttribute("data-i") || ""); }; }); }
  function inicio(){
    titulo("Início", true);
    el.in.innerHTML = '<p class="sis-lead">Olá, <b>'+esc(EDIT.nome)+'</b>. Escolha uma área do sistema.</p>' + tiles(SECOES.map(function(s){ return {s:s.id, nome:s.nome, desc:s.desc, ic:s.ic}; }));
    ligarTiles();
  }
  function secao(x){
    titulo(x.nome, true);
    var lista = visiveis(x).map(function(i){ return {s:x.id, i:i[0], nome:i[1], desc:i[2]}; });
    el.in.innerHTML = '<p class="sis-lead">'+esc(x.desc)+'</p>' + (lista.length ? tiles(lista) : "") + (x.breve ? '<div class="cd-vazio" style="margin-top:14px"><b>Em construção</b>'+esc(x.breve)+'</div>' : "");
    ligarTiles();
  }
  function sobre(){
    titulo("Sobre", true);
    var et = EDIT.admin ? "Administrador" : EDIT.etapas.map(function(e){ return ETAPA_NOME[e]; }).join(", ");
    el.in.innerHTML = '<div class="sis-box"><h2>Line-up de Embarcações</h2><p>Sistema de movimentação do Porto do Recife S.A.</p>'+
      '<dl><dt>Versão</dt><dd>'+esc(VERSAO)+'</dd><dt>Desenvolvedor</dt><dd>Pedro Maia</dd><dt>Usuário</dt><dd>'+esc(EDIT.nome)+(EDIT.cargo ? " · "+esc(EDIT.cargo) : "")+'</dd><dt>Permissões</dt><dd>'+esc(et || "somente consulta")+'</dd></dl>'+
      '<div class="sis-bt"><button class="btn" type="button" data-a="senha">Minha senha</button>'+(EDIT.admin ? '<button class="btn" type="button" data-a="usuarios">Usuários</button>' : "")+'<button class="btn dng" type="button" data-a="sair">Sair</button></div></div>';
  }

  /* ---------- cadastros ---------- */
  function fmtNum(v){ return v === "" || v == null ? "" : Number(v).toLocaleString("pt-BR", {maximumFractionDigits:3}); }
  function dIso(br){ var m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(br || ""); return m ? m[3]+"-"+m[2]+"-"+m[1] : ""; }
  function validade(br){   /* situação do certificado: vencido, vence em até 60 dias, ou em dia */
    var iso = dIso(br); if(!iso) return {t:"Sem data", c:"off"};
    var h = new Date(); h = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    var dias = Math.round((new Date(iso + "T00:00:00") - h) / 864e5);
    return dias < 0 ? {t:"Vencido", c:"bad"} : dias <= 60 ? {t:"Vence em " + dias + (dias === 1 ? " dia" : " dias"), c:"warn"} : {t:"Em dia", c:"ok"};
  }
  function celula(c, o){
    var v = o[c.k];
    if(c.t === "num") return fmtNum(v);
    if(c.t === "data"){ if(!v) return '<span class="cd-chip off">Sem data</span>'; var x = validade(v); return '<span class="cd-val">'+esc(v)+' <span class="cd-chip '+x.c+'">'+esc(x.t)+'</span></span>'; }
    if(c.t === "multi") return v ? '<span class="cd-tags">'+String(v).split(";").map(function(t){ return '<span class="cd-tag">'+esc(t.trim())+'</span>'; }).join("")+'</span>' : "—";
    return esc(v);
  }
  function cadastro(ent){
    var x = sec("cadastros"); titulo("Cadastros · " + itemNome(x, ent), true);
    el.in.innerHTML = '<div class="cd-vazio">Carregando…</div>';
    post({acao:"cad_lista", ent:ent}).then(function(j){ if(st.item !== ent) return; st.cache[ent] = j; cadTela(ent); },
      function(e){ if(st.item === ent) el.in.innerHTML = '<div class="cd-vazio"><b>Não foi possível abrir</b>'+esc(e.message)+'<div style="margin-top:12px"><button class="btn" type="button" id="cd-tent">Tentar de novo</button></div></div>', $("cd-tent").onclick = function(){ cadastro(ent); }; });
  }
  function cadTela(ent){
    var j = st.cache[ent], d = j.def, cols = d.cols.filter(function(c){ return c.l; });
    el.in.innerHTML = '<div class="cd-top"><input class="q" id="cd-q" type="search" placeholder="Buscar em '+esc(d.rot.toLowerCase())+'…" aria-label="Buscar" autocomplete="off" value="'+esc(st.busca)+'"><span class="n" id="cd-n"></span>'+(j.podeEditar ? '<button class="btn pri" id="cd-new" type="button">+ Novo '+esc(d.un)+'</button>' : "")+'</div><div id="cd-lista"></div>'+
      (ent === "produtos" ? '<p class="cd-note">Esta é a mesma lista usada nos cadastros do Line-up. Produto novo, com NCM da Receita Federal, continua sendo criado na janela da embarcação; aqui você ajusta tipo, NCM e grupo, ou desativa. Produtos não são apagados: o histórico usa os nomes.</p>' : "")+
      (ent === "bercos" || ent === "embalagens" ? '<p class="cd-note">Este cadastro ainda não alimenta o mapa nem a janela do Line-up: ele guarda os dados-base para os próximos módulos.</p>' : "");
    var q = $("cd-q");
    function lista(){
      st.busca = q.value; var t = norm2(q.value);
      var its = j.itens.filter(function(o){ return !t || norm2(d.cols.map(function(c){ return o[c.k]; }).join(" ")).indexOf(t) >= 0; });
      $("cd-n").textContent = its.length + (its.length === 1 ? " registro" : " registros");
      $("cd-lista").innerHTML = !its.length ? '<div class="cd-vazio"><b>'+(j.itens.length ? "Nada encontrado" : "Nenhum "+esc(d.un)+" cadastrado ainda")+'</b>'+(j.itens.length ? "Tente outra busca." : (j.podeEditar ? "Use o botão “+ Novo” para começar." : ""))+'</div>' :
        '<table class="cd-tbl"><thead><tr>'+cols.map(function(c){ return '<th>'+esc(c.r.replace(/ \(.*\)$/, ""))+'</th>'; }).join("")+'<th>Situação</th></tr></thead><tbody>'+its.map(function(o){
          return '<tr tabindex="0" data-id="'+esc(o.id)+'"'+(o.ativo === "nao" ? ' class="off"' : "")+'>'+cols.map(function(c, i){ return '<td'+(i === 0 ? ' class="nm"' : ' data-l="'+esc(c.r.replace(/ \(.*\)$/, ""))+'"')+'>'+celula(c, o)+'</td>'; }).join("")+'<td data-l="Situação"><span class="cd-chip'+(o.ativo === "nao" ? " off" : "")+'">'+(o.ativo === "nao" ? "Inativo" : "Ativo")+'</span></td></tr>'; }).join("")+'</tbody></table>';
    }
    q.oninput = lista; lista();
    $("cd-lista").onclick = function(e){ var tr = e.target.closest("tr[data-id]"); if(tr) form(ent, tr.getAttribute("data-id")); };
    $("cd-lista").onkeydown = function(e){ if(e.key === "Enter"){ var tr = e.target.closest("tr[data-id]"); if(tr) form(ent, tr.getAttribute("data-id")); } };
    if($("cd-new")) $("cd-new").onclick = function(){ form(ent, ""); };
  }
  function norm2(t){ return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function form(ent, id){
    var j = st.cache[ent], d = j.def, rec = id ? j.itens.filter(function(o){ return o.id === id; })[0] : null;
    if(id && !rec) return;
    var ro = !j.podeEditar, rec0 = rec || {ativo:"sim"};
    var campos = d.cols.filter(function(c){ return c.t !== "ativo"; }).concat(d.cols.filter(function(c){ return c.t === "ativo"; })).map(function(c){
      if(c.t === "ativo") return rec ? '<label class="w cd-chk"><input type="checkbox" data-k="ativo"'+(rec0.ativo === "nao" ? "" : " checked")+(ro ? " disabled" : "")+'><span>'+esc(c.r)+' <small style="font-weight:500">(desmarque para tirar das listas sem apagar)</small></span></label>' : "";
      var v = rec0[c.k] == null ? "" : rec0[c.k], w = c.t === "area" || c.k === "nome" ? " w" : "";
      if(c.t === "multi"){
        var sel = String(v).split(";").map(function(t){ return t.trim(); });
        return '<fieldset class="w cd-multi" data-km="'+c.k+'"><legend>'+esc(c.r)+'</legend>'+c.o.map(function(op){ return '<label class="cd-op"><input type="checkbox" value="'+esc(op)+'"'+(sel.indexOf(op) >= 0 ? " checked" : "")+(ro ? " disabled" : "")+'><span>'+esc(op)+'</span></label>'; }).join("")+'</fieldset>';
      }
      var inp = c.t === "data" ? '<input type="date" data-k="'+c.k+'" value="'+esc(dIso(v))+'"'+(ro ? " disabled" : "")+'>' : c.t === "sel" ? '<select data-k="'+c.k+'"'+(ro ? " disabled" : "")+'><option value="">—</option>'+c.o.map(function(o){ return '<option'+(o === v ? " selected" : "")+'>'+esc(o)+'</option>'; }).join("")+'</select>' :
        c.t === "area" ? '<textarea class="cd-ta" data-k="'+c.k+'" maxlength="'+c.max+'"'+(ro ? " disabled" : "")+'>'+esc(v)+'</textarea>' :
        '<input data-k="'+c.k+'" maxlength="'+c.max+'" '+(c.t === "num" ? 'inputmode="decimal" value="'+esc(fmtNum(v))+'"' : 'value="'+esc(v)+'"')+(ro ? " disabled" : "")+' autocomplete="off">';
      return '<label class="'+w.trim()+'"><span>'+esc(c.r)+(c.req ? " *" : "")+'</span>'+inp+'</label>';
    }).join("");
    var dg = dlg('<h2>'+(rec ? "Editar" : "Novo")+' '+esc(d.un)+'</h2><div class="fg">'+campos+'</div><div class="msg" id="cd-msg"></div><div class="btns">'+(rec && j.podeExcluir && !d.semExcluir ? '<button class="btn dng" type="button" id="cd-del" style="margin-right:auto">Excluir</button>' : "")+'<button class="btn" data-x type="button">'+(ro ? "Fechar" : "Cancelar")+'</button>'+(ro ? "" : '<button class="btn pri" type="button" id="cd-ok">Salvar</button>')+'</div>');
    function ler(){ var o = rec ? {id:rec.id} : {}; Array.prototype.forEach.call(dg.querySelectorAll("[data-k]"), function(f){ o[f.getAttribute("data-k")] = f.type === "checkbox" ? (f.checked ? "sim" : "nao") : f.value; });
      Array.prototype.forEach.call(dg.querySelectorAll("[data-km]"), function(g){ o[g.getAttribute("data-km")] = Array.prototype.map.call(g.querySelectorAll("input:checked"), function(i){ return i.value; }).join("; "); });
      return o; }
    function fim(r){ st.cache[ent] = r; dg.close(); if(st.item === ent) cadTela(ent); }
    if($("cd-ok")) $("cd-ok").onclick = function(){
      var o = ler(), falta = d.cols.filter(function(c){ return c.req && !String(o[c.k] || "").trim(); })[0];
      if(falta){ say("cd-msg", "Preencha: " + falta.r + ".", true); return; }
      $("cd-ok").disabled = true; say("cd-msg", "Salvando…");
      post({acao:"cad_salvar", ent:ent, registro:o}).then(function(r){ fim(r); toast("Salvo."); if(window.opqInvalida) opqInvalida(); }, function(e){ $("cd-ok").disabled = false; say("cd-msg", e.message, true); });
    };
    if($("cd-del")) $("cd-del").onclick = function(){
      if(!confirm("Excluir “" + rec.nome + "” de " + d.rot.toLowerCase() + "? Isso não pode ser desfeito.")) return;
      $("cd-del").disabled = true;
      post({acao:"cad_excluir", ent:ent, id:rec.id}).then(function(r){ fim(r); toast("Excluído."); if(window.opqInvalida) opqInvalida(); }, function(e){ $("cd-del").disabled = false; say("cd-msg", e.message, true); });
    };
    var f1 = dg.querySelector("input:not([type=checkbox]):not([type=date]),select"); if(f1 && !ro && !rec && window.matchMedia("(min-width:861px)").matches) f1.focus();
  }

  /* ---------- abrir / fechar ---------- */
  function atualizarUsuario(){ $("sis-un").textContent = EDIT.nome; $("sis-uc").textContent = EDIT.admin ? "Administrador" : (EDIT.cargo || ""); $("sis-bu").hidden = !EDIT.admin; }
  function abrir(s, i){
    if(!EDIT.on) return; montar(); atualizarUsuario(); pintarMenu();
    el.root.hidden = false; document.body.classList.add("sis-on"); window.scrollTo(0, 0);
    ir(s || "", i || "");
  }
  function fechar(){ abrir("operacional", "lineup"); }
  /* chamados por edit.js */
  function entrou(){
    if(window.Comunicado) Comunicado.reabrir();   /* o Comunicado Geral volta a aparecer ao entrar no sistema */
    var v = ""; try{ v = sessionStorage.getItem("lu_sis") || ""; }catch(x){}
    if(v === "lineup") v = "operacional|lineup";   /* valor das versões anteriores */
    var p = v.split("|"), x = p[0] && sec(p[0]);
    if(x && (!p[1] || x.itens.some(function(it){ return it[0] === p[1]; }))) abrir(p[0], p[1] || ""); else abrir("operacional", "lineup");   /* depois do login abre direto o Line-up em modo edição */
  }
  function saiu(){
    lineupDevolve();
    if(!montado){ return; }
    el.root.hidden = true; el.root.classList.remove("open", "lu"); document.body.classList.remove("sis-on"); st.cache = {}; st.sec = st.item = "";
    try{ sessionStorage.removeItem("lu_sis"); }catch(x){}
    document.title = "Line-up Porto do Recife"; window.scrollTo(0, 0);
  }
  return {abrir:abrir, fechar:fechar, entrou:entrou, sair:saiu};
})();
