import { SLUGS, deISO, paraISO, somar, diasEntre, diaEm, emFoco, diaDaSemana, proximoTreino, grupos, comRepeticoes } from './plano.js';
import * as R from './registro.js';
import * as timer from './timer.js';
import * as T from './telas.js';
import { app, CORES, FASE2, GRAVITON, TOCAR, esc, rico, minuscula, dataLonga, dataCurta, miniatura, noYouTube, marca, itensDoDia, cartao, cartoes, anilha } from './comum.js';

const tela = document.getElementById('tela'), abas = document.getElementById('abas');
const player = v => `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0`;
const $ = id => document.getElementById(id);

let atual = null;         // { d, id } da tela aberta, quando ela é de um treino
let tocarAgora = false;   // o toque em um cartão já abre o vídeo tocando
let vigia;                // limite de espera do player
const rolagem = {};       // posição de cada tela, para o botão voltar

function salvar() {
  if (!R.salvar(app.dados)) recado('Este aparelho não deixou salvar. Copie o backup antes de fechar.');
  else navigator.storage?.persist?.().catch(() => {});
}
function recado(texto) {
  document.querySelector('.recado')?.remove();
  const p = document.createElement('p');
  p.className = 'recado'; p.setAttribute('role', 'status');
  document.body.append(p); p.textContent = texto;
  setTimeout(() => p.remove(), 4000);
}

/* ---------- marcação de séries, voltas e pranchas ---------- */
const registro = d => app.dados.dias[d.iso];
const serieDe = (d, id, n) => registro(d)?.series?.[id]?.[n] ?? {};
const itemFeito = (d, i) => i.tipo ? false : Array.from({ length: i.series }, (_, n) => serieDe(d, i.id, n)).every(s => s.feita);

function marcasSeries(d, i) {
  const ultima = R.ultimaVez(app.dados, i.id, d.iso), carga = ultima?.series.findLast(s => s.carga != null)?.carga;
  return `<div class="marcas" data-marcas="${i.id}">${Array.from({ length: i.series }, (_, n) => `<button class="serie" data-acao="serie" data-id="${i.id}" data-n="${n}"
    aria-pressed="${!!serieDe(d, i.id, n).feita}" aria-label="Série ${n + 1} de ${esc(app.porId[i.id].nome)}">${n + 1}</button>`).join('')}
    <small>${carga != null ? `última: ${carga.toLocaleString('pt-BR')} kg` : 'marque cada série'}</small></div>`;
}
const marcasPrancha = (d, i) => `<div class="marcas"><button class="botao" data-acao="cronometrar" data-id="${i.id}">Iniciar ${i.tempo} s${i.lados ? ' por lado' : ''}</button>
  <button class="botao" data-acao="prancha" data-id="${i.id}" aria-pressed="${!!registro(d)?.pranchas?.[i.id]}">Feita</button></div>`;
const marcas = d => i => i.tipo === 'final' ? marcasPrancha(d, i) : i.tipo ? '' : marcasSeries(d, i);

const previstas = d => registro(d)?.voltas ? registro(d).previstas : d.voltas;
function painelVoltas(d) {
  const r = registro(d), feitas = r?.voltas ?? 0, total = previstas(d);
  if (r?.caminhada) return `<div class="painel"><p><b>Trocado por 30 min de caminhada.</b></p><button class="botao" data-acao="caminhada">Voltar para o circuito</button></div>`;
  return `<div class="painel"><p class="num">${feitas < total ? `Volta ${feitas + 1} de ${total}` : `${total} de ${total} voltas feitas`}</p>
    <div class="discos" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < feitas ? 'cheio' : ''}"></i>`).join('')}</div>
    ${feitas < total ? `<button class="botao cheio" data-acao="volta">Terminei a volta ${feitas + 1}</button>` : '<p>Agora as pranchas, uma vez só.</p>'}
    ${feitas ? '<button class="botao" data-acao="desfazer-volta">Desfazer a última volta</button>' : '<button class="botao" data-acao="caminhada">Dia ruim? Trocar por 30 min de caminhada</button>'}</div>`;
}
function progresso(d) {
  const r = registro(d);
  if (!d.treino) return '';
  if (r?.caminhada) return 'Trocado por caminhada';
  if (d.treino === 'circuito') return r ? `${r.voltas} de ${previstas(d)} voltas feitas` : '';
  const n = R.seriesFeitas(r), t = R.totalSeries(app.plano.treinos[d.treino]);
  return n >= t ? 'Treino completo' : n ? `${n} de ${t} séries feitas` : '';
}

/* ---------- tela do dia ---------- */
function quando(d) {
  const n = diasEntre(app.hoje, d.data), dia = `${minuscula(d.dia)}, ${dataLonga(d.data)}`;
  return n === 0 ? `Hoje, ${dia}` : n === 1 ? `Amanhã, ${dia}` : d.dia + dia.slice(d.dia.length);
}
function avisosDoDia(d) {
  const { plano, dados, hoje } = app, avisos = [], eHoje = d.iso === paraISO(hoje);
  const segunda = somar(d.data, -SLUGS.indexOf(d.slug)), noDia = n => diaEm(plano, somar(segunda, n));
  const falta = x => x.treino && !['feito', 'caminhada'].includes(R.situacao(x, dados.dias[x.iso], hoje));
  const fecha = plano.academiaPodeFechar.includes(noDia(4).iso);
  if (hoje.getDay() === 1 && paraISO(hoje) >= plano.primeiroCheckin && diasEntre(hoje, d.data) === 0) avisos.push(['Segunda é dia de check-in da semana que passou.', '#checkin', 'Fazer o check-in']);
  if (d.slug === 'sexta' && fecha) avisos.push(['Feriado: se a academia fechar, faça este treino no sábado.']);
  if (d.slug === 'sabado') {
    if (fecha && falta(noDia(4))) avisos.push(['A academia fechou na sexta? O Treino 3 passa para hoje.', `#dia-${noDia(4).iso}`, 'Abrir o Treino 3']);
    if (falta(noDia(3))) avisos.push(['Deixou o circuito de quinta para hoje? Ele entra no lugar da corrida.', `#dia-${noDia(3).iso}`, 'Abrir o circuito']);
  }
  if (eHoje && d.etapa.fim && diasEntre(hoje, deISO(d.etapa.fim)) <= 2) avisos.push([`Fim das semanas ${esc(d.etapa.semanas)}. ${rico(plano.criterioAvanco)}`, '#semana', 'Avançar ou repetir a etapa']);
  return avisos.map(([txt, href, rotulo]) => `<div class="aviso"><p>${txt}</p>${href ? `<a class="botao" href="${href}">${rotulo}</a>` : ''}</div>`).join('');
}
function telaDia(d, inicial) {
  const { plano, hoje } = app, t = plano.treinos[d.treino], circuito = d.treino === 'circuito', cor = CORES[d.treino] ?? 'aco';
  const avulso = d.rota.startsWith('dia-');
  // Em ordem de data: na primeira semana, a segunda (28/12) vem por último.
  const dias = avulso ? '' : `<nav aria-label="Dias da semana"><ol class="dias">${SLUGS.map(s => diaDaSemana(plano, hoje, s)).sort((x, y) => x.data - y.data).map(x =>
    `<li><a href="#${x.slug}" ${x.slug === d.slug ? 'aria-current="true"' : ''} aria-label="${esc(`${x.dia}, ${dataLonga(x.data)}: ${x.atividade}`)}">
      <span>${x.iso === paraISO(hoje) ? 'hoje' : minuscula(x.dia).slice(0, 3)}</span><b>${x.data.getDate()}</b>
      <i data-cor="${CORES[x.treino] ?? ''}" class="disco ${x.treino ? '' : 'vazio'}"></i></a></li>`).join('')}</ol></nav>`;

  let corpo;
  if (circuito) {
    const itens = itensDoDia(d), n = previstas(d);
    corpo = `<section class="bloco"><h2>Cada volta</h2>
        <p>Faça os ${t.volta.length} exercícios em sequência e descanse ${t.descansoVolta} s. São ${n} voltas.</p>
        <div id="voltas">${painelVoltas(d)}</div>${cartoes(d, itens.filter(i => i.tipo === 'volta'))}</section>
      <section class="bloco"><h2>No fim, uma vez só</h2>${cartoes(d, itens.filter(i => i.tipo === 'final'), marcas(d))}</section>
      <section class="bloco" id="esforco"><h2>Como foi o circuito</h2><p>O certo é ficar ofegante, mas conseguindo falar uma frase curta (6 a 7 de 10).</p>
        ${T.nota('Esforço', 0, 10, registro(d)?.esforco, 'data-acao="esforco"')}</section>
      ${d.slug === 'quinta' ? '<p class="rodape">Se as pernas chegarem cansadas na sexta, passe este circuito para o sábado, no lugar da corrida.</p>' : ''}`;
  } else if (t) {
    corpo = `<section class="bloco"><h2>Exercícios</h2>
        <p>RIR ${esc(d.etapa.rir)}: pare cada série quando ainda der para fazer mais ${esc(d.etapa.rir)} com boa técnica.</p>${cartoes(d, t.itens, marcas(d))}</section>
      <p class="rodape">Se a técnica piorar, encerre a série.</p>`;
  } else {
    const p = proximoTreino(plano, d.data);
    corpo = `${d.slug === 'sabado' && d.comecou ? `<section class="bloco"><button class="botao" data-acao="corrida" aria-pressed="${!!registro(d)?.feita}">Corrida feita</button></section>` : ''}
      <section class="bloco"><h2>Próximo treino</h2><p>${esc(plano.treinos[p.treino].nome)}, ${minuscula(p.dia)}, ${dataLonga(p.data)}.</p></section>`;
  }

  tela.innerHTML = `<header class="faixa" data-cor="${cor}"><div class="miolo">${anilha(circuito ? previstas(d) : R.totalSeries(t ?? {}), circuito ? 'voltas' : 'séries')}
      <div class="texto${t ? '' : ' largo'}"><p class="quando">${inicial && diasEntre(hoje, d.data) > 0 ? 'Próximo treino. ' : ''}${esc(quando(d))}</p>
      <h1 tabindex="-1">${esc(t?.nome ?? d.atividade.split(',')[0])}</h1>
      <p>${[d.horario === 'livre' ? 'Opcional, horário livre' : d.horario, d.duracao].filter(Boolean).map(esc).join('<br>')}</p>
      <p>Semana ${d.semanaN}${d.repetida ? ', repetida' : ''}</p><p id="progresso">${progresso(d)}</p></div></div></header>
    <div class="miolo" data-cor="${cor}">${dias}${avisosDoDia(d)}
      ${t ? `<section class="bloco"><h2>Aquecimento</h2><p>${esc(plano.aquecimento[circuito ? 'circuito' : 'musculacao'])}</p></section>` : ''}
      ${corpo}${t ? `<p class="rodape">${rico(plano.regras.find(r => r.includes('médico')))}</p>` : ''}</div>`;
}

/* ---------- tela do exercício ---------- */
function doses(d, i) {
  const t = app.plano.treinos[d.treino];
  if (i.tipo === 'volta') return [['Repetições por volta', i.porVolta], ['Voltas', previstas(d)], ['Descanso entre voltas', `${t.descansoVolta} s`]];
  if (i.tipo === 'final') return [['Tempo', `${i.tempo} s`], ['Quantas vezes', i.lados ? '1 de cada lado' : '1']];
  const par = grupos(t.itens).find(g => g.includes(i));
  return [['Séries', i.series], ['Repetições', i.reps], [par.length > 1 ? 'Descanso, após os dois' : 'Descanso', `${par.at(-1).descanso} s`]];
}
const parDe = (d, i) => app.plano.treinos[d.treino].itens && grupos(app.plano.treinos[d.treino].itens).find(g => g.length > 1 && g.includes(i));

function blocoRegistro(d, i) {
  if (i.tipo === 'final') return marcasPrancha(d, i);
  if (i.tipo) return '';
  const ultima = R.ultimaVez(app.dados, i.id, d.iso), graviton = GRAVITON.includes(i.id), par = parDe(d, i), base = i.reps.split('–')[0];
  const sugerida = n => serieDe(d, i.id, n - 1).carga ?? ultima?.series[n]?.carga ?? ultima?.series.at(-1)?.carga;
  const valor = n => n == null ? '' : String(n).replace('.', ',');
  return `<h2>Suas séries</h2>
    ${ultima ? `<p class="ultima">Última vez, ${dataCurta(ultima.dia)}: ${esc(ultima.series.map(R.textoSerie).join(', '))}</p>` : ''}
    ${R.podeSubir(i, ultima) ? `<p class="dica">Você fez o topo da faixa em todas as séries. Se foi com o RIR da semana, ${graviton ? 'diminua o peso da máquina' : 'aumente a carga'} o mínimo possível e volte para ${base} repetições.</p>` : ''}
    <div class="series"><div class="cab" aria-hidden="true"><span></span><span>${graviton ? 'Ajuda (kg)' : 'Carga (kg)'}</span><span>Reps</span><span></span></div>
    ${Array.from({ length: i.series }, (_, n) => { const s = serieDe(d, i.id, n); return `<div><b>${n + 1}</b>
      <input id="carga-${n}" data-campo="carga" data-n="${n}" inputmode="decimal" autocomplete="off" aria-label="${graviton ? 'Ajuda' : 'Carga'} em kg, série ${n + 1}" value="${valor(s.carga)}" placeholder="${valor(sugerida(n))}">
      <input id="reps-${n}" data-campo="reps" data-n="${n}" inputmode="numeric" autocomplete="off" aria-label="Repetições, série ${n + 1}" value="${valor(s.reps)}" placeholder="${esc(i.reps)}">
      <button class="botao" id="feita-${n}" data-acao="serie" data-id="${i.id}" data-n="${n}" aria-pressed="${!!s.feita}" aria-label="Série ${n + 1} feita">Feita</button></div>`; }).join('')}</div>
    ${par ? `<p class="nota">${par[0] === i ? `Depois de cada série, faça uma de <a href="#${d.rota}-${par[1].id}" data-troca>${esc(minuscula(app.porId[par[1].id].nome))}</a>, sem descansar.`
      : `Descanse ${i.descanso} s e volte para <a href="#${d.rota}-${par[0].id}" data-troca>${esc(minuscula(app.porId[par[0].id].nome))}</a>.`}</p>` : ''}`;
}

function telaExercicio(d, id) {
  const e = app.porId[id], fase2 = d && d.rota in FASE2;
  const itens = d ? itensDoDia(d) : [], n = itens.findIndex(i => i.id === id), i = itens[n], t = d && app.plano.treinos[d.treino];
  const par = d && parDe(d, i), outro = par && app.porId[par.find(x => x !== i).id];
  const vizinho = (k, rotulo, classe) => itens[k]
    ? `<a class="botao ${classe}" href="#${d.rota}-${itens[k].id}" data-toca data-troca>${rotulo}: ${esc(app.porId[itens[k].id].nome)}</a>` : '';
  const usos = d ? '' : `<h2>Nos treinos</h2><ul class="pontos">${Object.values(app.plano.treinos).flatMap(x => {
    if (x.volta) { const v = x.volta.find(y => y.id === id); return v ? [`${x.nome}: ${/^\d+$/.test(v.porVolta) ? `${v.porVolta} reps` : v.porVolta} por volta`] : x.final.includes(id) ? [`${x.nome}: uma vez, no fim`] : []; }
    return x.itens.filter(y => y.id === id).map(y => `${x.nome}${x.fase === 2 ? ' (Fase 2)' : ''}: ${y.series} × ${y.reps}`);
  }).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

  tela.innerHTML = `<div data-cor="${d ? CORES[d.treino] : 'aco'}">
    <div class="topo"><div class="miolo"><a href="#${d ? d.rota : 'exercicios'}" data-voltar><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg>${esc(d ? t.nome : 'Exercícios')}</a>
      ${d ? `<span>${n + 1} de ${itens.length}</span>` : ''}</div></div>
    <article class="miolo exercicio"><div class="lado">
      <div class="video" id="video"></div></div>
      <div class="ficha"><h1 tabindex="-1">${esc(e.nome)}</h1><p class="musculos">${esc(e.musculos.join(', '))}${i?.nota ? `. ${esc(i.nota[0].toUpperCase() + i.nota.slice(1))}` : ''}</p>
        ${d ? `<dl class="doses">${doses(d, i).map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${esc(v)}</dd></div>`).join('')}</dl>` : ''}
        ${outro && fase2 ? `<p class="nota">Alterne com ${esc(minuscula(outro.nome))}: uma série de cada, depois o descanso.</p>` : ''}
        <div id="registro">${d && !fase2 ? blocoRegistro(d, i) : ''}</div>
        <h2>Como fazer</h2><p>${esc(e.comoFazer)}</p>
        <h2>Erro comum</h2><p>${esc(e.erroComum)}.</p>
        ${GRAVITON.includes(id) ? '<p class="nota">No gráviton, mais peso na máquina é mais ajuda. Evoluir é diminuir esse peso.</p>' : ''}${usos}
        <div class="acoes">${vizinho(n + 1, 'Próximo', 'cheio larga')}${vizinho(n - 1, 'Anterior', 'larga')}
          <a class="botao larga" href="${noYouTube(e.videoId)}" target="_blank" rel="noopener">Abrir no YouTube</a></div>
        <div class="conferir"><p id="pergunta"><b>O vídeo mostra este exercício?</b></p>
          <div class="acoes" role="group" aria-labelledby="pergunta">
            <button class="botao" data-acao="video" data-certo="1" aria-pressed="${marca(e) === true}">Sim, é este</button>
            <button class="botao" data-acao="video" data-certo="0" aria-pressed="${marca(e) === false}">Vídeo errado</button></div>
          ${e.videoTitulo ? `<p class="credito">No YouTube: ${esc(e.videoTitulo)}, de ${esc(e.videoCanal)}</p>` : ''}</div>
      </div></article></div>`;

  const caixa = $('video');
  caixa.innerHTML = `<button class="mini" aria-label="Ver o vídeo: ${esc(e.nome)}"><img src="${miniatura(e.videoId)}" alt=""><span class="play">${TOCAR}</span></button>`;
  caixa.firstChild.onclick = () => abrirPlayer(caixa, e);
  // Quem volta para marcar a próxima série não quer o vídeo começando de novo.
  const comecou = d && !fase2 && registro(d)?.series?.[id]?.some(s => s?.feita);
  if (tocarAgora && !comecou) abrirPlayer(caixa, e);
}

// O player só entra na página depois do toque.
function abrirPlayer(caixa, e) {
  clearTimeout(vigia);
  if (!navigator.onLine) return falhou(caixa, e, 'Sem internet. O vídeo precisa de conexão.');
  const f = document.createElement('iframe');
  f.title = `Vídeo: ${e.nome}`;
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.src = player(e.videoId);
  f.onload = () => clearTimeout(vigia);
  document.addEventListener('securitypolicyviolation', ev => {
    if (/frame-src|child-src|default-src/.test(ev.effectiveDirective) && f.isConnected) falhou(caixa, e, 'Esta página não consegue tocar o vídeo aqui dentro.');
  }, { signal: AbortSignal.timeout(15000) });
  caixa.replaceChildren(f);
  vigia = setTimeout(() => f.isConnected && falhou(caixa, e, 'O vídeo não carregou.'), 12000);
}
function falhou(caixa, e, motivo) {
  clearTimeout(vigia);
  caixa.innerHTML = `<div class="falha" role="status"><p>${motivo}</p><a class="botao" href="${noYouTube(e.videoId)}" target="_blank" rel="noopener">Abrir no YouTube</a></div>`;
}

/* ---------- ações dos botões ---------- */
// Redesenha só o que mudou: o vídeo aberto continua tocando.
function atualizar() {
  const { d, id } = atual, foco = document.activeElement?.id;
  if (id) { const i = itensDoDia(d).find(x => x.id === id); $('registro').innerHTML = blocoRegistro(d, i); }
  else {
    $('progresso').textContent = progresso(d);
    for (const b of tela.querySelectorAll('[data-acao="serie"]')) b.setAttribute('aria-pressed', !!serieDe(d, b.dataset.id, +b.dataset.n).feita);
    for (const b of tela.querySelectorAll('[data-acao="prancha"]')) b.setAttribute('aria-pressed', !!registro(d)?.pranchas?.[b.dataset.id]);
    if ($('voltas')) $('voltas').innerHTML = painelVoltas(d);
    for (const b of tela.querySelectorAll('[data-acao="esforco"]')) b.setAttribute('aria-pressed', registro(d)?.esforco === +b.dataset.valor);
    tela.querySelector('[data-acao="corrida"]')?.setAttribute('aria-pressed', !!registro(d)?.feita);
  }
  if (foco) $(foco)?.focus({ preventScroll: true });
}
function anotar(mudar) {
  const { d } = atual;
  mudar(R.abrirDia(app.dados, app.plano, d, app.hoje), d);
  R.limparDia(app.dados, d.iso);
  salvar();
}
function serie(r, id, n) {
  const l = r.series[id] ??= [];
  for (let k = 0; k <= n; k++) l[k] ??= {};
  return l[n];
}
async function copiar(texto, feito) {
  try { await navigator.clipboard.writeText(texto); recado(feito); }
  catch {
    // Sem permissão para copiar: mostra o texto para copiar à mão.
    const c = document.createElement('dialog');
    c.innerHTML = '<p>Selecione e copie o texto:</p><textarea rows="10" readonly></textarea><form method="dialog"><button class="botao">Fechar</button></form>';
    c.querySelector('textarea').value = texto; c.onclose = () => c.remove();
    document.body.append(c); c.showModal(); c.querySelector('textarea').select();
  }
}
async function baixar(tipo) {
  const texto = tipo === 'csv' ? R.csv(app.dados) : R.backup(app.dados), mime = tipo === 'csv' ? 'text/csv' : 'application/json';
  const arquivo = new File([texto], `treino-${paraISO(app.hoje)}.${tipo}`, { type: mime });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function restaurar(texto) {
  let novo;
  try { novo = R.lerBackup(texto); } catch { return recado('Este texto não é um backup deste app. Nada foi alterado.'); }
  app.dados = R.juntar(app.dados, novo);
  salvar(); replanejar(); mostrar();
  const n = Object.keys(novo.dias).length;
  recado(`Backup restaurado: ${n} ${n === 1 ? 'treino' : 'treinos'} no arquivo.`);
}
const replanejar = () => { app.plano = comRepeticoes(app.base, app.dados.repeticoes); };

const acoes = {
  serie(b) {
    const id = b.dataset.id, n = +b.dataset.n; let feita;
    anotar((r, d) => {
      const s = serie(r, id, n), ultima = R.ultimaVez(app.dados, id, d.iso);
      feita = s.feita = !s.feita;
      if (feita) s.carga ??= r.series[id][n - 1]?.carga ?? ultima?.series[n]?.carga ?? ultima?.series.at(-1)?.carga ?? null;
    });
    atualizar();
    if (!feita) return timer.parar();
    const { d } = atual, itens = itensDoDia(d), grupo = grupos(itens).find(g => g.some(x => x.id === id));
    if (itens.every(x => itemFeito(d, x))) { timer.parar(); recado('Treino completo.'); }
    else if (grupo.at(-1).id === id) timer.iniciar([{ nome: 'Descanso', s: grupo.at(-1).descanso }]);
    else timer.parar();
  },
  volta() {
    let acabou;
    anotar((r, d) => { if (!r.voltas) r.previstas = d.voltas; acabou = ++r.voltas >= r.previstas; });
    atualizar();
    if (acabou) timer.parar(); else timer.iniciar([{ nome: 'Descanso', s: app.plano.treinos.circuito.descansoVolta }]);
    $('voltas').querySelector('button')?.focus({ preventScroll: true });
  },
  'desfazer-volta'() { anotar(r => { r.voltas--; }); timer.parar(); atualizar(); },
  caminhada() { anotar(r => { r.caminhada = !r.caminhada; }); atualizar(); },
  corrida() { anotar(r => { r.feita = !r.feita; }); atualizar(); },
  esforco(b) { const v = +b.dataset.valor; anotar(r => { r.esforco === v ? delete r.esforco : r.esforco = v; }); atualizar(); },
  prancha(b) { anotar(r => { r.pranchas[b.dataset.id] = !r.pranchas[b.dataset.id]; }); atualizar(); },
  cronometrar(b) {
    const { d } = atual, i = itensDoDia(d).find(x => x.id === b.dataset.id), pronto = { nome: 'Prepare-se', s: 5 };
    timer.iniciar(i.lados ? [pronto, { nome: 'Primeiro lado', s: i.tempo }, { nome: 'Troque de lado', s: 5 }, { nome: 'Segundo lado', s: i.tempo }]
      : [pronto, { nome: 'Prancha', s: i.tempo }], { aoFim: 'Prancha feita', prancha: i.id, dia: d.iso });
  },
  video(b) {
    const e = app.porId[atual.id], certo = b.dataset.certo === '1';
    if (marca(e) === certo) delete app.dados.videos[e.id]; else app.dados.videos[e.id] = { videoId: e.videoId, certo };
    salvar();
    for (const x of tela.querySelectorAll('[data-acao="video"]')) x.setAttribute('aria-pressed', marca(e) === (x.dataset.certo === '1'));
  },
  repetir(b) { mudarEtapa(b.dataset.etapa, 1); recado('Etapa repetida. As seguintes foram empurradas em 14 dias.'); },
  'desfazer-repetir'(b) { mudarEtapa(b.dataset.etapa, -1); recado('Repetição desfeita.'); },
  semana(b) { T.checkin.segunda = somar(T.checkin.segunda, +b.dataset.passo); mostrar(); },
  escala(b) {
    const s = semanaAberta(), c = b.dataset.campo, v = +b.dataset.valor;
    s[c] === v ? delete s[c] : s[c] = v; salvar();
    for (const x of tela.querySelectorAll(`[data-campo="${c}"]`)) x.setAttribute('aria-pressed', s[c] === +x.dataset.valor);
  },
  'copiar-resumo'() { copiar(R.resumoTexto(app.plano, app.dados, T.checkin.segunda, app.hoje), 'Resumo copiado.'); },
  'copiar-json'() { copiar(R.backup(app.dados), 'Backup copiado.'); },
  'copiar-csv'() { copiar(R.csv(app.dados), 'Planilha copiada.'); },
  'copiar-videos'() { copiar($('erradas').innerText, 'Lista copiada.'); },
  baixar(b) { baixar(b.dataset.tipo); },
  restaurar() { restaurar($('colado').value); },
};
function mudarEtapa(etapa, n) {
  const r = app.dados.repeticoes; r[etapa] = Math.max(0, (r[etapa] ?? 0) + n); if (!r[etapa]) delete r[etapa];
  salvar(); replanejar(); mostrar();
}
const semanaAberta = () => app.dados.semanas[paraISO(T.checkin.segunda)] ??= {};

/* ---------- campos: tudo é salvo enquanto se digita ---------- */
// Devolve número, null para vazio ou undefined para texto que não é número.
function lerNumero(texto, inteiro) {
  const t = texto.trim();
  if (!t) return null;
  if (inteiro) return /^\d{1,3}(\.\d{3})+$|^\d{1,6}$/.test(t) ? Number(t.replaceAll('.', '')) : undefined;
  return /^\d{1,3}([.,]\d{1,2})?$/.test(t) ? Number(t.replace(',', '.')) : undefined;
}
tela.addEventListener('input', ev => {
  const c = ev.target, q = c.dataset;
  if (c.id === 'busca' || c.id === 'musculo') { T.filtro[c.id === 'busca' ? 'nome' : 'musculo'] = c.value; $('achados').innerHTML = T.listaExercicios(); return; }
  if (q.sinal != null) { app.dados.sinais[q.sinal] = c.checked; salvar(); $('sinais').innerHTML = T.sinaisFase2(); $(c.id).focus(); return; }
  if (!q.campo && !q.medida && !q.semana && !q.perfil) return;
  const v = lerNumero(c.value, q.campo === 'reps' || q.medida === 'passos');
  if (v === undefined) return;
  c.removeAttribute('aria-invalid');
  const por = (o, k) => { v === null ? delete o[k] : o[k] = v; };
  if (q.campo) anotar(r => por(serie(r, atual.id, +q.n), q.campo));
  if (q.medida) { const m = app.dados.medidas[q.dia] ??= {}; por(m, q.medida); if (!Object.keys(m).length) delete app.dados.medidas[q.dia]; }
  if (q.semana) por(semanaAberta(), q.semana);
  if (q.perfil) { por(app.dados.perfil, q.perfil); $('sinais').innerHTML = T.sinaisFase2(); }
  if (!q.campo) salvar();
  if (q.medida || q.semana) $('medias').innerHTML = T.medias();
});
tela.addEventListener('change', async ev => {
  const c = ev.target, q = c.dataset;
  if (c.id === 'arquivo' && c.files[0]) return restaurar(await c.files[0].text());
  if ((q.campo || q.medida || q.semana || q.perfil) && lerNumero(c.value, q.campo === 'reps' || q.medida === 'passos') === undefined) {
    c.setAttribute('aria-invalid', 'true'); recado('Use só números, como 42,5. Este valor não foi salvo.');
  }
});

/* ---------- navegação ---------- */
const ICONES = { hoje: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>', semana: '<path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4"/>', exercicios: '<path d="M8 12h8M8 6v12M16 6v12M4 9v6M20 9v6"/>',
  dieta: '<path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M17 21V3c-2 1-3 4-3 8h3"/>', checkin: '<path d="M4 20V4M4 20h16M8 15l4-5 3 3 5-7"/>' };
const ABAS = [['hoje', 'Hoje', '#'], ['semana', 'Semana', '#semana'], ['exercicios', 'Exercícios', '#exercicios'], ['dieta', 'Dieta', '#dieta'], ['checkin', 'Check-in', '#checkin']];
function mostrar() {
  clearTimeout(vigia);
  const agora = new Date(); app.hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const { plano, hoje } = app, h = location.hash.slice(1);
  let aba = 'hoje'; atual = null;
  const abrir = (d, id, inicial) => {
    if (id && d.treino && itensDoDia(d).some(i => i.id === id)) { atual = { d, id }; telaExercicio(d, id); }
    else { atual = { d }; telaDia(d, inicial); }
  };
  const avulso = h.match(/^dia-(\d{4}-\d\d-\d\d)(?:-(.+))?$/), [, prefixo, id] = h.match(/^([a-z0-9]+)(?:-(.+))?$/) ?? [];
  const telas = { semana: T.telaSemana, exercicios: T.telaExercicios, dieta: T.telaDieta, checkin: T.telaCheckin, fase2: T.telaFase2 };
  if (avulso) { const d = diaEm(plano, deISO(avulso[1])); abrir({ ...d, rota: `dia-${d.iso}` }, avulso[2]); }
  else if (telas[h]) { aba = h === 'fase2' ? 'semana' : h; tela.innerHTML = telas[h](); }
  else if (prefixo === 'ex' && app.porId[id]) { aba = 'exercicios'; atual = { d: null, id }; telaExercicio(null, id); }
  else if (prefixo in FASE2) {
    const d = { rota: prefixo, treino: FASE2[prefixo] }; aba = 'semana';
    if (id && plano.treinos[d.treino].itens.some(i => i.id === id)) { atual = { d, id }; telaExercicio(d, id); }
    else tela.innerHTML = T.telaTreinoFase2(prefixo);
  }
  else if (SLUGS.includes(prefixo)) { const d = diaDaSemana(plano, hoje, prefixo); abrir(d, id, d.iso === emFoco(plano, hoje).iso); }
  else abrir(emFoco(plano, hoje), null, true);
  tocarAgora = false;
  mostrar.dia = paraISO(hoje);
  abas.innerHTML = ABAS.map(([k, nome, href]) => `<a href="${href}" ${k === aba ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[k]}</svg>${nome}</a>`).join('');
}
// Miniatura que não carrega dá lugar à cor do treino.
tela.addEventListener('error', ev => ev.target.tagName === 'IMG' && ev.target.remove(), true);
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-acao]');
  if (b) return acoes[b.dataset.acao](b);
  const a = ev.target.closest('a[href^="#"]');
  if (!a) return;
  rolagem[location.hash] = scrollY;
  tocarAgora = 'toca' in a.dataset;
  if (!('voltar' in a.dataset)) delete rolagem[a.hash];
  // "#" sozinho não dispara hashchange quando já se está no início.
  if ('troca' in a.dataset) { ev.preventDefault(); location.replace(a.getAttribute('href')); }
  else if (a.getAttribute('href') === '#' && !location.hash.slice(1)) { ev.preventDefault(); scrollTo(0, 0); }
});
history.scrollRestoration = 'manual';
addEventListener('hashchange', () => {
  mostrar();
  scrollTo(0, rolagem[location.hash] ?? 0);
  tela.querySelector('h1')?.focus({ preventScroll: true });
});
// O app fica aberto de um dia para o outro: ao voltar, confere a data.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && app.plano && !location.hash.includes('-') && mostrar.dia !== paraISO(new Date())) { T.checkin.segunda = null; mostrar(); }
});

try {
  const r = await fetch('treinos.json');
  if (!r.ok) throw new Error(r.status);
  app.base = await r.json();
  app.porId = Object.fromEntries(app.base.exercicios.map(e => [e.id, e]));
  app.dados = R.carregar();
  replanejar(); mostrar();
  // Prancha cronometrada até o fim fica marcada, mesmo que a tela tenha mudado.
  timer.ligar(e => {
    if (!e.prancha) return;
    const d = diaEm(app.plano, deISO(e.dia));
    R.abrirDia(app.dados, app.plano, d, app.hoje).pranchas[e.prancha] = true;
    salvar();
    if (atual?.d?.iso === e.dia) atualizar();
  });
  if ('serviceWorker' in navigator && self === top) {
    // Procura versão nova ao abrir e ao voltar para o app; ela entra na abertura seguinte.
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => {
      if (!document.hidden) r.update().catch(() => {});
    }), () => {});
  }
} catch (erro) {
  console.error(erro);
  tela.innerHTML = '<p class="carregando">Não foi possível carregar o treino. Verifique a conexão e abra de novo.</p>';
}
