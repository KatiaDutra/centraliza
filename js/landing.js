/* ==========================================================
   LANDING PAGE
   1. Painel ao vivo: uma simulação do Centraliza no topo,
      com atendimentos chegando e mudando de status.
   2. História em cenas: o palco muda conforme o capítulo na tela.
   Tudo aqui é ilustrativo: nenhum dado real é lido.
   ========================================================== */

const MENOS_MOVIMENTO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. Painel ao vivo ---------- */

const STATUS = {
  aberto: 'Aberto',
  andamento: 'Em andamento',
  aguardando: 'Aguardando cliente',
  resolvido: 'Resolvido',
};

// Por onde cada atendimento pode andar até ser resolvido
const PROXIMO = { aberto: 'andamento', andamento: 'resolvido', aguardando: 'resolvido' };

const CANAIS = {
  whatsapp: 'WhatsApp',
  telefone: 'Telefone',
  balcao: 'Balcão',
  fregues: 'Freguês',
};

// Os contatos que vão "chegando", em rodízio
const CHEGADAS = [
  { canal: 'fregues', assunto: 'Pedido #K7Q2M não pago', departamento: 'Financeiro' },
  { canal: 'whatsapp', assunto: 'Quer encomendar 30 burgers para sábado', departamento: 'Vendas' },
  { canal: 'balcao', assunto: 'Troco errado no caixa 2', departamento: 'Suporte' },
  { canal: 'fregues', assunto: 'Avaliação de 2 estrelas: chegou frio', departamento: 'Suporte' },
  { canal: 'telefone', assunto: 'Entrega no endereço errado', departamento: 'Entregas' },
  { canal: 'whatsapp', assunto: 'Segunda via do boleto de outubro', departamento: 'Financeiro' },
  { canal: 'balcao', assunto: 'Pacote de arroz rasgado na entrega', departamento: 'Suporte' },
  { canal: 'telefone', assunto: 'Pergunta se tem bolo sem lactose', departamento: 'Vendas' },
];

const INICIAIS = [
  { numero: 1021, canal: 'telefone', assunto: 'Atraso na entrega agendada', departamento: 'Entregas', status: 'andamento' },
  { numero: 1020, canal: 'whatsapp', assunto: 'Cesta de café da manhã para domingo', departamento: 'Vendas', status: 'aguardando' },
  { numero: 1019, canal: 'fregues', assunto: 'Avaliação de 1 estrela no pedido #P3XA9', departamento: 'Suporte', status: 'aberto' },
  { numero: 1018, canal: 'balcao', assunto: 'Iogurtes com validade vencida', departamento: 'Suporte', status: 'andamento' },
  { numero: 1017, canal: 'whatsapp', assunto: 'Nota fiscal para reembolso', departamento: 'Financeiro', status: 'aberto' },
];

const MAXIMO_DE_LINHAS = 5;
const lista = document.getElementById('vivo-lista');
let atendimentos = INICIAIS.map((a) => ({ ...a }));
let proximoNumero = 1022;
let proximaChegada = 0;
let resolvidosHoje = 7;
let passo = 0;

function criarLinha(atendimento, nova = false) {
  const linha = document.createElement('li');
  linha.className = `linha-vivo${nova ? ' linha-vivo--nova' : ''}`;
  linha.dataset.numero = atendimento.numero;
  linha.innerHTML = `
    <span class="linha-vivo__num">#${atendimento.numero}</span>
    <span class="linha-vivo__assunto"></span>
    <span class="linha-vivo__chip"><span class="chip-l chip-l--${atendimento.status}">${STATUS[atendimento.status]}</span></span>
    <span class="linha-vivo__origem"><span class="canal canal--${atendimento.canal}">${CANAIS[atendimento.canal]}</span><span class="linha-vivo__dep">${atendimento.departamento}</span></span>`;
  linha.querySelector('.linha-vivo__assunto').textContent = atendimento.assunto;
  if (nova) setTimeout(() => linha.classList.add('linha-vivo--assentada'), 60);
  return linha;
}

function atualizarNumero(id, valor) {
  const elemento = document.getElementById(id);
  if (elemento.textContent === String(valor)) return;
  elemento.textContent = valor;
  elemento.classList.remove('mudou');
  void elemento.offsetWidth; // reinicia a animação
  elemento.classList.add('mudou');
}

function atualizarNumeros() {
  atualizarNumero('vivo-abertos', atendimentos.filter((a) => a.status === 'aberto').length);
  atualizarNumero('vivo-andamento', atendimentos.filter((a) => a.status === 'andamento').length);
  atualizarNumero('vivo-resolvidos', resolvidosHoje);
}

function chegarAtendimento() {
  const modelo = CHEGADAS[proximaChegada % CHEGADAS.length];
  proximaChegada += 1;
  const novo = { ...modelo, numero: proximoNumero++, status: 'aberto' };
  atendimentos = [novo, ...atendimentos].slice(0, MAXIMO_DE_LINHAS);

  lista.prepend(criarLinha(novo, true));
  while (lista.children.length > MAXIMO_DE_LINHAS) lista.lastElementChild.remove();
}

function avancarStatus() {
  // O mais antigo que ainda não foi resolvido anda um passo
  const candidato = [...atendimentos].reverse().find((a) => PROXIMO[a.status]);
  if (!candidato) return;
  candidato.status = PROXIMO[candidato.status];
  if (candidato.status === 'resolvido') resolvidosHoje += 1;

  const chip = lista.querySelector(`[data-numero="${candidato.numero}"] .chip-l`);
  if (!chip) return;
  chip.className = `chip-l chip-l--${candidato.status} mudou`;
  chip.textContent = STATUS[candidato.status];
}

function rodarPainel() {
  // Chega um, avança dois: a lista anda, mas não enche de aberto
  if (passo % 3 === 0) chegarAtendimento();
  else avancarStatus();
  passo += 1;
  atualizarNumeros();
}

lista.replaceChildren(...atendimentos.map((a) => criarLinha(a)));
atualizarNumeros();

if (!MENOS_MOVIMENTO) {
  let relogio = setInterval(rodarPainel, 1900);
  // Com a aba escondida, a simulação descansa
  document.addEventListener('visibilitychange', () => {
    clearInterval(relogio);
    if (!document.hidden) relogio = setInterval(rodarPainel, 1900);
  });
}

/* ---------- 2. História em cenas ---------- */

const palco = document.getElementById('palco');
const capitulos = document.querySelectorAll('.capitulo');
const pedidoFregues = palco.querySelector('.peca--5 .peca__chip');
const rotuloPapel = document.getElementById('palco-papel');
const pecas = palco.querySelectorAll('.peca');

const PAPEIS = [
  { nome: 'Financeiro', ve: ['Financeiro'] },
  { nome: 'Atendimento', ve: ['Vendas', 'Suporte', 'Entregas'] },
  { nome: 'Dono da loja', ve: ['Financeiro', 'Vendas', 'Suporte', 'Entregas'] },
];

let temporizadorCena = null;

function mostrarPapel(indice) {
  const papel = PAPEIS[indice % PAPEIS.length];
  rotuloPapel.textContent = `Visão: ${papel.nome}`;
  pecas.forEach((peca) => peca.classList.toggle('apagada', !papel.ve.includes(peca.dataset.departamento)));
}

function marcarPagamento(pago) {
  pedidoFregues.className = `peca__chip peca__chip--${pago ? 'resolvido' : 'aberto'}`;
  pedidoFregues.textContent = pago ? 'Pago: resolvido' : 'Aberto';
}

function trocarCena(cena) {
  if (palco.dataset.cena === cena) return;
  palco.dataset.cena = cena;
  capitulos.forEach((capitulo) => capitulo.classList.toggle('ativo', capitulo.dataset.cena === cena));

  clearInterval(temporizadorCena);
  clearTimeout(temporizadorCena);
  pecas.forEach((peca) => peca.classList.remove('apagada'));
  marcarPagamento(cena === 'papeis');

  if (cena === 'fregues') {
    // O cliente paga depois, e o atendimento se resolve sozinho
    temporizadorCena = setTimeout(() => marcarPagamento(true), MENOS_MOVIMENTO ? 0 : 2200);
  }

  if (cena === 'papeis') {
    let indice = 0;
    mostrarPapel(indice);
    if (!MENOS_MOVIMENTO) temporizadorCena = setInterval(() => mostrarPapel(++indice), 2400);
  }
}

// O capítulo que cruza o meio da tela decide a cena
const observador = new IntersectionObserver((entradas) => {
  entradas.forEach((entrada) => {
    if (entrada.isIntersecting) trocarCena(entrada.target.dataset.cena);
  });
}, { rootMargin: '-45% 0px -45% 0px' });

capitulos.forEach((capitulo) => observador.observe(capitulo));
capitulos[0].classList.add('ativo');
