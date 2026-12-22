// O que o usuário anota: guardado só no aparelho (localStorage). Os cálculos não usam DOM.
import { deISO, paraISO, somar, segundaDe, diaEm, diasEntre } from './plano.js';

const CHAVE = 'treino:dados';
export const vazio = () => ({ versao: 1, dias: {}, medidas: {}, semanas: {}, repeticoes: {}, perfil: {}, sinais: {}, videos: {} });

export function carregar() {
  try {
    const d = { ...vazio(), ...JSON.parse(localStorage.getItem(CHAVE)) };
    // Primeira versão do app guardava as marcas de vídeo em chave própria.
    d.videos = { ...JSON.parse(localStorage.getItem('treino:videos')), ...d.videos };
    return d;
  } catch { return vazio(); }
}
export function salvar(dados) {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); return true; } catch { return false; }
}

/* ---------- treinos ---------- */
export const totalSeries = t => t.itens?.reduce((s, i) => s + i.series, 0) ?? 0;

// Registro de um dia. A chave é a data marcada no plano; `feitoEm` é o dia em que foi feito.
export function abrirDia(dados, plano, d, hoje) {
  return dados.dias[d.iso] ??= { treino: d.treino ?? 'corrida', feitoEm: paraISO(hoje),
    ...(d.treino === 'circuito' ? { voltas: 0, previstas: d.voltas, pranchas: {} }
      : d.treino ? { series: {}, previstas: totalSeries(plano.treinos[d.treino]) } : {}) };
}
// Apaga o registro que ficou sem nada anotado, para um toque desfeito não contar como treino.
export function limparDia(dados, iso) {
  const r = dados.dias[iso];
  if (!r) return;
  for (const [id, l] of Object.entries(r.series ?? {})) if (!l.some(s => s?.feita || s?.carga != null || s?.reps != null)) delete r.series[id];
  const algo = r.caminhada || r.feita || r.voltas || r.esforco != null || Object.values(r.pranchas ?? {}).some(Boolean) || Object.keys(r.series ?? {}).length;
  if (!algo) delete dados.dias[iso];
}
export const seriesFeitas = r => Object.values(r?.series ?? {}).flat().filter(s => s?.feita).length;

export function situacao(d, r, hoje) {
  if (!d.treino) return r?.feita ? 'feito' : null;
  if (r?.caminhada) return 'caminhada';
  if (r?.treino === 'circuito' && r.voltas) return r.voltas >= r.previstas && r.pranchas.prancha && r.pranchas['prancha-lateral'] ? 'feito' : 'parcial';
  const n = seriesFeitas(r);
  if (n) return n >= r.previstas ? 'feito' : 'parcial';
  // Quinta e sexta ainda podem ser feitas no sábado da mesma semana.
  const prazo = d.slug === 'quinta' || d.slug === 'sexta' ? somar(segundaDe(d.data), 5) : d.data;
  return hoje > prazo ? 'perdido' : null;
}
const kg = n => n.toLocaleString('pt-BR');
export function detalhe(r) {
  if (!r) return '';
  if (r.caminhada) return '30 min de caminhada';
  if (r.treino === 'circuito') return `${r.voltas} de ${r.previstas} voltas${r.esforco != null ? `, esforço ${r.esforco}` : ''}`;
  if (r.treino === 'corrida') return r.feita ? 'feita' : '';
  return `${seriesFeitas(r)} de ${r.previstas} séries`;
}

// Última sessão com o exercício antes de uma data.
export function ultimaVez(dados, id, antesDe) {
  const dia = Object.keys(dados.dias).filter(k => k < antesDe && dados.dias[k].series?.[id]?.some(s => s?.feita)).sort().at(-1);
  return dia ? { dia, series: dados.dias[dia].series[id].filter(s => s?.feita) } : null;
}
export const textoSerie = s => `${s.carga != null ? `${kg(s.carga)} kg` : 'sem carga anotada'}${s.reps != null ? ` × ${s.reps}` : ''}`;

// Regra "subir a carga": topo da faixa em todas as séries da última vez.
export function podeSubir(item, ultima) {
  const [, topo] = item.reps.match(/(\d+)–(\d+)/)?.slice(1).map(Number) ?? [];
  return !!topo && !!ultima && ultima.series.length >= item.series && ultima.series.every(s => s.reps >= topo);
}

/* ---------- semana e check-in ---------- */
const media = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
export function semana(plano, dados, segunda, hoje) {
  const datas = Array.from({ length: 7 }, (_, i) => somar(segunda, i));
  const m = datas.map(d => dados.medidas[paraISO(d)] ?? {});
  const pesos = m.map(x => x.peso).filter(x => x != null), passos = m.map(x => x.passos).filter(x => x != null);
  const dias = datas.map(data => {
    const d = diaEm(plano, data), r = dados.dias[d.iso];
    return { d, r, situacao: situacao(d, r, hoje) };
  }).filter(x => x.d.treino || x.r);
  return { inicio: paraISO(segunda), fim: paraISO(datas[6]), pesoMedio: media(pesos), diasComPeso: pesos.length,
    passosMedios: media(passos), diasComPassos: passos.length, dias, ...dados.semanas[paraISO(segunda)] };
}
// Quilos perdidos por semana, comparando a média desta semana com a de duas semanas antes.
export function ritmo(plano, dados, segunda, hoje) {
  const a = semana(plano, dados, somar(segunda, -14), hoje), b = semana(plano, dados, segunda, hoje);
  if (a.pesoMedio == null || b.pesoMedio == null) return null;
  const perda = Math.round((a.pesoMedio - b.pesoMedio) / 2 * 10) / 10;
  return { perda, cinturaBaixou: a.cintura != null && b.cintura != null ? b.cintura < a.cintura : null };
}
// Linha da tabela de ajustes que vale para o ritmo; null quando o plano não define.
export function linhaDoAjuste(r) {
  if (!r) return null;
  if (r.perda >= 0.5 && r.perda <= 0.8) return 0;
  if (r.perda < 0.3 && r.cinturaBaixou === false) return 1;
  if (r.perda > 1) return 2;
  return null;
}

/* ---------- exportar e importar ---------- */
const br = s => s.split('-').reverse().join('/');
export function resumoTexto(plano, dados, segunda, hoje) {
  const s = semana(plano, dados, segunda, hoje), n1 = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }), dias = n => `${n} ${n === 1 ? 'dia' : 'dias'}`;
  const nomes = { feito: 'feito', parcial: 'parcial', perdido: 'não feito', caminhada: 'trocado por caminhada' };
  const l = [`Check-in: semana de ${br(s.inicio)} a ${br(s.fim)}`,
    `Peso médio: ${s.pesoMedio != null ? `${n1(s.pesoMedio)} kg (${dias(s.diasComPeso)})` : 'não anotado'}`,
    `Cintura: ${s.cintura != null ? `${n1(s.cintura)} cm` : 'não anotada'}`,
    ...(s.pescoco != null ? [`Pescoço: ${n1(s.pescoco)} cm`] : []),
    `Passos por dia: ${s.passosMedios != null ? `${Math.round(s.passosMedios).toLocaleString('pt-BR')} (${dias(s.diasComPassos)})` : 'não anotados'}`,
    `De 1 a 5: fome ${s.fome ?? 'não anotada'}, energia ${s.energia ?? 'não anotada'}, sono ${s.sono ?? 'não anotado'}`, '', 'Treinos:'];
  for (const { d, r, situacao: st } of s.dias) {
    const nome = plano.treinos[d.treino]?.nome ?? 'Corrida leve';
    l.push(`- ${d.dia}, ${nome}: ${[nomes[st] ?? 'a fazer', detalhe(r)].filter(Boolean).join(', ')}`);
    for (const [id, series] of Object.entries(r?.series ?? {})) {
      const f = series.filter(x => x?.feita);
      if (f.length) l.push(`  ${plano.exercicios.find(e => e.id === id)?.nome ?? id}: ${f.map(textoSerie).join('; ')}`);
    }
  }
  return l.join('\n');
}

const COLUNAS = ['data', 'tipo', 'treino', 'exercicio', 'serie', 'carga_kg', 'reps', 'voltas', 'voltas_previstas', 'esforco',
  'peso_kg', 'passos', 'cintura_cm', 'pescoco_cm', 'fome', 'energia', 'sono', 'feito_em'];
export function csv(dados) {
  const linhas = [];
  for (const [data, r] of Object.entries(dados.dias)) {
    const base = { data, treino: r.treino, feito_em: r.feitoEm };
    if (r.caminhada) linhas.push({ ...base, tipo: 'caminhada' });
    else if (r.treino === 'circuito') linhas.push({ ...base, tipo: 'circuito', voltas: r.voltas, voltas_previstas: r.previstas, esforco: r.esforco });
    else if (r.treino === 'corrida') { if (r.feita) linhas.push({ ...base, tipo: 'corrida' }); }
    else for (const [exercicio, series] of Object.entries(r.series)) series.forEach((s, i) => s?.feita
      && linhas.push({ ...base, tipo: 'serie', exercicio, serie: i + 1, carga_kg: s.carga, reps: s.reps }));
  }
  for (const [data, m] of Object.entries(dados.medidas)) linhas.push({ data, tipo: 'medida', peso_kg: m.peso, passos: m.passos });
  for (const [data, s] of Object.entries(dados.semanas)) linhas.push({ data, tipo: 'semana', cintura_cm: s.cintura, pescoco_cm: s.pescoco, fome: s.fome, energia: s.energia, sono: s.sono });
  linhas.sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
  // Ponto e vírgula e vírgula decimal: abre direto no Excel em português.
  const c = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v;
  return '\ufeff' + [COLUNAS, ...linhas.map(l => COLUNAS.map(k => c(l[k])))].map(l => l.join(';')).join('\r\n') + '\r\n';
}
export const backup = dados => JSON.stringify({ app: 'treino', exportadoEm: new Date().toISOString(), dados }, null, 1);

// Lê um backup. Lança erro se não for um arquivo deste app.
export function lerBackup(texto) {
  const { app, dados } = JSON.parse(texto);
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (app !== 'treino' || !obj(dados) || !['dias', 'medidas', 'semanas'].every(k => obj(dados[k]))) throw new Error('formato');
  const data = /^\d{4}-\d\d-\d\d$/;
  for (const k of ['dias', 'medidas', 'semanas']) if (!Object.entries(dados[k]).every(([d, v]) => data.test(d) && obj(v))) throw new Error('formato');
  return { ...vazio(), ...dados };
}
// Junta com o que já existe; em datas repetidas vale o arquivo.
export function juntar(atual, novo) {
  const r = vazio();
  for (const k of Object.keys(r)) if (k !== 'versao') r[k] = { ...atual[k], ...novo[k] };
  return r;
}
