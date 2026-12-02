/* ==========================================================
   REGRAS DOS RELATÓRIOS
   Igual ao atendimentos.js: só recebem dados e devolvem dados.
   Nada aqui mexe na tela, então dá para testar no console.
   ========================================================== */

import { STATUS, ORDEM_STATUS, PRIORIDADES, DEPARTAMENTOS, DIAS_PARA_ALERTA, AUTOR_FREGUES } from './config.js';
import { chaveDia, apenasDigitos, normalizarTexto } from './utils.js';
import { diasEmEspera } from './atendimentos.js';

/** Se a pessoa escolher o "De" depois do "Até", troca os dois. */
export function ajustarPeriodo({ inicio = '', fim = '' }) {
  if (inicio && fim && inicio > fim) return { inicio: fim, fim: inicio };
  return { inicio, fim };
}

/** Dia dentro do período? Data vazia quer dizer "sem limite daquele lado". */
function dentroDoPeriodo(dia, { inicio, fim }) {
  return (!inicio || dia >= inicio) && (!fim || dia <= fim);
}

/** Atendimentos ABERTOS dentro do período. */
export function filtrarPorPeriodo(atendimentos, periodo) {
  const ajustado = ajustarPeriodo(periodo);
  return atendimentos.filter((atendimento) => dentroDoPeriodo(chaveDia(atendimento.dataAbertura), ajustado));
}

/**
 * Quando o atendimento foi resolvido, pelo histórico.
 * Se ele foi resolvido, reaberto e resolvido de novo, vale a última vez.
 * Atendimento que não está resolvido devolve null.
 */
export function dataResolucao(atendimento) {
  if (atendimento.status !== 'resolvido') return null;
  return registroResolucao(atendimento)?.data ?? atendimento.ultimaAtualizacao;
}

/** O registro do histórico em que o atendimento foi resolvido (a última vez). */
function registroResolucao(atendimento) {
  if (atendimento.status !== 'resolvido') return null;
  return [...atendimento.historico].reverse().find((item) => item.status === 'resolvido') ?? null;
}

/* ---------- Quem atendeu ----------
   Cada registro do histórico pode ter "por": { uid, nome } de quem fez a mudança.
   Atendimentos de antes desse registro existir não têm, e aparecem como "Sem registro". */

const SEM_REGISTRO = { uid: '', nome: 'Sem registro' };

/** Quem registrou o atendimento: o autor do primeiro registro do histórico. */
export function quemAbriu(atendimento) {
  return atendimento.historico[0]?.por ?? null;
}

/** Quem marcou como resolvido (a última vez). Não resolvido devolve null. */
export function quemResolveu(atendimento) {
  return registroResolucao(atendimento)?.por ?? null;
}

/** Pessoas da equipe que mexeram no atendimento (sem a ponte automática do Freguês). */
function pessoasNoHistorico(atendimento) {
  const pessoas = new Map();
  for (const registro of atendimento.historico) {
    if (registro.por && registro.por.uid !== AUTOR_FREGUES.uid) pessoas.set(registro.por.uid, registro.por.nome);
  }
  return pessoas;
}

/** Média, em milissegundos, entre a abertura e a resolução. Sem resolvidos, devolve null. */
function tempoMedioAteResolver(atendimentos) {
  const tempos = [];

  for (const atendimento of atendimentos) {
    const resolvidoEm = dataResolucao(atendimento);
    if (resolvidoEm) {
      tempos.push(new Date(resolvidoEm) - new Date(atendimento.dataAbertura));
    }
  }

  if (tempos.length === 0) return null;
  const soma = tempos.reduce((total, tempo) => total + tempo, 0);
  return soma / tempos.length;
}

/**
 * Monta todos os números da tela Relatórios a partir dos
 * atendimentos já filtrados pelo período.
 */
export function gerarRelatorio(atendimentos, periodo = {}, agora = new Date()) {
  const total = atendimentos.length;
  const contar = (lista, condicao) => lista.filter(condicao).length;

  // Por status: quantidade e fatia do total (0.25 = 25%)
  const porStatus = ORDEM_STATUS.map((status) => {
    const quantidade = contar(atendimentos, (a) => a.status === status);
    return { status, quantidade, percentual: total ? quantidade / total : 0 };
  });

  const resolvidos = contar(atendimentos, (a) => a.status === 'resolvido');

  // Tempo em espera: só os que ainda não foram encerrados
  const espera = [
    { rotulo: 'Menos de 1 dia útil', quantidade: 0, alerta: false },
    { rotulo: `1 a ${DIAS_PARA_ALERTA - 1} dias úteis`, quantidade: 0, alerta: false },
    { rotulo: `${DIAS_PARA_ALERTA} dias úteis ou mais`, quantidade: 0, alerta: true },
  ];

  for (const atendimento of atendimentos) {
    const dias = diasEmEspera(atendimento, agora);
    if (dias === null) continue; // encerrado: não está esperando

    if (dias === 0) espera[0].quantidade += 1;
    else if (dias < DIAS_PARA_ALERTA) espera[1].quantidade += 1;
    else espera[2].quantidade += 1;
  }

  // Por departamento: todos aparecem, mesmo com zero
  const porDepartamento = DEPARTAMENTOS.map((departamento) => {
    const doDepartamento = atendimentos.filter((a) => a.departamento === departamento);
    return {
      departamento,
      total: doDepartamento.length,
      pendentes: contar(doDepartamento, (a) => !STATUS[a.status].final),
      resolvidos: contar(doDepartamento, (a) => a.status === 'resolvido'),
      tempoMedio: tempoMedioAteResolver(doDepartamento),
    };
  });

  // Por dia: quantos foram abertos e quantos foram resolvidos em cada dia.
  // O Map guarda um contador por dia, na forma "2026-11-05" → { abertos, resolvidos }.
  const ajustado = ajustarPeriodo(periodo);
  const dias = new Map();
  const somarNoDia = (dia, campo) => {
    if (!dentroDoPeriodo(dia, ajustado)) return;
    if (!dias.has(dia)) dias.set(dia, { dia, abertos: 0, resolvidos: 0 });
    dias.get(dia)[campo] += 1;
  };

  for (const atendimento of atendimentos) {
    somarNoDia(chaveDia(atendimento.dataAbertura), 'abertos');
    const resolvidoEm = dataResolucao(atendimento);
    if (resolvidoEm) somarNoDia(chaveDia(resolvidoEm), 'resolvidos');
  }

  const porDia = [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia));

  const porCliente = agruparPorCliente(atendimentos);
  const porAtendente = agruparPorAtendente(atendimentos);

  return {
    total,
    resolvidos,
    taxaResolucao: total ? resolvidos / total : null,
    tempoMedio: tempoMedioAteResolver(atendimentos),
    porStatus,
    espera,
    porDepartamento,
    porDia,
    porCliente,
    porAtendente,
  };
}

/**
 * Identifica o cliente pelo telefone, só com os números.
 * O nome é digitado livre ("João", "joão santos"...), então não serve para agrupar.
 * Sem telefone (registro antigo), usa o nome normalizado como reserva.
 */
export function chaveCliente(atendimento) {
  const telefone = apenasDigitos(atendimento.telefone ?? '');
  return telefone ? `tel:${telefone}` : `nome:${normalizarTexto(atendimento.cliente)}`;
}

/**
 * Quantos atendimentos cada cliente abriu, quantos estão pendentes
 * e quando foi o último. Quem abriu mais vem primeiro;
 * no empate, quem abriu por último vem antes.
 */
export function agruparPorCliente(atendimentos) {
  const clientes = new Map();

  // Do mais antigo para o mais recente: assim o nome e o telefone
  // que ficam guardados são os do atendimento mais novo
  const emOrdem = [...atendimentos].sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura));

  for (const atendimento of emOrdem) {
    const chave = chaveCliente(atendimento);

    if (!clientes.has(chave)) {
      clientes.set(chave, { chave, total: 0, pendentes: 0, resolvidos: 0, equipe: new Map() });
    }

    const cliente = clientes.get(chave);
    cliente.nome = atendimento.cliente;
    cliente.telefone = atendimento.telefone ?? '';
    cliente.ultimo = atendimento.dataAbertura;
    cliente.total += 1;
    if (!STATUS[atendimento.status].final) cliente.pendentes += 1;
    if (atendimento.status === 'resolvido') cliente.resolvidos += 1;

    // Quem da equipe atendeu este cliente, e em quantos atendimentos
    for (const [uid, nome] of pessoasNoHistorico(atendimento)) {
      const pessoa = cliente.equipe.get(uid) ?? { nome, vezes: 0 };
      pessoa.nome = nome;
      pessoa.vezes += 1;
      cliente.equipe.set(uid, pessoa);
    }
  }

  return [...clientes.values()]
    .map(({ equipe, ...cliente }) => ({
      ...cliente,
      // nomes de quem mais atendeu este cliente para quem menos
      atendidoPor: [...equipe.values()].sort((a, b) => b.vezes - a.vezes).map((pessoa) => pessoa.nome),
    }))
    .sort((a, b) => b.total - a.total || b.ultimo.localeCompare(a.ultimo));
}

/**
 * Por atendente: quantos atendimentos do período cada pessoa abriu e resolveu,
 * o tempo médio até resolver dos que ela resolveu e quantos clientes diferentes atendeu.
 * Quem resolveu mais vem primeiro; "Sem registro" vai para o fim.
 */
export function agruparPorAtendente(atendimentos) {
  const pessoas = new Map();

  const da = (por) => {
    const autor = por ?? SEM_REGISTRO;
    if (!pessoas.has(autor.uid)) {
      pessoas.set(autor.uid, {
        uid: autor.uid, nome: autor.nome, abriu: 0, resolveu: 0,
        resolvidos: [], clientes: new Set(),
      });
    }
    const pessoa = pessoas.get(autor.uid);
    pessoa.nome = autor.nome; // fica o nome mais recente, se a pessoa mudou de nome
    return pessoa;
  };

  for (const atendimento of atendimentos) {
    const abriu = da(quemAbriu(atendimento));
    abriu.abriu += 1;

    if (atendimento.status === 'resolvido') {
      const resolveu = da(quemResolveu(atendimento));
      resolveu.resolveu += 1;
      resolveu.resolvidos.push(atendimento);
    }

    for (const uid of pessoasNoHistorico(atendimento).keys()) {
      pessoas.get(uid)?.clientes.add(chaveCliente(atendimento));
    }
  }

  return [...pessoas.values()]
    .map(({ resolvidos, clientes, ...pessoa }) => ({
      ...pessoa,
      tempoMedio: tempoMedioAteResolver(resolvidos),
      clientes: clientes.size,
      automatico: pessoa.uid === AUTOR_FREGUES.uid,
      semRegistro: pessoa.uid === SEM_REGISTRO.uid,
    }))
    .sort((a, b) =>
      Number(a.semRegistro) - Number(b.semRegistro)
      || b.resolveu - a.resolveu
      || b.abriu - a.abriu
      || a.nome.localeCompare(b.nome, 'pt-BR')
    );
}

/* ---------- Gráfico por dia ---------- */

/** "2026-11-05" vira um Date no fuso local (new Date("2026-11-05") usaria UTC e voltaria um dia). */
function dataDaChave(chave) {
  const [ano, mes, dia] = chave.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

/**
 * A tabela "Por dia" só tem os dias com movimento.
 * O gráfico precisa de todos os dias entre o primeiro e o último,
 * com zero nos dias parados, senão o eixo do tempo fica enganoso.
 */
export function preencherDias(porDia) {
  if (porDia.length === 0) return [];

  const existentes = new Map(porDia.map((linha) => [linha.dia, linha]));
  const ultimo = porDia[porDia.length - 1].dia;
  const resultado = [];

  for (let data = dataDaChave(porDia[0].dia); ; data.setDate(data.getDate() + 1)) {
    const dia = chaveDia(data.toISOString());
    resultado.push(existentes.get(dia) ?? { dia, abertos: 0, resolvidos: 0 });
    if (dia === ultimo) break;
  }

  return resultado;
}

/* ---------- Exportação para CSV ---------- */

const formatoDataHoraCsv = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** "05/11/2026 14:30" (sem a vírgula, que o Excel confundiria) */
function dataHoraCsv(dataIso) {
  return dataIso ? formatoDataHoraCsv.format(new Date(dataIso)).replace(',', '') : '';
}

/**
 * Prepara um valor para uma célula do CSV.
 * Se tiver ponto e vírgula, aspas ou quebra de linha, vai entre aspas,
 * e as aspas de dentro viram duas ("" é como o CSV escreve uma aspa).
 */
function celula(valor) {
  const texto = String(valor ?? '');
  return /[;"\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/**
 * Uma linha por atendimento, separada por ponto e vírgula
 * e com números no formato brasileiro (vírgula decimal),
 * que é como o Excel em português abre sem precisar configurar nada.
 */
/**
 * opcoes.ordenar: true (padrão) ordena pela data de abertura, como nos relatórios.
 * A lista de atendimentos passa false, para a planilha sair na mesma ordem da tela.
 */
export function gerarCsv(atendimentos, agora = new Date(), { ordenar = true } = {}) {
  const cabecalho = [
    'Número', 'Cliente', 'Telefone', 'Departamento', 'Prioridade', 'Status',
    'Assunto', 'Abertura', 'Aberto por', 'Resolução', 'Resolvido por', 'Horas até resolver', 'Dias úteis em espera',
  ];

  const ordenados = ordenar
    ? [...atendimentos].sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura))
    : atendimentos;

  const linhas = ordenados.map((atendimento) => {
    const resolvidoEm = dataResolucao(atendimento);
    const horas = resolvidoEm
      ? ((new Date(resolvidoEm) - new Date(atendimento.dataAbertura)) / 3600000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
      : '';
    const espera = diasEmEspera(atendimento, agora);

    return [
      atendimento.id,
      atendimento.cliente,
      atendimento.telefone,
      atendimento.departamento,
      PRIORIDADES[atendimento.prioridade].rotulo,
      STATUS[atendimento.status].rotulo,
      atendimento.assunto,
      dataHoraCsv(atendimento.dataAbertura),
      quemAbriu(atendimento)?.nome ?? '',
      dataHoraCsv(resolvidoEm),
      quemResolveu(atendimento)?.nome ?? '',
      horas,
      espera ?? '',
    ].map(celula).join(';');
  });

  return [cabecalho.join(';'), ...linhas].join('\r\n');
}

/** Nome do arquivo da lista: centraliza-lista-2026-12-02.csv (o dia em que foi exportada) */
export function nomeArquivoLista(agora = new Date()) {
  return `centraliza-lista-${chaveDia(agora.toISOString())}.csv`;
}

/** Nome do arquivo com o período: centraliza-atendimentos-2026-10-01-a-2026-10-30.csv */
export function nomeArquivoCsv({ inicio, fim }) {
  if (!inicio && !fim) return 'centraliza-atendimentos-todo-periodo.csv';
  return `centraliza-atendimentos-${inicio || 'inicio'}-a-${fim || 'hoje'}.csv`;
}

