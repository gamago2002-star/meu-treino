// Telas de semana, exercícios, dieta, check-in e próxima fase. Cada função devolve HTML.
import { SLUGS, deISO, paraISO, somar, segundaDe, diaDaSemana, etapaEm } from './plano.js';
import * as R from './registro.js';
import { app, CORES, FASE2, esc, rico, minuscula, dataLonga, dataCurta, num, quadro, avisoTroca, marca, cartoes, anilha, topoSimples, tabela } from './comum.js';

const NOMES = { feito: 'Feito', parcial: 'Parcial', perdido: 'Não feito', caminhada: 'Caminhada' };
const selo = s => s ? `<span class="selo ${s}">${NOMES[s]}</span>` : '';
const lista = l => `<ul class="pontos">${l.map(t => `<li>${rico(t)}</li>`).join('')}</ul>`;

/* ---------- semana ---------- */
export function telaSemana() {
  const { plano, dados, hoje } = app, atual = etapaEm(plano, hoje);
  const dias = SLUGS.map(s => diaDaSemana(plano, hoje, s)).sort((a, b) => a.data - b.data);
  const i = plano.etapas.indexOf(atual);
  return `${topoSimples('Semana', `${minuscula(dias[0].dia)}, ${dataLonga(dias[0].data)}, a ${minuscula(dias[6].dia)}, ${dataLonga(dias[6].data)}`)}
  <div class="miolo">
    <ol class="linhas">${dias.map(d => {
      const r = dados.dias[d.iso];
      return `<li><a href="#${d.slug}" data-cor="${CORES[d.treino] ?? ''}"><i class="disco ${d.treino ? '' : 'vazio'}"></i>
        <span><b>${esc(plano.treinos[d.treino]?.nome ?? d.atividade)}</b>
        <small>${d.iso === paraISO(hoje) ? 'hoje' : minuscula(d.dia)}, ${dataCurta(d.iso)}${d.horario && d.horario !== 'livre' ? `, ${d.horario}` : ''}${d.duracao ? `, ${d.duracao}` : ''}</small>
        ${R.detalhe(r) ? `<small>${esc(R.detalhe(r))}</small>` : ''}</span>${selo(R.situacao(d, r, hoje))}</a></li>`;
    }).join('')}</ol>

    <section class="bloco"><h2>Evolução</h2><p>${rico(plano.criterioAvanco)}</p>
      <ol class="etapas">${plano.etapas.map((e, k) => `<li${k === i ? ' class="agora"' : ''}>
        <div><b>Semanas ${esc(e.semanas)}</b><small>${dataCurta(e.inicio)}${e.fim ? ` a ${dataCurta(e.fim)}` : ' em diante'}${e.vezes ? `, repetida ${e.vezes === 1 ? '1 vez' : `${e.vezes} vezes`}` : ''}</small></div>
        <dl><div><dt>Voltas ter/qui</dt><dd>${e.voltasTerca}/${e.voltasQuinta}</dd></div><div><dt>Completo</dt><dd>${e.percentual}%</dd></div>
          <div><dt>Prancha</dt><dd>${e.prancha} s</dd></div><div><dt>Lateral</dt><dd>${e.pranchaLateral} s</dd></div><div><dt>RIR</dt><dd>${esc(e.rir)}</dd></div></dl>
        ${e.fim && (k === i || k === i - 1) ? `<button class="botao" data-acao="repetir" data-etapa="${esc(e.semanas)}">Repetir semanas ${esc(e.semanas)}</button>` : ''}
        ${e.vezes ? `<button class="botao" data-acao="desfazer-repetir" data-etapa="${esc(e.semanas)}">Desfazer a repetição</button>` : ''}</li>`).join('')}</ol></section>

    <section class="bloco"><h2>Regras da musculação</h2>${lista(plano.regras)}</section>
    <section class="bloco proxima" data-cor="aco"><h2>Próxima fase</h2><p>Fase 2: ganhar massa. ${esc(plano.fase2.previsao)}</p>
      <a class="botao cheio" href="#fase2">Ver a Fase 2</a></section>
  </div>`;
}

/* ---------- próxima fase ---------- */
export function telaFase2() {
  const { plano } = app, f = plano.fase2, rota = t => Object.keys(FASE2).find(k => FASE2[k] === t);
  return `${topoSimples('Fase 2', 'Próxima fase: ganhar massa')}
  <div class="miolo"><section class="bloco"><p>${esc(f.previsao)}</p></section>
    <ol class="linhas">${plano.semanaFase2.map(d => {
      const dentro = `<i class="disco ${d.treino ? '' : 'vazio'}"></i><span><b>${esc(d.atividade)}</b><small>${minuscula(d.dia)}</small></span>`;
      return `<li>${d.treino ? `<a href="#${rota(d.treino)}" data-cor="${CORES[d.treino]}">${dentro}</a>` : `<div>${dentro}</div>`}</li>`;
    }).join('')}</ol>
    <section class="bloco"><p>${esc(f.tresVezes)}</p></section>
    <section class="bloco"><h2>Evolução</h2>${tabela(['Período', 'Treino'], f.periodos)}</section>
    <section class="bloco"><h2>Comida</h2>${lista(f.comida)}</section>
    <section class="bloco"><h2>Ajustes</h2>${tabela(['Média de 3 a 4 semanas', 'Ajuste'], f.ajustes)}</section>
    <section class="bloco"><p>${rico(f.corte)}</p></section></div>`;
}
export function telaTreinoFase2(rota) {
  const id = FASE2[rota], t = app.plano.treinos[id], series = R.totalSeries(t);
  return `<header class="faixa" data-cor="${CORES[id]}"><div class="miolo">${anilha(series, 'séries')}<div class="texto"><p class="quando">Próxima fase</p>
    <h1 tabindex="-1">${esc(t.nome)}</h1><p>${esc(app.plano.semanaFase2.find(d => d.treino === id).dia)}</p></div></div></header>
    <div class="miolo" data-cor="${CORES[id]}"><section class="bloco"><h2>Exercícios</h2>${cartoes({ rota, treino: id }, t.itens)}</section>
    <p class="rodape"><a href="#fase2">Voltar para a Fase 2</a></p></div>`;
}

/* ---------- todos os exercícios ---------- */
const simples = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const filtro = { nome: '', musculo: '' };
export function listaExercicios() {
  const l = app.plano.exercicios.filter(e => simples(e.nome).includes(simples(filtro.nome.trim()))
    && (!filtro.musculo || e.musculos.some(m => m === filtro.musculo || m.startsWith(filtro.musculo + ' '))));
  return l.length ? `<p class="conta">${l.length} ${l.length === 1 ? 'exercício' : 'exercícios'}</p><ol class="cartoes">${l.map(e => `<li class="cartao"><a href="#ex-${e.id}" data-toca>${quadro(e)}
    <span class="dados"><h3>${esc(e.nome)}</h3><small>${esc(e.musculos.join(', '))}</small>${e.fase === 2 ? '<small>só na Fase 2</small>' : ''}${avisoTroca(e)}</span></a></li>`).join('')}</ol>`
    : '<p class="conta">Nenhum exercício com esse nome e músculo.</p>';
}
export function telaExercicios() {
  const musculos = [...new Set(app.plano.exercicios.flatMap(e => e.musculos))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return `${topoSimples('Exercícios')}<div class="miolo" data-cor="aco">
    <div class="busca"><label for="busca">Nome<input id="busca" type="search" autocomplete="off" value="${esc(filtro.nome)}"></label>
      <label for="musculo">Músculo<select id="musculo"><option value="">Todos</option>${musculos.map(m => `<option${m === filtro.musculo ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label></div>
    <div id="achados">${listaExercicios()}</div></div>`;
}

/* ---------- dieta ---------- */
export function telaDieta() {
  const d = app.plano.dieta;
  return `${topoSimples('Dieta', 'Fase 1, metas por dia')}<div class="miolo">
    <dl class="metas">${d.metas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="num">${esc(v)}</dd></div>`).join('')}</dl>
    <section class="bloco"><h2>Refeições</h2><ol class="refeicoes">${d.refeicoes.map(r => `<li><h3>${esc(r.nome)}</h3><p>${esc(r.comer)}</p>
      <small>${esc(r.proteina)} de proteína, ${esc(r.calorias)} kcal</small></li>`).join('')}
      <li class="soma"><h3>Total do dia</h3><small>${esc(d.total.proteina)} de proteína, ${esc(d.total.calorias)} kcal</small></li></ol></section>
    <section class="bloco"><h2>Trocas e avisos</h2>${lista(d.notas)}</section></div>`;
}

/* ---------- check-in ---------- */
export const checkin = { segunda: null };
export function semanaPadrao() {
  // Na segunda, o check-in fecha a semana que passou.
  const seg = segundaDe(app.hoje);
  return paraISO(app.hoje) >= app.plano.primeiroCheckin && paraISO(seg) === paraISO(app.hoje) ? somar(seg, -7) : seg;
}
const campo = (id, rotulo, valor, atributos, modo = 'decimal') => `<label for="${id}">${rotulo}<input id="${id}" inputmode="${modo}" autocomplete="off" value="${valor ?? ''}" ${atributos}></label>`;
const comVirgula = n => n == null ? '' : String(n).replace('.', ',');
export const nota = (rotulo, de, ate, valor, atributos) => `<div class="nota-escala" role="group" aria-label="${rotulo}"><span>${rotulo}</span><div>${Array.from({ length: ate - de + 1 }, (_, i) =>
  `<button data-valor="${de + i}" ${atributos} aria-pressed="${valor === de + i}">${de + i}</button>`).join('')}</div></div>`;

export function medias() {
  const { plano, dados, hoje } = app, seg = checkin.segunda, s = R.semana(plano, dados, seg, hoje), r = R.ritmo(plano, dados, seg, hoje);
  const linha = R.linhaDoAjuste(r);
  let leitura = 'O ritmo aparece quando houver peso anotado nesta semana e duas semanas antes.';
  if (r) {
    leitura = r.perda === 0 ? 'Peso estável nas últimas 2 semanas.' : `${r.perda > 0 ? 'Perdendo' : 'Ganhando'} ${num(Math.abs(r.perda))} kg por semana, na média de 2 semanas.`;
    if (linha === null) leitura += r.perda < 0.3 && r.cinturaBaixou === null ? ' Anote a cintura desta semana e de duas semanas antes para saber se há ajuste.'
      : ' Esse valor fica fora das faixas da tabela, então o plano não define um ajuste.';
  }
  return `<dl class="metas"><div><dt>Peso médio${s.diasComPeso ? `, ${s.diasComPeso} ${s.diasComPeso === 1 ? 'dia' : 'dias'}` : ''}</dt><dd class="num">${s.pesoMedio != null ? `${num(s.pesoMedio)} kg` : '–'}</dd></div>
    <div><dt>Passos por dia, meta ${esc(plano.acompanhamento.passos)}</dt><dd class="num">${s.passosMedios != null ? num(s.passosMedios, 0) : '–'}</dd></div></dl>
    <h3>Ajuste</h3><p>${leitura}</p>${tabela(['Média de 2 semanas', 'Ajuste'], plano.acompanhamento.ajustes, linha)}`;
}
export function sinaisFase2() {
  const { dados, plano } = app, p = dados.perfil, n = plano.acompanhamento.sinais.filter((_, i) => dados.sinais[i]).length;
  const meta = p.metaMin && p.metaMax ? `Peso entre ${num(p.metaMin)} e ${num(p.metaMax)} kg` : 'Peso dentro da sua meta';
  return `${plano.acompanhamento.sinais.map((s, i) => `<label class="marcar"><input type="checkbox" id="sinal-${i}" data-sinal="${i}" ${dados.sinais[i] ? 'checked' : ''}><span>${esc(s.meta ? meta : s.texto)}</span></label>`).join('')}
    <p class="conta" role="status">${n >= 3 ? `<b>${n} de 4 sinais: é hora de passar para a Fase 2.</b> <a href="#fase2">Ver a Fase 2</a>` : `${n} de 4 sinais. A troca é com 3.`}</p>`;
}
export function telaCheckin() {
  const { plano, dados, hoje } = app;
  checkin.segunda ??= semanaPadrao();
  const seg = checkin.segunda, k = paraISO(seg), s = R.semana(plano, dados, seg, hoje), sem = dados.semanas[k] ?? {}, p = dados.perfil;
  const historico = Object.entries(dados.dias).filter(([, r]) => R.detalhe(r)).sort((a, b) => a[0] < b[0] ? 1 : -1);
  const erradas = plano.exercicios.filter(e => marca(e) === false);
  const emMoldura = self !== top;
  return `${topoSimples('Check-in', `Toda segunda, 7h, a partir de ${dataCurta(plano.primeiroCheckin)}`)}<div class="miolo">
    <div class="trocar-semana"><button class="botao" data-acao="semana" data-passo="-7" aria-label="Semana anterior" ${k <= plano.inicio ? 'disabled' : ''}>‹</button>
      <h2>${dataCurta(k)} a ${dataCurta(s.fim)}</h2><button class="botao" data-acao="semana" data-passo="7" aria-label="Próxima semana" ${k >= paraISO(segundaDe(hoje)) ? 'disabled' : ''}>›</button></div>

    <section class="bloco"><h2>Peso e passos</h2><div class="medidas"><div class="cab" aria-hidden="true"><span></span><span>Peso (kg)</span><span>Passos</span></div>
      ${SLUGS.map((slug, i) => { const d = somar(seg, i), iso = paraISO(d), m = dados.medidas[iso] ?? {}, nome = plano.semana[i].dia;
        return `<div><span>${minuscula(nome).slice(0, 3)} ${d.getDate()}</span>
          <input id="peso-${iso}" data-medida="peso" data-dia="${iso}" inputmode="decimal" autocomplete="off" aria-label="Peso, ${nome}" value="${comVirgula(m.peso)}">
          <input id="passos-${iso}" data-medida="passos" data-dia="${iso}" inputmode="numeric" autocomplete="off" aria-label="Passos, ${nome}" value="${m.passos ?? ''}"></div>`; }).join('')}</div>
      <div id="medias">${medias()}</div></section>

    <section class="bloco"><h2>Medidas</h2><div class="dupla">${campo('cintura', 'Cintura (cm)', comVirgula(sem.cintura), 'data-semana="cintura"')}${campo('pescoco', 'Pescoço (cm)', comVirgula(sem.pescoco), 'data-semana="pescoco"')}</div>
      <p class="conta">Tire fotos a cada 4 semanas.</p></section>
    <section class="bloco" id="escalas"><h2>Como foi a semana</h2>${[['Fome', 'fome'], ['Energia', 'energia'], ['Sono', 'sono']].map(([r, c]) => nota(r, 1, 5, sem[c], `data-acao="escala" data-campo="${c}"`)).join('')}</section>

    <section class="bloco"><h2>Treinos da semana</h2><ol class="linhas">${s.dias.length ? s.dias.map(({ d, r, situacao }) => `<li><a href="#dia-${d.iso}" data-cor="${CORES[d.treino] ?? ''}"><i class="disco ${d.treino ? '' : 'vazio'}"></i>
      <span><b>${esc(plano.treinos[d.treino]?.nome ?? 'Corrida leve')}</b><small>${minuscula(d.dia)}, ${dataCurta(d.iso)}${R.detalhe(r) ? `, ${esc(R.detalhe(r))}` : ''}</small></span>${selo(situacao)}</a></li>`).join('') : '<li><div>Nenhum treino marcado.</div></li>'}</ol></section>

    <section class="bloco"><h2>Enviar e guardar</h2><p>Tudo o que você anota fica só neste aparelho. Guarde um backup de vez em quando.</p>
      <div class="acoes"><button class="botao cheio larga" data-cor="aco" data-acao="copiar-resumo">Copiar o resumo da semana</button>
      ${emMoldura ? '<button class="botao" data-acao="copiar-json">Copiar backup (JSON)</button><button class="botao" data-acao="copiar-csv">Copiar planilha (CSV)</button>'
        : '<button class="botao" data-acao="baixar" data-tipo="json">Backup (JSON)</button><button class="botao" data-acao="baixar" data-tipo="csv">Planilha (CSV)</button>'}</div>
      <details><summary>Restaurar um backup</summary><label for="arquivo">Arquivo JSON<input type="file" id="arquivo" accept=".json,application/json"></label>
        <label for="colado">Ou cole o texto do backup<textarea id="colado" rows="4"></textarea></label>
        <p class="conta">O backup se junta ao que já está aqui. Em datas repetidas, vale o backup.</p><button class="botao" data-acao="restaurar">Restaurar o texto colado</button></details></section>

    <section class="bloco"><h2>Sua meta</h2><div class="tripla">${campo('pesoInicial', 'Peso inicial', comVirgula(p.pesoInicial), 'data-perfil="pesoInicial"')}${campo('metaMin', 'Meta, de', comVirgula(p.metaMin), 'data-perfil="metaMin"')}${campo('metaMax', 'até (kg)', comVirgula(p.metaMax), 'data-perfil="metaMax"')}</div></section>
    <section class="bloco"><h2>Quando passar para a Fase 2</h2><div id="sinais">${sinaisFase2()}</div></section>

    <section class="bloco"><h2>Histórico</h2>${historico.length ? `<ol class="linhas">${historico.map(([iso, r]) => `<li><a href="#dia-${iso}" data-cor="${CORES[r.treino] ?? ''}"><i class="disco"></i>
      <span><b>${esc(plano.treinos[r.treino]?.nome ?? 'Corrida leve')}</b><small>${dataCurta(iso)}/${iso.slice(0, 4)}, ${esc(R.detalhe(r))}</small></span></a></li>`).join('')}</ol>` : '<p>Os treinos marcados aparecem aqui.</p>'}</section>
    ${erradas.length ? `<div class="aviso"><p><b>Vídeos marcados para troca</b></p><p id="erradas">${erradas.map(e => `${esc(e.nome)} (${e.videoId})`).join('<br>')}</p>
      <button class="botao" data-acao="copiar-videos">Copiar a lista</button></div>` : ''}
    <p class="rodape"></p></div>`;
}
