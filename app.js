// ============================================================
//  app.js — Interface, login, gráficos e PDF
// ============================================================

// ============================================================
//  LOGIN
// ============================================================
const USUARIOS = [
  { email: "demo@prfv.com",  senha: "123456", nome: "Usuário Demo" },
  { email: "admin@prfv.com", senha: "admin",  nome: "Administrador" },
];

function fazerLogin() {
  const email = id("login-email").value.trim();
  const senha = id("login-senha").value;
  const erro  = id("login-erro");
  if (!email || !senha) { mostrarErro("Preencha e-mail e senha."); return; }
  const u = USUARIOS.find(u => u.email === email && u.senha === senha);
  if (u) {
    erro.style.display = "none";
    id("nome-usuario").textContent = u.nome;
    id("tela-login").style.display = "none";
    id("tela-app").style.display   = "block";
  } else {
    mostrarErro("E-mail ou senha incorretos.");
  }
}
function criarConta() { alert("Funcionalidade disponível na versão com Supabase.\n\nUse: demo@prfv.com / 123456"); }
function sair() {
  id("tela-app").style.display   = "none";
  id("tela-login").style.display = "flex";
  id("login-email").value = "";
  id("login-senha").value = "";
}
function mostrarErro(msg) {
  const el = id("login-erro");
  el.textContent = msg; el.style.display = "block";
}
document.addEventListener("DOMContentLoaded", () => {
  id("login-senha").addEventListener("keydown", e => { if (e.key==="Enter") fazerLogin(); });
});

// ============================================================
//  LER DADOS
// ============================================================
function lerDados() {
  return {
    altura:       n("altura",       10.5),
    L_emp:        n("L_emp",        1750),  // mm
    D_base:       n("D_base",       325),   // mm
    D_topo:       n("D_topo",       170),   // mm
    F_nom:        n("F_nom",        1200),
    CS_min:       n("CS_min",       2.0),
    flecha_max:   n("flecha_max",   10),
    angulo:       n("angulo",       15),
    n_fios:       n("n_fios",       50),
    largura_pente:n("largura_pente",150),
    tex:          n("tex",          2200),
    pct_fibra:    n("pct_fibra",    70),
    pct_resina:   n("pct_resina",   30),
    Ef:           n("Ef",           81400),
    nuf:          n("nuf",          0.2),
    df:           n("df",           2.68),
    Em:           n("Em",           3275),
    num:          n("num",          0.3),
    dm:           n("dm",           1.1),
    sig_t:        n("sig_t",        300),
    sig_f:        n("sig_f",        350),
    sig_c:        n("sig_c",        230),
  };
}

// ============================================================
//  CALCULAR
// ============================================================
let graficos = {};

function calcular() {
  const btn = id("btn-calc");
  btn.textContent = "⏳ Calculando…";
  btn.disabled    = true;

  setTimeout(() => {
    let res;
    try {
      res = calcularPoste(lerDados());
    } catch(e) {
      btn.textContent = "▶ Calcular";
      btn.disabled    = false;
      alert("Erro no cálculo: " + e.message);
      console.error(e);
      return;
    }
    btn.textContent = "▶ Calcular";
    btn.disabled    = false;

    id("estado-vazio").style.display = "none";
    id("area-res").style.display     = "block";

    preencherAviso(res);
    preencherCards(res);
    desenharPoste(res);
    preencherTabela(res);
    construirGraficos(res);
    id("col-resultados").scrollTop = 0;
  }, 30);
}

// ============================================================
//  AVISO APROVAÇÃO
// ============================================================
function preencherAviso(res) {
  const el = id("aviso-geral");
  const ok = res.todos_ok && res.flecha_ok;
  if (ok) {
    el.className  = "aviso-geral av-ok";
    el.textContent = "✓ Poste APROVADO — todos os segmentos atendem CS ≥ " +
      res.params.CS_min + " e deflexão dentro do limite.";
  } else {
    el.className = "aviso-geral av-fail";
    const p = [];
    if (!res.todos_ok)  p.push("algum segmento não atingiu CS ≥ " + res.params.CS_min);
    if (!res.flecha_ok) p.push("flecha excede " + ar(res.flecha_limite) + " mm");
    el.textContent = "✗ Atenção: " + p.join("; ") + ".";
  }
}

// ============================================================
//  CARDS
// ============================================================
function preencherCards(res) {
  setCard("card-flecha",
    ar(res.flecha_total) + " mm",
    ar(res.flecha_pct,1) + "% " + (res.flecha_ok ? "✓" : "✗"),
    res.flecha_ok);

  setCard("card-cs",
    ar(res.CS_minimo,2),
    "mín. requerido: " + res.params.CS_min,
    res.CS_minimo >= res.params.CS_min);

  setCard("card-cam",
    res.cam_min + "–" + res.cam_max,
    "camadas por segmento",
    true);

  setCard("card-peso",
    ar(res.peso_total) + " kg",
    "peso estimado",
    true);

  setCard("card-fibra",
    ar(res.consumo_fibra) + " kg",
    "fibra (" + res.params.pct_fibra + "%)",
    true);

  setCard("card-resina",
    ar(res.consumo_resina) + " kg",
    "resina (" + res.params.pct_resina + "%)",
    true);

  setCard("card-cat",
    ar(res.consumo_catalis,2) + " kg",
    "catalisador (3%)",
    true);
}

function setCard(cardId, val, sub, ok) {
  const c = id(cardId);
  c.querySelector(".card-s-val").textContent = val;
  const s = c.querySelector(".card-s-sub");
  s.textContent = sub;
  s.style.color = ok ? "var(--verde)" : "var(--verm)";
}

// ============================================================
//  PERFIL SVG DO POSTE
// ============================================================
function desenharPoste(res) {
  const svg = id("svg-poste");
  svg.innerHTML = "";
  const segs = res.segmentos;
  if (!segs.length) return;

  const W=720, H=300, mL=60, mR=30, mT=20, mB=30;
  const aW = W-mL-mR, aH = H-mT-mB;
  const cx = mL + aW/2;

  const altura = res.params.altura;
  const De_max = Math.max(...segs.map(s => s.De_mm));
  const escH   = (aW/2) / (De_max * 0.6);
  const escV   = aH / (altura * 1000);

  const toY  = h  => mT + aH - h * escV;
  const toXr = d  => cx + (d/2) * escH;
  const toXl = d  => cx - (d/2) * escH;

  // Polígono externo
  const er=[], el2=[];
  segs.forEach(s => {
    const h = s.pos * 1000;
    er.push(toXr(s.De_mm) + "," + toY(h));
    el2.push(toXl(s.De_mm) + "," + toY(h));
  });
  svgEl(svg,"polygon",{
    points: [...er, ...[...el2].reverse()].join(" "),
    fill:"#1e3a5f", stroke:"#3b82f6", "stroke-width":"1.5"
  });

  // Polígono interno (vazio)
  const ir=[], il2=[];
  segs.forEach(s => {
    const h = s.pos * 1000;
    ir.push(toXr(s.Di_mm) + "," + toY(h));
    il2.push(toXl(s.Di_mm) + "," + toY(h));
  });
  svgEl(svg,"polygon",{
    points: [...ir, ...[...il2].reverse()].join(" "),
    fill:"#0f1117", stroke:"#1d4ed8", "stroke-width":"1"
  });

  // Linha do solo
  const y_solo = toY(res.params.L_emp / 1000 * 1000);
  svgEl(svg,"line",{
    x1:mL-10, x2:W-mR+10, y1:y_solo, y2:y_solo,
    stroke:"#92400e", "stroke-width":"1.5", "stroke-dasharray":"5,4"
  });
  svgTxt(svg, mL-8, y_solo-4, "Solo", "end", "#92400e", 9);

  // Escala vertical
  for (let h=0; h<=altura; h++) {
    const y = toY(h*1000);
    svgEl(svg,"line",{x1:mL-5,x2:mL,y1:y,y2:y,stroke:"#475569","stroke-width":"1"});
    svgTxt(svg, mL-7, y+3, h+"m", "end", "#475569", 9);
  }

  // Cotas Ø
  const s_topo = segs[segs.length-1];
  const s_base = segs[0];
  if (s_topo) svgTxt(svg, toXr(s_topo.De_mm)+4, toY(s_topo.pos*1000)+3,
    "Ø"+ar(s_topo.De_mm)+"mm", "start", "#60a5fa", 9);
  if (s_base) svgTxt(svg, toXr(s_base.De_mm)+4, toY(s_base.pos*1000)+3,
    "Ø"+ar(s_base.De_mm)+"mm", "start", "#60a5fa", 9);

  // Flecha deformada (linha tracejada)
  const L_util_mm = (res.params.altura - res.params.L_emp/1000) * 1000;
  const escF = 20 / Math.max(res.flecha_total, 1); // escala visual
  let acc = 0;
  const pts_def = segs.filter(s => !s.empotrado).map(s => {
    acc += s.w_mm;
    const h = s.pos * 1000;
    const x = cx + (s.De_mm/2)*escH + acc*escF;
    return x + "," + toY(h);
  });
  if (pts_def.length > 1) {
    svgEl(svg,"polyline",{
      points: pts_def.join(" "), fill:"none",
      stroke:"#22c55e", "stroke-width":"1.5", "stroke-dasharray":"4,3", opacity:"0.7"
    });
  }
}

function svgEl(parent, tag, attrs) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k,v));
  parent.appendChild(el);
  return el;
}

function svgTxt(parent, x, y, txt, anchor, color, size) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "text");
  el.setAttribute("x", x); el.setAttribute("y", y);
  el.setAttribute("text-anchor", anchor || "start");
  el.setAttribute("fill", color || "#94a3b8");
  el.setAttribute("font-size", size || 10);
  el.setAttribute("font-family", "DM Mono, monospace");
  el.textContent = txt;
  parent.appendChild(el);
}

// ============================================================
//  TABELA
// ============================================================
function preencherTabela(res) {
  const tbody = id("tbody-res");
  tbody.innerHTML = "";
  const CS_min = res.params.CS_min;

  res.segmentos.forEach(s => {
    const tr = document.createElement("tr");
    if (s.empotrado) {
      tr.innerHTML = `
        <td class="c-dest">${s.pos.toFixed(1)}</td>
        <td>${ar(s.Di_mm,1)}</td>
        <td class="c-dim">${ar(s.t_cam,3)}</td>
        <td class="c-dim">—</td>
        <td class="c-dim">—</td>
        <td class="c-dim">${ar(s.De_mm,1)}</td>
        <td class="c-dim" colspan="2">Empotramiento (enterrado)</td>
        <td class="c-dim">—</td>`;
    } else {
      const csClass = s.CS_real >= CS_min*1.3 ? "c-ok"
                    : s.CS_real >= CS_min      ? "c-av"
                    : "c-bad";
      const ok = s.CS_real >= CS_min;
      tr.innerHTML = `
        <td class="c-dest">${s.pos.toFixed(1)}</td>
        <td>${ar(s.Di_mm,1)}</td>
        <td class="c-dim">${ar(s.t_cam,3)}</td>
        <td class="c-dest" style="text-align:center">${s.n_cam}</td>
        <td>${ar(s.t_fin,2)}</td>
        <td>${ar(s.De_mm,1)}</td>
        <td class="${csClass}">${ar(s.CS_real,2)}</td>
        <td class="c-dim">${ar(s.w_mm,2)}</td>
        <td class="${ok?'c-ok':'c-bad'}">${ok?"✓ ok":"✗"}</td>`;
    }
    tbody.appendChild(tr);
  });
}

// ============================================================
//  GRÁFICOS
// ============================================================
function carregarChart(cb) {
  if (window.Chart) { cb(); return; }
  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js";
  s.onload = cb; document.head.appendChild(s);
}

function construirGraficos(res) {
  carregarChart(() => {
    Object.values(graficos).forEach(g => g && g.destroy());
    graficos = {};

    const sv  = res.segmentos.filter(s => !s.empotrado);
    const lb  = sv.map(s => s.pos.toFixed(1));
    const az  = "#3b82f6", vd = "#22c55e", am = "#eab308", vm = "#ef4444";
    const tx  = { color:"#475569", font:{ size:10 } };

    // Camadas
    graficos.cam = new Chart(id("g-camadas"), {
      type:"bar",
      data:{ labels:lb, datasets:[{
        label:"Camadas", data:sv.map(s=>s.n_cam),
        backgroundColor:az+"88", borderColor:az, borderWidth:1, borderRadius:2
      }]},
      options: opts("camadas",0)
    });

    // CS real
    graficos.cs = new Chart(id("g-cs"), {
      type:"line",
      data:{ labels:lb, datasets:[
        { label:"CS real", data:sv.map(s=>ar(s.CS_real,2)),
          borderColor:vd, backgroundColor:vd+"15",
          borderWidth:2, pointRadius:3, fill:true, tension:0.3 },
        { label:"Mínimo", data:sv.map(()=>res.params.CS_min),
          borderColor:vm, borderDash:[5,4], borderWidth:1.5, pointRadius:0 }
      ]},
      options: opts("CS",0,Math.max(5,...sv.map(s=>s.CS_real||0))+0.5)
    });

    // Flecha acumulada
    let acc=0;
    const fl = sv.map(s=>{ acc+=s.w_mm; return ar(acc,1); });
    graficos.fl = new Chart(id("g-flecha"), {
      type:"line",
      data:{ labels:lb, datasets:[
        { label:"Flecha (mm)", data:fl,
          borderColor:am, backgroundColor:am+"15",
          borderWidth:2, pointRadius:3, fill:true, tension:0.3 },
        { label:"Limite", data:sv.map(()=>ar(res.flecha_limite,1)),
          borderColor:vm, borderDash:[5,4], borderWidth:1.5, pointRadius:0 }
      ]},
      options: opts("mm",0)
    });

    // Espessura final
    graficos.esp = new Chart(id("g-esp"), {
      type:"bar",
      data:{ labels:lb, datasets:[{
        label:"Esp. final (mm)", data:sv.map(s=>ar(s.t_fin,2)),
        backgroundColor:"#7c3aed88", borderColor:"#7c3aed", borderWidth:1, borderRadius:2
      }]},
      options: opts("mm",0)
    });
  });
}

function opts(unidade, mn, mx) {
  const o = {
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{ display:false } },
    scales:{
      x:{ ticks:{ color:"#475569", font:{size:9} }, grid:{ color:"#1e2130" } },
      y:{ ticks:{ color:"#475569", font:{size:9} }, grid:{ color:"#1e2130" },
          title:{ display:true, text:unidade, color:"#475569", font:{size:9} } }
    }
  };
  if (mn!==undefined) o.scales.y.min=mn;
  if (mx!==undefined) o.scales.y.max=mx;
  return o;
}

// ============================================================
//  PDF
// ============================================================
function gerarPDF() {
  if (!window.jspdf) {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    s.onload = _gerarPDF; document.head.appendChild(s);
  } else _gerarPDF();
}

function _gerarPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
  const dados = lerDados();
  const res   = calcularPoste(dados);
  const mg=18; let y=22;

  const titulo = t => {
    doc.setFontSize(11); doc.setFont("helvetica","bold");
    doc.setFillColor(15,17,23);
    doc.rect(mg,y-4,174,8,"F");
    doc.setTextColor(59,130,246);
    doc.text(t,mg+2,y+1); y+=10;
    doc.setTextColor(0);
  };
  const linha = (r,v) => {
    doc.setFontSize(9); doc.setFont("helvetica","normal");
    doc.setTextColor(100); doc.text(r,mg,y);
    doc.setTextColor(30);  doc.text(String(v),mg+90,y);
    y+=5.5;
  };

  // Cabeçalho
  doc.setFillColor(37,99,235);
  doc.rect(0,0,210,16,"F");
  doc.setTextColor(255,255,255);
  doc.setFontSize(13); doc.setFont("helvetica","bold");
  doc.text("Postes PRFV — Memorial de Cálculo",mg,11);
  doc.setTextColor(0); y=26;

  titulo("1. Identificação do Modelo");
  linha("Carga nominal (F)",       dados.F_nom+" daN");
  linha("Altura total",            dados.altura+" m");
  linha("CS mínimo requerido",     dados.CS_min);
  linha("Deflexão máxima",         dados.flecha_max+"% do comp. útil");
  y+=2;

  titulo("2. Geometria");
  linha("Altura de engastamento",  dados.L_emp+" mm");
  linha("Ø Base (interno)",        dados.D_base+" mm");
  linha("Ø Topo (interno)",        dados.D_topo+" mm");
  y+=2;

  titulo("3. Parâmetros de Produção");
  linha("Ângulo de bobinamento",   "±"+dados.angulo+"°");
  linha("Nº de fios",              dados.n_fios);
  linha("Largura de pente",        dados.largura_pente+" mm");
  linha("TEX da fibra",            dados.tex+" g/km");
  linha("Nº de hélices calculado", res.n_helices);
  linha("% massa fibra",           dados.pct_fibra+"%");
  y+=2;

  titulo("4. Resultados Globais");
  linha("Flecha total",            ar(res.flecha_total)+" mm ("+ar(res.flecha_pct,1)+"%)");
  linha("Limite de flecha",        ar(res.flecha_limite)+" mm");
  linha("CS mínimo calculado",     ar(res.CS_minimo,2));
  linha("Camadas (mín–máx)",       res.cam_min+"–"+res.cam_max);
  linha("Peso final",              ar(res.peso_total)+" kg");
  linha("Consumo de fibra",        ar(res.consumo_fibra)+" kg");
  linha("Consumo de resina",       ar(res.consumo_resina)+" kg");
  linha("Consumo de catalisador",  ar(res.consumo_catalis,2)+" kg");
  linha("Aprovado",                (res.todos_ok && res.flecha_ok)?"SIM":"NÃO");
  y+=4;

  // Tabela segmentos
  doc.addPage(); y=20;
  titulo("5. Resultados por Segmento");
  y+=2;

  const cols=[14,18,16,16,16,18,16,18,16];
  const hdrs=["Seg(m)","Øint(mm)","t/cam","n cam","t final","Øext(mm)","CS real","w(mm)","Status"];
  doc.setFontSize(8); doc.setFont("helvetica","bold");
  doc.setFillColor(30,33,48);
  doc.rect(mg,y-3,174,7,"F");
  let x=mg;
  hdrs.forEach((h,i)=>{ doc.setTextColor(148,163,184); doc.text(h,x+1,y+1); x+=cols[i]; });
  y+=8;

  res.segmentos.forEach(s => {
    if (y>275) { doc.addPage(); y=20; }
    doc.setFont("helvetica","normal");
    const vals = [
      s.pos.toFixed(1),
      ar(s.Di_mm,1).toString(),
      ar(s.t_cam,3).toString(),
      s.empotrado ? "—" : s.n_cam.toString(),
      s.empotrado ? "—" : ar(s.t_fin,2).toString(),
      ar(s.De_mm,1).toString(),
      (s.CS_real && s.CS_real<9000) ? ar(s.CS_real,2).toString() : "—",
      s.empotrado ? "—" : ar(s.w_mm,2).toString(),
      s.empotrado ? "Engaste" : (s.CS_real>=dados.CS_min?"OK":"FAIL"),
    ];
    x=mg;
    vals.forEach((v,i)=>{
      if (i===8) doc.setTextColor(v==="OK"?34:v==="FAIL"?239:100, v==="OK"?197:v==="FAIL"?68:100, v==="OK"?94:v==="FAIL"?68:120);
      else if (i===6 && s.CS_real < dados.CS_min) doc.setTextColor(239,68,68);
      else doc.setTextColor(60,60,60);
      doc.text(v,x+1,y+3); x+=cols[i];
    });
    doc.setDrawColor(42,47,66);
    doc.line(mg,y+5,mg+174,y+5);
    y+=6.5;
  });

  // Rodapé
  const np=doc.getNumberOfPages();
  for(let i=1;i<=np;i++){
    doc.setPage(i);
    doc.setFontSize(7); doc.setTextColor(150);
    doc.text("Postes PRFV — Memorial de Cálculo — Pág "+i+"/"+np, mg, 291);
  }

  const dt = new Date().toLocaleDateString("pt-BR").replace(/\//g,"-");
  doc.save("memorial_poste_"+dados.F_nom+"daN_"+dados.altura+"m_"+dt+".pdf");
}

// ============================================================
//  UTILITÁRIOS
// ============================================================
const id = i => document.getElementById(i);
const n  = (i, def) => parseFloat(id(i)?.value) || def;
const ar = (v, c=0) => (v===null||v===undefined||isNaN(v)) ? "—" : parseFloat(v.toFixed(c));
