/* =====================================================================================
   FUNDO DE ÁGUA — marca d'água animada, discreta, como a superfície do mar vista de cima.
   · Desenhada na placa de vídeo (WebGL): ondas que se cruzam e se deformam, sombreadas pela inclinação da superfície.
   · É só uma camada escura e translúcida sobre a cor de fundo da página (css/agua.css), por trás de todo o conteúdo.
   · Cuida do aparelho: resolução adaptativa, 30 quadros/s em telas de toque, para quando a aba fica escondida,
     fica parada se a pessoa pediu menos movimento e se desliga sozinha se o aparelho não der conta (ou sem WebGL).
   · Ajustes finos de aparência: bloco "AJUSTES" logo abaixo. Para desligar: acrescente ?agua=off ao endereço.
   ===================================================================================== */
(function(){
  "use strict";
  if(/[?&]agua=off\b/.test(location.search)) return;

  /* ---------- AJUSTES ---------- */
  var AJ = {
    tinta:   [0.071, 0.239, 0.396],   /* cor das ondulações (azul-marinho), em RGB de 0 a 1 */
    forca:   0.34,                     /* intensidade máxima (opacidade). Subir deixa a marca d'água mais visível */
    ritmo:   0.55,                     /* velocidade das ondas (1 = padrão do código; menor = mais calmo) */
    escala:  1.0                       /* tamanho das ondas (maior = ondas mais largas) */
  };

  var canvas, gl, prog, U = {}, buf;
  var largura = 0, altura = 0, escalaPx = 1, passoEsc = 1;
  var rodando = false, parado = false, perdido = false, raf = 0, t0 = performance.now(), tPausa = 0;
  var toque = window.matchMedia && matchMedia("(pointer:coarse)").matches;
  var intervalo = toque ? 1000/30 : 1000/60;         /* tempo mínimo entre quadros */
  var calmo = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  var ultimo = 0, amostras = [], degraus = 0, ultimoDt = 0, tInicio = 0, primeiro = true;

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

  var FS = [
    "precision PREC float;",
    "uniform vec2 uRes;uniform float uPx;uniform float uT;uniform vec3 uInk;uniform float uAmt;uniform float uSz;",
    "const float PI=3.14159265;",

    /* ruído suave (só para deformar a malha e variar a rugosidade) */
    "float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
    "  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}",

    /* altura da água, em duas camadas: x = ondulação larga (marolas), y = ondinhas curtas (acabamento fino).
       São vários trens de onda arredondados em torno de uma direção principal; eles se cruzam e arrastam a própria
       malha (cristas levemente curvas). Ondas longas andam mais rápido que as curtas, como no mar de verdade. */
    "vec2 agua(vec2 p,float t){",
    "  p+=(vec2(vn(p*.30+vec2(0.,t*.030)),vn(p*.30+vec2(8.7,-t*.026)))-.5)*1.25;",   /* respiração lenta da superfície */
    "  float sb=0.,pb=0.,sf=0.,pf=0.,peso=1.,fase=.9,freq=1.55,fi=0.;",
    "  for(int i=0;i<9;i++){",
    "    float ang=-.40+mix(.72,1.9,step(4.5,fi))*sin(fi*2.399+.6);",                                         /* direções agrupadas em torno da principal */
    "    if(abs(fi-5.)<.5)p+=(vec2(vn(p*1.4+vec2(0.,t*.10)),vn(p*1.4+vec2(5.2,-t*.09)))-.5)*.20;",   /* turbulência curta só para o acabamento fino */
    "    vec2 d=vec2(cos(ang),sin(ang));",
    "    float x=dot(d,p)*freq+t*fase;",
    "    float w=sin(x);",
    "    if(fi<4.5){sb+=w*peso;pb+=peso;peso*=mix(.64,.50,step(2.5,fi));if(fi>3.5)peso=1.;}",
    "    else{sf+=w*peso;pf+=peso;peso*=.78;}",
    "    p+=d*cos(x)*.07*peso;",                                                       /* arrasto leve: as ondas curvam as vizinhas */
    "    fase*=1.2;freq*=1.42;fi+=1.;",
    "  }",
    "  return vec2(.5+.5*sb/pb,sf/pf);",
    "}",

    "void main(){",
    "  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);",
    "  vec2 q=px*uPx/(100.*uSz);",                                                 /* 1 unidade = 100 px de tela */
    "  float t=uT;",
    "  float e=.010/uSz;",
    "  vec2 H=agua(q,t),Hx=agua(q+vec2(e,0.),t),Hy=agua(q+vec2(0.,e),t);",
    "  vec2 g=vec2(Hx.x-H.x,Hy.x-H.x)/e;",                                         /* inclinação da ondulação larga */
    "  vec2 gf=vec2(Hx.y-H.y,Hy.y-H.y)/e;",                                        /* inclinação das ondinhas */
    "  vec3 n=normalize(vec3(-g*.42,1.));",
    "  vec3 L=normalize(vec3(-.55,-.65,.62));",                                    /* luz vindo do alto à esquerda */
    "  float s=dot(n,L)-L.z/length(L);",                                           /* >0 de frente para a luz, <0 de costas */
    "  float escuro=clamp(.42-s*1.9,0.,1.);escuro*=escuro;",                       /* sombreado contínuo, sem limiar */
    "  float vale=smoothstep(.50,.18,H.x);",                                       /* vales mais fundos: ondulação larga e suave */
    "  float fino=clamp(.5-dot(gf,normalize(L.xy))*.085,0.,1.);fino*=fino*fino;",  /* linhas curtas, nítidas, só do lado de costas */
    "  fino*=.30+.70*vn(q*.55+vec2(t*.05,1.7));",                                 /* ondinhas em manchas, não uniformes */
    "  float v=.55*escuro+.15*vale+.34*fino;",
    "  float patch=.72+.28*vn(q*.22+vec2(t*.01,3.1));",
    "  vec2 uv=px/uRes;",
    "  float prof=mix(.82,1.,smoothstep(0.,1.,uv.y));",                            /* um pouco mais profunda embaixo */
    "  float a=clamp(v*patch*prof,0.,1.)*uAmt;",
    "  a+=(h21(gl_FragCoord.xy+fract(t))-.5)/255.;",                              /* dithering: sem faixas de cor */
    "  a=max(a,0.);",
    "  gl_FragColor=vec4(uInk*a,a);",                                              /* alfa pré-multiplicado */
    "}"
  ].join("\n");

  function shader(tipo, fonte){
    var s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s);
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ throw new Error(gl.getShaderInfoLog(s) || "shader"); }
    return s;
  }

  function iniciaGL(){
    gl = canvas.getContext("webgl", {alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false, powerPreference:"low-power", preserveDrawingBuffer:false})
      || canvas.getContext("experimental-webgl");
    if(!gl) throw new Error("sem webgl");
    var hp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    var prec = hp && hp.precision > 0 ? "highp" : "mediump";
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS.replace("PREC", prec)));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    gl.useProgram(prog);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);   /* um triângulo que cobre a tela */
    var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["uRes","uPx","uT","uInk","uAmt","uSz"].forEach(function(n){ U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform3f(U.uInk, AJ.tinta[0], AJ.tinta[1], AJ.tinta[2]);
    gl.uniform1f(U.uAmt, AJ.forca);
    gl.uniform1f(U.uSz, AJ.escala);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    perdido = false;
  }

  /* resolução: acompanha a tela até 1,5x (as ondas são macias, então não precisa mais que isso), com teto de pixels */
  function dimensiona(forca){
    var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var teto = toque ? 1.1e6 : 2.4e6;
    var esc = dpr * passoEsc;
    if(w * h * esc * esc > teto) esc = Math.sqrt(teto / (w * h));
    var bw = Math.max(2, Math.round(w * esc)), bh = Math.max(2, Math.round(h * esc));
    /* a barra de endereço do celular muda a altura o tempo todo: só refaz se mudou de verdade */
    if(!forca && largura === w && Math.abs(altura - h) < 140 && canvas.width === bw) return;
    largura = w; altura = h; escalaPx = esc;
    canvas.width = bw; canvas.height = bh;
    gl.viewport(0, 0, bw, bh);
    gl.uniform2f(U.uRes, bw, bh);
    gl.uniform1f(U.uPx, 1 / esc);
    desenha(agora());
  }

  function agora(){ return (performance.now() - t0) / 1000 * AJ.ritmo; }

  function desenha(t){
    if(!gl || perdido) return;
    gl.uniform1f(U.uT, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* Se o aparelho não acompanha, primeiro baixa a resolução (até 3 vezes); se ainda assim não der, congela num quadro
     bonito. A avaliação é por tempo (a cada ~2,5 s), então reage rápido até em aparelhos bem fracos. */
  function vigia(dt, now){
    if(now - tInicio < 1500) return;                 /* ignora a partida (compilação do shader, layout da página) */
    amostras.push(Math.min(dt, 1500));
    var soma = amostras.reduce(function(a, b){ return a + b; }, 0);
    if(soma < 2500 && amostras.length < 40) return;
    var media = soma / amostras.length; amostras = [];
    if(media > intervalo * 1.55){
      if(degraus < 3){ degraus++; passoEsc *= .78; dimensiona(true); tInicio = now; }
      else { parar(true); }
    }
  }

  function laco(now){
    raf = 0; if(!rodando) return;
    raf = requestAnimationFrame(laco);
    if(now - ultimo < intervalo - 2) return;
    var dt = now - ultimo; ultimo = now;
    desenha(agora());
    if(primeiro){ primeiro = false; return; }      /* o 1º intervalo inclui a espera até começar: não conta */
    ultimoDt = dt; vigia(dt, now);
  }

  function iniciar(){
    if(rodando || parado || perdido || document.hidden || (calmo && calmo.matches)) return;
    rodando = true; if(tPausa){ t0 += performance.now() - tPausa; tPausa = 0; }   /* o tempo das ondas continua de onde parou */
    ultimo = 0; amostras = []; primeiro = true; tInicio = performance.now();
    raf = requestAnimationFrame(laco);
  }
  function pausar(){ if(!rodando) return; rodando = false; tPausa = performance.now(); if(raf) cancelAnimationFrame(raf); raf = 0; }
  function parar(definitivo){ pausar(); if(definitivo) parado = true; }

  function visibilidade(){ if(document.hidden) pausar(); else iniciar(); }
  function movimento(){ if(calmo.matches){ pausar(); desenha(40); } else iniciar(); }

  function montar(){
    canvas = document.createElement("canvas");
    canvas.id = "agua"; canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);
    try{ iniciaGL(); }catch(e){ if(canvas.parentNode) canvas.parentNode.removeChild(canvas); return; }

    canvas.addEventListener("webglcontextlost", function(ev){ ev.preventDefault(); perdido = true; pausar(); }, false);
    canvas.addEventListener("webglcontextrestored", function(){
      try{ iniciaGL(); dimensiona(true); iniciar(); }catch(e){ canvas.style.display = "none"; }
    }, false);

    var espera = 0;
    window.addEventListener("resize", function(){ clearTimeout(espera); espera = setTimeout(function(){ dimensiona(false); }, 120); }, {passive:true});
    document.addEventListener("visibilitychange", visibilidade, false);
    if(calmo){ if(calmo.addEventListener) calmo.addEventListener("change", movimento); else if(calmo.addListener) calmo.addListener(movimento); }

    dimensiona(true);
    canvas.className = "pronto";                    /* entra com um fade suave (css/agua.css) */
    if(calmo && calmo.matches) desenha(40); else iniciar();
  }

  /* ganchos para testes e ajustes: AguaFundo.desenhar(40) mostra o quadro do segundo 40 */
  window.AguaFundo = {
    desenhar: function(t){ pausar(); desenha(t); },
    retomar: function(){ parado = false; iniciar(); },
    pausar: pausar,
    estado: function(){ return {amostras:amostras.length, rodando:rodando, parado:parado, degraus:degraus, escala:+escalaPx.toFixed(2), msPorQuadro:Math.round(ultimoDt), canvas:canvas.width+"x"+canvas.height}; }
  };

  if(document.body) montar(); else document.addEventListener("DOMContentLoaded", montar);
})();
