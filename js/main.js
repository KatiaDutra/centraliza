/* ==========================================================
   PONTO DE ENTRADA
   Guarda os dados em memória, liga a navegação e manda
   desenhar as telas. As regras ficam em atendimentos.js
   e o desenho em ui.js.
   ========================================================== */

import {
  STATUS, QUANTIDADE_RECENTES, LIMITES, ORDENACOES, ITENS_POR_PAGINA, FREGUES_URL, AUTOR_DEMONSTRACAO,
} from './config.js';
import { formatarTelefone, formatarDataHora } from './utils.js';
import { carregarTema, salvarTema } from './storage.js';
import {
  validarAtendimento, calcularIndicadores, obterRecentes,
  filtrarAtendimentos, ordenarAtendimentos, paginar, alterarStatus, editarAtendimento,
} from './atendimentos.js';
import {
  renderizarIndicadores, renderizarRecentes, renderizarLista, renderizarPaginacao,
  mostrarErrosFormulario, mostrarAviso, renderizarDetalhes, confirmar, renderizarRelatorio,
} from './ui.js';
import {
  filtrarPorPeriodo, gerarRelatorio, ajustarPeriodo, preencherDias, gerarCsv, nomeArquivoCsv, nomeArquivoLista,
} from './relatorios.js';
import { carregarFeriados } from './feriados.js';

/* ---------- Estado: os dados que a aplicação está usando ---------- */

const estado = {
  atendimentos: [],
  filtros: { texto: '', departamento: '', status: '' },
  ordenacao: 'recentes', // chave de ORDENACOES
  pagina: 1,
  detalhesAbertos: null, // id do atendimento aberto no modal, ou null
  periodo: { inicio: '', fim: '' }, // datas do relatório, no formato "2026-11-05"
  todosClientes: false, // tabela "Por cliente" mostrando todos ou só os principais
  podeExcluir: true, // na conta da loja, só o admin exclui atendimentos
  autor: AUTOR_DEMONSTRACAO, // quem está usando: vai no histórico de cada mudança de status
  editando: null, // id do atendimento aberto no formulário para edição, ou null
};

/* ---------- Dados ----------
   Dois modos, com as mesmas funções (iniciar, criar, salvar, excluir):
   - demonstração (app.html?modo=demo): dados só neste navegador, sem login;
   - loja: dados no Firebase, com login de administrador.
   O resto deste arquivo não precisa saber em qual modo está. */

const EM_DEMONSTRACAO = new URLSearchParams(window.location.search).get('modo') === 'demo';

let dados = null; // dados-local.js ou dados-firebase.js, escolhido no início
let avisarPonte = () => {}; // a ponte com o Freguês quer saber quando a lista muda

/** Chamada pelos dados a cada mudança: no Firebase, também quando outra pessoa altera algo. */
function receberAtendimentos(lista) {
  estado.atendimentos = lista;
  atualizarTela();
  avisarPonte(lista);
  garantirFeriados(lista);
}

/**
 * O tempo de espera é em dias úteis: busca os feriados de cada ano que aparece
 * nos atendimentos. Quando chegam, a tela se redesenha com os números certos.
 */
function garantirFeriados(lista) {
  const anoAtual = new Date().getFullYear();
  const anos = new Set([anoAtual]);
  for (const atendimento of lista) anos.add(new Date(atendimento.dataAbertura).getFullYear());

  carregarFeriados([...anos]).then((mudou) => {
    if (mudou) atualizarTela();
  });
}

/** Avisa a falha ao gravar, sem travar a tela. */
function falhouAoGravar(erro) {
  console.error(erro);
  mostrarAviso('Não foi possível salvar a alteração. Confira a conexão e tente de novo.', 'erro');
}

/* ---------- Desenho das telas ---------- */

/**
 * Desenha a tela Atendimentos em quatro etapas:
 * filtra → ordena → corta a página → desenha.
 */
/** A lista inteira com a pesquisa, os filtros e a ordenação atuais (todas as páginas). */
function listaFiltrada() {
  const filtrados = filtrarAtendimentos(estado.atendimentos, estado.filtros);
  return ordenarAtendimentos(filtrados, ORDENACOES[estado.ordenacao]);
}

function atualizarLista() {
  const lista = listaFiltrada();
  const resultado = paginar(lista, estado.pagina, ITENS_POR_PAGINA);

  // Se a página pedida não existia, paginar() corrigiu: guardamos a corrigida
  estado.pagina = resultado.pagina;

  const temFiltro = Object.values(estado.filtros).some(Boolean); // algum filtro preenchido?
  renderizarLista(document.getElementById('lista-atendimentos'), resultado.itens, temFiltro);
  renderizarPaginacao(document.getElementById('paginacao'), resultado);

  const total = lista.length;
  document.getElementById('contagem').textContent =
    total === 1 ? '1 atendimento encontrado' : `${total} atendimentos encontrados`;
  document.getElementById('lista-exportar').disabled = total === 0;
}

/** Desenha a tela Relatórios com os atendimentos abertos no período escolhido. */
function atualizarRelatorio() {
  const periodo = ajustarPeriodo(estado.periodo);
  const doPeriodo = filtrarPorPeriodo(estado.atendimentos, periodo);
  const relatorio = gerarRelatorio(doPeriodo, periodo);
  relatorio.diasDoGrafico = preencherDias(relatorio.porDia);
  renderizarRelatorio(relatorio, periodo, { todosClientes: estado.todosClientes });
}

function buscarAtendimento(id) {
  return estado.atendimentos.find((atendimento) => atendimento.id === id);
}

/**
 * Redesenha tudo o que depende dos dados.
 * Redesenhar troca os elementos da tela por novos; se o foco estava
 * num seletor de status, devolvemos o foco ao seletor novo equivalente.
 */
function atualizarTela() {
  const focado = document.activeElement;
  const seletorFocado = focado?.classList.contains('status-select')
    ? { id: focado.dataset.id, local: focado.dataset.local }
    : null;

  const { atendimentos } = estado;
  renderizarIndicadores(calcularIndicadores(atendimentos));
  renderizarRecentes(document.getElementById('lista-recentes'), obterRecentes(atendimentos, QUANTIDADE_RECENTES));
  atualizarLista();
  atualizarRelatorio();

  // Se o modal está aberto, redesenha também os detalhes
  const aberto = estado.detalhesAbertos !== null ? buscarAtendimento(estado.detalhesAbertos) : null;
  if (aberto) {
    renderizarDetalhes(conteudoDetalhes, aberto);
  }

  if (seletorFocado) {
    document.querySelector(`.status-select[data-id="${seletorFocado.id}"][data-local="${seletorFocado.local}"]`)?.focus();
  }
}

/* ---------- Navegação entre as telas (passo 5) ---------- */

const ROTAS = {
  inicio: 'Início',
  atendimentos: 'Atendimentos',
  novo: 'Novo atendimento',
  relatorios: 'Relatórios',
  editar: 'Editar atendimento', // usa o mesmo formulário da tela "novo"
};

const titulo = document.querySelector('.topo__titulo');
const conteudo = document.getElementById('conteudo');
const telas = document.querySelectorAll('[data-tela]');
const linksMenu = document.querySelectorAll('.menu a');

function rotaAtual() {
  const rota = window.location.hash.slice(1);
  return ROTAS[rota] ? rota : 'inicio';
}

function mostrarTela() {
  const rota = rotaAtual();

  // #editar só faz sentido vindo do botão "Editar dados" (por exemplo, não depois de recarregar)
  if (rota === 'editar' && !estado.editando) {
    window.location.replace('#atendimentos');
    return;
  }

  // Saiu da edição por qualquer caminho (menu, voltar do navegador): o formulário volta a ser de cadastro
  if (rota !== 'editar') sairDaEdicao();

  const telaDaRota = rota === 'editar' ? 'novo' : rota;
  telas.forEach((tela) => {
    tela.hidden = tela.dataset.tela !== telaDaRota;
  });

  linksMenu.forEach((link) => {
    if (link.getAttribute('href') === `#${rota}`) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  titulo.textContent = ROTAS[rota];
  document.title = `${ROTAS[rota]} | Centraliza`;
  window.scrollTo(0, 0);

  if (rota === 'novo') atualizarDataPrevista();
  if (rota === 'editar') campos.cliente.focus();
}

window.addEventListener('hashchange', () => {
  const destino = window.location.hash.slice(1);
  if (destino && !ROTAS[destino]) return;

  mostrarTela();
  // Na edição, o foco fica no primeiro campo (mostrarTela já colocou)
  if (rotaAtual() !== 'editar') conteudo.focus({ preventScroll: true });
});

/* ---------- Pesquisa, filtros, ordenação e paginação ---------- */

const busca = document.getElementById('busca');
const filtroDepartamento = document.getElementById('filtro-departamento');
const filtroStatus = document.getElementById('filtro-status');
const ordenacao = document.getElementById('ordenacao');

// Toda mudança de filtro volta para a página 1,
// senão a pessoa poderia ficar numa página que não existe mais.

busca.addEventListener('input', () => {
  estado.filtros.texto = busca.value;
  estado.pagina = 1;
  atualizarLista();
});

filtroDepartamento.addEventListener('change', () => {
  estado.filtros.departamento = filtroDepartamento.value;
  estado.pagina = 1;
  atualizarLista();
});

filtroStatus.addEventListener('change', () => {
  estado.filtros.status = filtroStatus.value;
  estado.pagina = 1;
  atualizarLista();
});

ordenacao.addEventListener('change', () => {
  estado.ordenacao = ordenacao.value;
  estado.pagina = 1;
  atualizarLista();
});

function limparFiltros() {
  estado.filtros = { texto: '', departamento: '', status: '' };
  estado.pagina = 1;
  busca.value = '';
  filtroDepartamento.value = '';
  filtroStatus.value = '';
  atualizarLista();
  busca.focus();
}

document.getElementById('limpar-filtros').addEventListener('click', limparFiltros);

/*
 * O botão "Limpar filtros" da lista vazia e os botões da paginação
 * são criados pelo JavaScript depois que a página carregou.
 * Por isso escutamos o clique no container, que existe desde o início,
 * e descobrimos em qual botão foi (técnica chamada "delegação de eventos").
 */
document.getElementById('lista-atendimentos').addEventListener('click', (evento) => {
  if (evento.target.closest('[data-acao="limpar-filtros"]')) limparFiltros();
});

document.getElementById('paginacao').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-pagina]');
  if (!botao) return;

  estado.pagina = Number(botao.dataset.pagina);
  atualizarLista();
  document.getElementById('contagem').scrollIntoView({ block: 'start' });
});

/* ---------- Mudança de status ---------- */

async function mudarStatus(id, novoStatus) {
  const atual = buscarAtendimento(id);
  if (!atual || atual.status === novoStatus) return;

  // Cancelar pede confirmação. "await" espera a resposta do modal.
  if (novoStatus === 'cancelado') {
    const confirmou = await confirmar({
      titulo: `Cancelar o atendimento #${id}?`,
      mensagem: 'O atendimento será encerrado sem solução. Se precisar, você pode mudar o status de novo depois.',
      textoConfirmar: 'Cancelar atendimento',
    });

    if (!confirmou) {
      atualizarTela(); // redesenha para o seletor voltar ao status anterior
      return;
    }
  }

  // Grava a cópia atualizada; a tela se redesenha quando os dados avisam a mudança
  try {
    await dados.salvar(alterarStatus(atual, novoStatus, new Date(), estado.autor));
    mostrarAviso(`Atendimento #${id} agora está como "${STATUS[novoStatus].rotulo}".`);
  } catch (erro) {
    falhouAoGravar(erro);
    atualizarTela(); // devolve o seletor ao status anterior
  }
}

/* ---------- Modal de detalhes ---------- */

const modalDetalhes = document.getElementById('modal-detalhes');
const conteudoDetalhes = document.getElementById('detalhes-conteudo');

function abrirDetalhes(id) {
  const atendimento = buscarAtendimento(id);
  if (!atendimento) return;

  estado.detalhesAbertos = id;
  renderizarDetalhes(conteudoDetalhes, atendimento);
  modalDetalhes.showModal(); // showModal: abre com fundo escurecido e fecha com Esc
  conteudoDetalhes.querySelector('[data-fechar-modal]').focus();
}

modalDetalhes.addEventListener('click', (evento) => {
  // Clique no fundo escurecido (fora da caixa) ou no botão "Fechar"
  if (evento.target === modalDetalhes || evento.target.closest('[data-fechar-modal]')) {
    modalDetalhes.close();
  }
});

// Ao fechar (por botão, clique fora ou Esc), devolve o foco ao "Ver detalhes" que abriu
modalDetalhes.addEventListener('close', () => {
  const id = estado.detalhesAbertos;
  estado.detalhesAbertos = null;

  const telaVisivel = document.querySelector('[data-tela]:not([hidden])');
  const botaoDeOrigem = telaVisivel?.querySelector(`[data-acao="detalhes"][data-id="${id}"]`);

  // Se o atendimento foi excluído, o botão não existe mais: o foco vai para o conteúdo
  if (botaoDeOrigem) {
    botaoDeOrigem.focus();
  } else {
    conteudo.focus({ preventScroll: true });
  }
});

/* ---------- Exclusão ---------- */

async function excluirAtendimento(id) {
  const atendimento = buscarAtendimento(id);
  if (!atendimento || !estado.podeExcluir) return;

  const confirmou = await confirmar({
    titulo: `Excluir o atendimento #${id}?`,
    mensagem: `O atendimento de ${atendimento.cliente} será apagado, junto com o histórico. Esta ação não pode ser desfeita.`,
    textoConfirmar: 'Excluir atendimento',
  });

  if (!confirmou) return;

  // Fecha os detalhes antes, para o aviso aparecer na página e não dentro do modal.
  // Zera o id já aqui: o evento "close" só roda um instante depois.
  estado.detalhesAbertos = null;
  if (modalDetalhes.open) modalDetalhes.close();

  try {
    await dados.excluir(atendimento);
    mostrarAviso(`Atendimento #${id} excluído.`);
  } catch (erro) {
    falhouAoGravar(erro);
  }
}

/* ---------- Eventos das tabelas (delegação no documento inteiro) ---------- */

// Qualquer "Ver detalhes", na tela Início ou na tela Atendimentos
document.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao="detalhes"]');
  if (botao) abrirDetalhes(Number(botao.dataset.id));
});

// Botão "Editar dados", dentro dos detalhes
document.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao="editar"]');
  if (botao) iniciarEdicao(Number(botao.dataset.id));
});

// Botão "Excluir atendimento", dentro dos detalhes
document.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao="excluir"]');
  if (botao) excluirAtendimento(Number(botao.dataset.id));
});

// Qualquer seletor de status, na lista ou no modal
document.addEventListener('change', (evento) => {
  const seletor = evento.target.closest('.status-select');
  if (seletor) mudarStatus(Number(seletor.dataset.id), seletor.value);
});

/* ---------- Formulário de cadastro ---------- */

const formulario = document.getElementById('form-atendimento');
const campos = formulario.elements; // acesso aos campos pelo name: campos.cliente, campos.telefone...

/** Junta os valores do formulário num objeto. */
function lerFormulario() {
  return {
    cliente: campos.cliente.value,
    telefone: campos.telefone.value,
    departamento: campos.departamento.value,
    prioridade: campos.prioridade.value, // nos rádios, devolve o valor do marcado
    assunto: campos.assunto.value,
    descricao: campos.descricao.value,
  };
}

function atualizarContadores() {
  document.getElementById('contador-assunto').textContent = `${campos.assunto.value.length}/${LIMITES.assunto}`;
  document.getElementById('contador-descricao').textContent = `${campos.descricao.value.length}/${LIMITES.descricao}`;
}

function atualizarDataPrevista() {
  document.getElementById('data-prevista').textContent = formatarDataHora(new Date().toISOString());
}

/**
 * Valida o formulário. Na edição de um atendimento do Freguês,
 * o telefone pode continuar vazio.
 */
function validarFormulario(valores) {
  const editado = estado.editando ? buscarAtendimento(estado.editando) : null;
  return validarAtendimento(valores, { telefoneOpcional: editado?.origem === 'fregues' });
}

/* ---------- Edição: o mesmo formulário, preenchido com um atendimento ----------
   Reaproveita a máscara, os contadores, a validação e as mensagens de erro do cadastro. */

const textosCadastro = {
  intro: document.getElementById('intro-formulario').textContent,
  limpar: document.getElementById('botao-limpar').textContent,
  salvar: document.getElementById('botao-salvar').textContent,
};

function iniciarEdicao(id) {
  const atendimento = buscarAtendimento(id);
  if (!atendimento) return;

  estado.editando = id;
  estado.detalhesAbertos = null;
  if (modalDetalhes.open) modalDetalhes.close();

  // Preenche os campos com os dados atuais
  campos.cliente.value = atendimento.cliente;
  campos.telefone.value = atendimento.telefone ?? '';
  campos.departamento.value = atendimento.departamento;
  campos.departamento.disabled = true;
  campos.prioridade.value = atendimento.prioridade;
  campos.assunto.value = atendimento.assunto;
  campos.descricao.value = atendimento.descricao;
  atualizarContadores();
  delete formulario.dataset.tentouEnviar;
  mostrarErrosFormulario(formulario, {});

  // Textos do modo edição
  document.getElementById('intro-formulario').textContent = 'Corrija os dados do atendimento. O status muda pela lista ou pelos detalhes.';
  document.getElementById('dica-departamento').hidden = false;
  document.getElementById('info-novo').hidden = true;
  const info = document.getElementById('info-edicao');
  info.hidden = false;
  info.textContent = `Atendimento #${id}, aberto em ${formatarDataHora(atendimento.dataAbertura)}. As alterações ficam registradas no histórico.`;
  document.getElementById('botao-limpar').textContent = 'Cancelar';
  document.getElementById('botao-salvar').textContent = 'Salvar alterações';

  window.location.hash = '#editar';
}

/** Volta o formulário ao modo cadastro. Não faz nada se não estiver editando. */
function sairDaEdicao() {
  if (!estado.editando) return;
  estado.editando = null; // antes do reset, para o evento "reset" não achar que é um cancelamento

  campos.departamento.disabled = false;
  document.getElementById('intro-formulario').textContent = textosCadastro.intro;
  document.getElementById('dica-departamento').hidden = true;
  document.getElementById('info-novo').hidden = false;
  document.getElementById('info-edicao').hidden = true;
  document.getElementById('botao-limpar').textContent = textosCadastro.limpar;
  document.getElementById('botao-salvar').textContent = textosCadastro.salvar;
  formulario.reset();
}

/** Grava a edição e volta para a lista. */
async function salvarEdicao(valores, botaoSalvar) {
  const id = estado.editando;
  const atual = buscarAtendimento(id);

  if (!atual) {
    mostrarAviso(`O atendimento #${id} não existe mais. Ele pode ter sido excluído por outra pessoa.`, 'erro');
    window.location.hash = '#atendimentos';
    return;
  }

  const atualizado = editarAtendimento(atual, valores, new Date(), estado.autor);
  if (!atualizado) {
    mostrarAviso('Nenhum dado foi alterado.', 'aviso');
    window.location.hash = '#atendimentos';
    return;
  }

  if (botaoSalvar) botaoSalvar.disabled = true;
  try {
    await dados.salvar(atualizado);
    mostrarAviso(`Atendimento #${id} atualizado.`);
    window.location.hash = '#atendimentos';
  } catch (erro) {
    falhouAoGravar(erro);
  } finally {
    if (botaoSalvar) botaoSalvar.disabled = false;
  }
}

/** Coloca o cursor no primeiro campo com erro. */
function focarPrimeiroErro(erros) {
  const ordem = ['cliente', 'telefone', 'departamento', 'prioridade', 'assunto', 'descricao'];
  const primeiro = ordem.find((campo) => erros[campo]);
  if (!primeiro) return;

  if (primeiro === 'prioridade') {
    formulario.querySelector('input[name="prioridade"]').focus();
  } else {
    campos[primeiro].focus();
  }
}

// Máscara: reescreve o telefone formatado a cada tecla
campos.telefone.addEventListener('input', () => {
  campos.telefone.value = formatarTelefone(campos.telefone.value);
});

// Qualquer digitação no formulário
formulario.addEventListener('input', () => {
  atualizarContadores();

  // Depois da primeira tentativa de envio, o erro some assim que o campo é corrigido
  if (formulario.dataset.tentouEnviar) {
    mostrarErrosFormulario(formulario, validarFormulario(lerFormulario()));
  }
});

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // impede o navegador de recarregar a página

  const valores = lerFormulario();
  const erros = validarFormulario(valores);
  mostrarErrosFormulario(formulario, erros);

  // Tem erro: marca a tentativa, leva ao campo e avisa
  if (Object.keys(erros).length > 0) {
    formulario.dataset.tentouEnviar = 'true';
    focarPrimeiroErro(erros);
    mostrarAviso(`Corrija os campos destacados para ${estado.editando ? 'salvar as alterações' : 'registrar o atendimento'}.`, 'erro');
    return;
  }

  if (estado.editando) {
    await salvarEdicao(valores, evento.submitter);
    return;
  }

  // Tudo certo: grava e recebe o número do atendimento
  const botaoSalvar = evento.submitter;
  if (botaoSalvar) botaoSalvar.disabled = true;
  try {
    const id = await dados.criar(valores);
    formulario.reset();
    mostrarAviso(`Atendimento #${id} registrado.`);
    campos.cliente.focus();
  } catch (erro) {
    falhouAoGravar(erro);
  } finally {
    if (botaoSalvar) botaoSalvar.disabled = false;
  }
});

// Botão "Limpar campos" (e o reset depois de salvar)
formulario.addEventListener('reset', (evento) => {
  // Na edição, o mesmo botão é "Cancelar": não apaga nada, só volta para a lista
  if (estado.editando) {
    evento.preventDefault();
    window.location.hash = '#atendimentos';
    return;
  }

  delete formulario.dataset.tentouEnviar;
  mostrarErrosFormulario(formulario, {});

  // O navegador só limpa os campos depois deste evento, então esperamos um instante
  setTimeout(() => {
    atualizarContadores();
    atualizarDataPrevista();
  });
});

/* ---------- Tema claro e escuro ---------- */

const botaoTema = document.getElementById('botao-tema');

/**
 * Aplica o tema na página. O CSS reage ao atributo data-theme do <html>.
 * O texto do botão diz o que vai acontecer ao clicar.
 */
function aplicarTema(tema) {
  document.documentElement.dataset.theme = tema;
  botaoTema.textContent = tema === 'dark' ? 'Tema claro' : 'Tema escuro';
}

botaoTema.addEventListener('click', () => {
  const novoTema = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  aplicarTema(novoTema);
  salvarTema(novoTema); // só salva quando a pessoa escolhe de verdade
});

// Ao abrir: o tema salvo ou, se não houver, o do sistema
const temaDoSistema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
aplicarTema(carregarTema() ?? temaDoSistema);

/* ---------- Início ---------- */

/* ---------- Relatórios: período ---------- */

const relInicio = document.getElementById('rel-inicio');
const relFim = document.getElementById('rel-fim');

/** Lê as datas, impede escolher um "Até" antes do "De" e redesenha. */
function mudarPeriodo() {
  estado.periodo = { inicio: relInicio.value, fim: relFim.value };
  relFim.min = relInicio.value; // vazio tira o limite
  relInicio.max = relFim.value;
  atualizarRelatorio();
}

for (const campo of [relInicio, relFim]) {
  // Clicar em qualquer parte do campo abre o calendário, não só no ícone
  campo.addEventListener('click', () => {
    try {
      campo.showPicker();
    } catch (erro) {
      // Navegador antigo sem showPicker(): continua dando para digitar a data
    }
  });

  campo.addEventListener('change', mudarPeriodo);
}

document.getElementById('rel-clientes-todos').addEventListener('click', () => {
  estado.todosClientes = !estado.todosClientes;
  atualizarRelatorio();
});

/* ---------- Relatórios: exportar e imprimir ---------- */

/**
 * Gera o CSV e faz o navegador baixar.
 * O Blob é um "arquivo" criado na memória; o link temporário com download
 * é o jeito de pedir ao navegador para salvá-lo.
 * O \uFEFF no começo avisa o Excel que o arquivo é UTF-8 (senão os acentos quebram).
 */
/** Faz o navegador baixar um texto como arquivo CSV. */
function baixarCsv(texto, nomeArquivo) {
  const arquivo = new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = nomeArquivo;
  link.click();
  URL.revokeObjectURL(link.href);
}

function exportarCsv() {
  const periodo = ajustarPeriodo(estado.periodo);
  const doPeriodo = filtrarPorPeriodo(estado.atendimentos, periodo);
  baixarCsv(gerarCsv(doPeriodo), nomeArquivoCsv(periodo));
  mostrarAviso(`Planilha com ${doPeriodo.length} atendimento(s) gerada.`);
}

document.getElementById('rel-exportar').addEventListener('click', exportarCsv);

// Lista de atendimentos: exporta o que a pesquisa e os filtros mostram, na ordem da tela
document.getElementById('lista-exportar').addEventListener('click', () => {
  const lista = listaFiltrada();
  baixarCsv(gerarCsv(lista, new Date(), { ordenar: false }), nomeArquivoLista());
  mostrarAviso(`Planilha com ${lista.length} atendimento(s) gerada.`);
});

// Imprimir: o CSS de impressão (@media print) esconde o menu e os botões
document.getElementById('rel-imprimir').addEventListener('click', () => window.print());

document.getElementById('rel-limpar').addEventListener('click', () => {
  relInicio.value = '';
  relFim.value = '';
  mudarPeriodo();
});

/* ---------- Início da aplicação ---------- */

const botaoSair = document.getElementById('botao-sair');

function prepararDemonstracao() {
  document.body.classList.add('modo-demonstracao');
  document.getElementById('faixa-demonstracao').hidden = false;
  // No menu, o Freguês aparece pelo chat público, que qualquer um pode testar
  document.querySelectorAll('[data-so-loja]').forEach((elemento) => { elemento.hidden = true; });
  document.getElementById('link-chat-fregues').href = FREGUES_URL;
  botaoSair.hidden = true;
}

/**
 * Ajusta a tela aos papéis de quem entrou:
 * departamentos permitidos nos filtros e no cadastro, exclusão só para o admin
 * e, no menu, só os painéis do Freguês que a pessoa pode abrir.
 */
function prepararConta({ usuario, papeis, departamentos, admin }) {
  document.getElementById('conta-email').textContent = usuario.email;
  document.getElementById('conta').hidden = false;
  document.querySelectorAll('[data-so-demonstracao]').forEach((elemento) => { elemento.hidden = true; });

  document.querySelectorAll('[data-fregues]').forEach((link) => {
    link.href = FREGUES_URL + link.dataset.fregues;
    link.closest('li').hidden = !papeis.includes(link.dataset.papel);
  });
  const menuFregues = document.getElementById('menu-fregues');
  menuFregues.hidden = !menuFregues.querySelector('li:not([hidden])');

  // Filtro e cadastro só oferecem os departamentos permitidos
  for (const seletor of [filtroDepartamento, campos.departamento]) {
    [...seletor.options].forEach((opcao) => {
      if (opcao.value && !departamentos.includes(opcao.value)) opcao.remove();
    });
  }
  if (departamentos.length === 1) campos.departamento.value = departamentos[0];

  estado.podeExcluir = admin;
  document.body.classList.toggle('sem-exclusao', !admin);

  botaoSair.addEventListener('click', async () => {
    const { sair } = await import('./acesso.js');
    dados.parar?.();
    await sair();
    window.location.replace('entrar.html');
  });
}

async function iniciar() {
  mostrarTela();

  if (EM_DEMONSTRACAO) {
    const { criarDadosLocais } = await import('./dados-local.js');
    dados = criarDadosLocais(AUTOR_DEMONSTRACAO);
    prepararDemonstracao();
  } else {
    // Os módulos do Firebase só são baixados fora da demonstração
    const { exigirAcessoAGestao } = await import('./acesso.js');
    const acesso = await exigirAcessoAGestao();
    if (!acesso) return; // sem acesso: a página já foi redirecionada

    const { criarDadosFirebase } = await import('./dados-firebase.js');
    estado.autor = acesso.autor;
    dados = criarDadosFirebase(acesso.admin ? null : acesso.departamentos, acesso.autor);
    prepararConta(acesso);

    // A ponte lê pedidos e avaliações do Freguês, que só o admin pode ver
    if (acesso.admin) {
      const { iniciarPonte } = await import('./ponte-fregues.js');
      avisarPonte = iniciarPonte(dados, (texto) => mostrarAviso(texto));
    }
  }

  dados.iniciar(receberAtendimentos, mostrarAviso);
}

// Links dentro do app mantêm o modo: na demonstração, ?modo=demo continua na URL
// (a navegação é por #, então a busca da URL não muda ao trocar de tela)
iniciar();
