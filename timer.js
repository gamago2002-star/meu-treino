// Cronômetro único, em barra fixa. Guarda a hora de início, então sobrevive a recarregar a página.
const CHAVE = 'treino:timer';
let estado = null, relogio, som, trava, fim = () => {};
const barra = document.getElementById('timer');

const total = e => e.fases.reduce((s, f) => s + f.s, 0) * 1000;
function faseAtual(e, agora) {
  let t = (agora - e.inicio) / 1000;
  for (let i = 0; i < e.fases.length; i++) { if (t < e.fases[i].s) return { i, resta: e.fases[i].s - t }; t -= e.fases[i].s; }
  return null;
}
function bip(vezes) {
  navigator.vibrate?.(vezes > 1 ? [200, 100, 200, 100, 200] : 150);
  if (som?.state !== 'running') return;
  for (let i = 0; i < vezes; i++) {
    const o = som.createOscillator(), g = som.createGain(), t = som.currentTime + i * .28;
    o.frequency.value = 880; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(g).connect(som.destination); o.start(t); o.stop(t + .22);
  }
}
function guardar() {
  try { estado ? localStorage.setItem(CHAVE, JSON.stringify(estado)) : localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ }
}
function desenhar() {
  if (!estado) return;
  const f = faseAtual(estado, Date.now());
  if (!f) return acabar();
  if (estado.fase !== f.i) { if (estado.fase != null) bip(1); estado.fase = f.i; barra.querySelector('.fase').textContent = estado.fases[f.i].nome; }
  const s = Math.ceil(f.resta);
  barra.querySelector('.tempo').textContent = s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  barra.style.setProperty('--resta', f.resta / estado.fases[f.i].s);
}
function acabar() {
  const e = estado;
  parar(); bip(3); fim(e);
  barra.hidden = false; barra.className = 'fim';
  barra.querySelector('.fase').textContent = e.aoFim ?? 'Descanso acabou';
  barra.querySelector('.tempo').textContent = 'Vai!';
  if (e.aoFim) barra.querySelector('.tempo').textContent = '';
  relogio = setTimeout(parar, 6000);
}
function mostrar() {
  clearInterval(relogio);
  barra.hidden = false; barra.className = ''; delete estado.fase;
  relogio = setInterval(desenhar, 200); desenhar();
  manterAcesa();
}
function manterAcesa() {
  if (trava && !trava.released) return;
  navigator.wakeLock?.request('screen').then(t => { estado ? trava = t : t.release(); }, () => {});
}
// fases: [{ nome, s }]. Chamar a partir de um toque, para o som ser liberado.
export function iniciar(fases, extra = {}) {
  try {
    if ('audioSession' in navigator) navigator.audioSession.type = 'transient'; // não interrompe a música
    som ??= new AudioContext(); som.resume();
  } catch { /* sem som */ }
  estado = { fases, inicio: Date.now(), ...extra };
  guardar(); mostrar();
}
export function parar() {
  clearInterval(relogio); clearTimeout(relogio);
  estado = null; guardar(); barra.hidden = true;
  trava?.release?.().catch(() => {}); trava = null;
}
export function ligar(aoTerminar) {
  fim = aoTerminar;
  barra.querySelector('button').onclick = parar;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && estado) { manterAcesa(); desenhar(); } });
  try { estado = JSON.parse(localStorage.getItem(CHAVE)); } catch { estado = null; }
  if (!estado?.fases) { estado = null; return; }
  if (Date.now() - estado.inicio < total(estado)) mostrar();
  else { const e = estado; parar(); fim(e); }
}
