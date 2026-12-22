// Regras de data do plano. Sem DOM, para poder testar no Node.
export const SLUGS = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'];

export const deISO = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const paraISO = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const somar = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const indiceDia = d => (d.getDay() + 6) % 7; // segunda = 0
export const segundaDe = d => somar(d, -indiceDia(d));
// Dias inteiros entre duas datas locais; arredonda para não errar em mudança de horário.
export const diasEntre = (a, b) => Math.round((b - a) / 864e5);

// Aplica o "repetir etapa": cada repetição alonga a etapa em 14 dias e empurra as seguintes.
// `repeticoes` guarda quantas vezes cada etapa foi repetida, pela faixa de semanas ("1–2": 1).
export function comRepeticoes(plano, repeticoes = {}) {
  let atraso = 0;
  const mover = (s, n) => s && paraISO(somar(deISO(s), n));
  const etapas = plano.etapas.map(e => {
    const vezes = e.fim ? repeticoes[e.semanas] ?? 0 : 0;
    const inicio = mover(e.inicio, atraso);
    atraso += 14 * vezes;
    return { ...e, inicio, fim: mover(e.fim, atraso), vezes };
  });
  return { ...plano, etapas };
}
// Semana do plano: uma etapa repetida volta para as mesmas duas semanas.
export function semanaDoPlano(plano, data) {
  const e = etapaEm(plano, data), n = Math.max(0, Math.floor(diasEntre(deISO(e.inicio), data) / 7));
  return { n: parseInt(e.semanas) + (e.fim ? n % 2 : n), repetida: !!e.fim && n >= 2 };
}
export function etapaEm(plano, data) {
  const s = paraISO(data);
  return plano.etapas.findLast(e => e.inicio <= s) ?? plano.etapas[0];
}

// O que está marcado para uma data. `treino` é null em descanso, corrida e antes do primeiro treino.
export function diaEm(plano, data) {
  const i = indiceDia(data);
  const base = plano.semana[i];
  const comecou = paraISO(data) >= plano.primeiroTreino;
  const etapa = etapaEm(plano, data);
  const voltas = base.treino !== 'circuito' ? null : i === 1 ? etapa.voltasTerca : etapa.voltasQuinta;
  const sem = semanaDoPlano(plano, data);
  return { ...base, slug: SLUGS[i], rota: SLUGS[i], data, iso: paraISO(data), comecou, treino: comecou ? base.treino : null,
    etapa, voltas, semanaN: sem.n, repetida: sem.repetida };
}

// Hoje, se houver algo marcado (a corrida de sábado conta); senão, o próximo treino.
export function emFoco(plano, hoje) {
  const d = diaEm(plano, hoje);
  if (d.treino || (d.comecou && d.slug === 'sabado')) return d;
  return proximoTreino(plano, hoje);
}
export function proximoTreino(plano, data) {
  for (let n = 1; ; n++) {
    const d = diaEm(plano, somar(data, n));
    if (d.treino) return d;
  }
}

// Dia da semana em exibição. Um dia anterior ao primeiro treino mostra a semana seguinte.
export function diaDaSemana(plano, hoje, slug) {
  const foco = emFoco(plano, hoje);
  let data = somar(segundaDe(foco.data), SLUGS.indexOf(slug));
  if (paraISO(data) < plano.primeiroTreino) data = somar(data, 7);
  return diaEm(plano, data);
}

// Junta em um grupo os exercícios que alternam entre si.
export function grupos(itens) {
  const g = [];
  for (let i = 0; i < itens.length; i++) {
    if (itens[i].alternarCom && itens[i + 1]?.id === itens[i].alternarCom) g.push([itens[i], itens[++i]]);
    else g.push([itens[i]]);
  }
  return g;
}
