// Estado compartilhado e pedaços de tela usados em mais de um lugar.
import { grupos } from './plano.js';

export const app = { base: null, plano: null, porId: null, dados: null, hoje: null };
export const CORES = { 'treino-1': 'vermelho', 'treino-2': 'azul', 'treino-3': 'amarelo', circuito: 'verde',
  'superior-1': 'vermelho', 'inferior-1': 'azul', 'superior-2': 'amarelo', 'inferior-2': 'verde' };
export const FASE2 = { sup1: 'superior-1', inf1: 'inferior-1', sup2: 'superior-2', inf2: 'inferior-2' };
export const GRAVITON = ['barra-fixa', 'paralelas'];
export const TOCAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3v18l16-9z"/></svg>';

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const rico = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
export const minuscula = s => s.toLowerCase();
export const dataLonga = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
export const dataCurta = s => s.slice(8) + '/' + s.slice(5, 7);
export const num = (n, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
export const miniatura = v => `https://i.ytimg.com/vi/${v}/hqdefault.jpg`;
export const noYouTube = v => `https://www.youtube.com/watch?v=${v}`;

// A marca de vídeo certo ou errado vale só para o vídeo atual: ao trocar o videoId, a pergunta volta.
export const marca = e => app.dados.videos[e.id]?.videoId === e.videoId ? app.dados.videos[e.id].certo : null;

// Itens de um treino, na ordem de execução.
export function itensDoDia(d) {
  const t = app.plano.treinos[d.treino];
  if (d.treino !== 'circuito') return t.itens;
  return [
    ...t.volta.map(i => ({ ...i, tipo: 'volta' })),
    ...t.final.map(id => ({ id, tipo: 'final', lados: id === 'prancha-lateral',
      tempo: id === 'prancha' ? d.etapa.prancha : d.etapa.pranchaLateral })),
  ];
}
export function resumo(i) {
  if (i.tipo === 'volta') return [/^\d+$/.test(i.porVolta) ? `${i.porVolta} reps` : i.porVolta, 'por volta'];
  if (i.tipo === 'final') return [`${i.tempo} s`, i.lados ? 'de cada lado' : 'uma vez'];
  return [`${i.series} × ${i.reps}`, (i.descanso ? `descanso ${i.descanso} s` : 'sem descanso, vá para o próximo') + (i.nota ? `, ${i.nota}` : '')];
}
export const quadro = e => `<span class="mini"><img src="${miniatura(e.videoId)}" alt="" loading="lazy"><span class="play">${TOCAR}</span></span>`;
export const avisoTroca = e => marca(e) === false ? '<small class="troca">Vídeo marcado para troca</small>' : '';

export function cartao(d, i, extra = '') {
  const e = app.porId[i.id], [dose, detalhe] = resumo(i);
  return `<li class="cartao"><a href="#${d.rota}-${e.id}" data-toca>${quadro(e)}
    <span class="dados"><h3>${esc(e.nome)}</h3><p class="num">${esc(dose)}</p><small>${esc(detalhe)}</small>${avisoTroca(e)}</span></a>${extra}</li>`;
}
export const cartoes = (d, itens, extra = () => '') => `<ol class="cartoes">${grupos(itens).map(g => g.length === 1 ? cartao(d, g[0], extra(g[0]))
  : `<li class="par"><p>Alternar: uma série de cada, depois ${g[1].descanso} s de descanso</p>
     <ol class="cartoes">${g.map(i => cartao(d, i, extra(i))).join('')}</ol></li>`).join('')}</ol>`;

export function anilha(numero, unidade) {
  return `<svg class="anilha" viewBox="0 0 400 400" aria-hidden="true">
    <circle cx="200" cy="200" r="199" fill="var(--funda)"/><circle cx="200" cy="200" r="184" fill="var(--cor)"/>
    <circle cx="200" cy="200" r="176" fill="none" stroke="var(--funda)" stroke-width="3"/>
    <circle cx="200" cy="200" r="62" fill="var(--funda)"/><circle cx="200" cy="200" r="52" fill="#ccd1d5"/>
    <circle cx="200" cy="200" r="40" fill="#a9b0b6"/><circle cx="200" cy="200" r="25" fill="#24282c"/>
    ${numero ? `<text x="82" y="214" font-size="${numero > 9 ? 78 : 100}">${numero}</text><text x="82" y="244" font-size="24">${unidade}</text>` : ''}</svg>`;
}
export const topoSimples = (titulo, texto = '', cor = 'aco') => `<header class="faixa baixa" data-cor="${cor}"><div class="miolo"><h1 tabindex="-1">${esc(titulo)}</h1>${texto ? `<p>${esc(texto)}</p>` : ''}</div></header>`;
export const tabela = (cabecalho, linhas, destaque) => `<div class="tabela"><table><thead><tr>${cabecalho.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
  <tbody>${linhas.map((l, i) => `<tr${i === destaque ? ' class="vale"' : ''}>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
