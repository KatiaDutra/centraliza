/* ==========================================================
   PONTE COM O FREGUÊS
   O Freguês vende e fideliza; o Centraliza resolve os problemas.
   Duas situações do Freguês viram atendimentos aqui, sozinhas:

   1. Pedido marcado como "não pago" no painel de pagamentos
      → atendimento do Financeiro, prioridade alta.
      Se o cliente pagar depois ("Recebi depois" no Freguês),
      o atendimento é resolvido automaticamente.

   2. Avaliação de 1 ou 2 estrelas
      → atendimento do Suporte (nota 1: prioridade alta; nota 2: média).

   Cada ocorrência tem um documento com nome fixo
   (fregues-nao-pago-<pedido> e fregues-avaliacao-<pedido>),
   então nunca vira atendimento duas vezes, mesmo com várias telas abertas.

   O Freguês não guarda o telefone do cliente (privacidade), então
   esses atendimentos chegam sem telefone.
   ========================================================== */

import {
  collection, query, where, onSnapshot,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { db } from './firebase.js';
import { LOJA_ID, LIMITES, STATUS, AUTOR_FREGUES } from './config.js';
import { alterarStatus, registroHistorico } from './atendimentos.js';
import { formatarMoeda } from './utils.js';

const NOTA_MAXIMA_PARA_ATENDIMENTO = 2;

// O mesmo número curto que o cliente e a equipe veem no Freguês
const numeroDoPedido = (id) => id.slice(0, 5).toUpperCase();
const paraIso = (data) => (data?.toDate ? data.toDate() : new Date()).toISOString();
const limitar = (texto, tamanho) => (texto.length > tamanho ? `${texto.slice(0, tamanho - 1)}…` : texto);

function descreverItens(pedido) {
  return pedido.itens.map((item) => `${item.quantidade}x ${item.titulo}`).join(', ');
}

/* ---------- Como cada ocorrência vira atendimento ---------- */

export function atendimentoDeNaoPago(pedido, numero) {
  const numeroCurto = numeroDoPedido(pedido.id);
  const entrega = pedido.entrega.tipo === 'entrega' ? `entrega no bairro ${pedido.entrega.bairro}` : 'retirada no balcão';
  const descricao = `Pedido #${numeroCurto} de ${formatarMoeda(pedido.total)} (${entrega}), com pagamento em ${pedido.pagamento}, `
    + `marcado como não pago no Freguês. Itens: ${descreverItens(pedido)}. `
    + 'Se o cliente pagar e o pagamento for confirmado no Freguês, este atendimento é resolvido sozinho.';
  const data = paraIso(pedido.pagamentoAtualizadoEm ?? pedido.criadoEm);

  return {
    id: numero,
    cliente: pedido.cliente,
    telefone: '',
    departamento: 'Financeiro',
    prioridade: 'alta',
    assunto: limitar(`Pedido #${numeroCurto} não pago (${formatarMoeda(pedido.total)})`, LIMITES.assunto),
    descricao: limitar(descricao, LIMITES.descricao),
    status: 'aberto',
    dataAbertura: data,
    ultimaAtualizacao: data,
    historico: [registroHistorico('aberto', data, AUTOR_FREGUES)],
    origem: 'fregues',
    referencia: { tipo: 'nao-pago', pedidoId: pedido.id, numero: numeroCurto },
  };
}

export function atendimentoDeAvaliacao(avaliacao, numero) {
  const numeroCurto = numeroDoPedido(avaliacao.id);
  const estrelas = avaliacao.nota === 1 ? '1 estrela' : `${avaliacao.nota} estrelas`;
  const comentario = avaliacao.comentario ? `Comentário do cliente: "${avaliacao.comentario}"` : 'O cliente não deixou comentário.';
  const data = paraIso(avaliacao.criadoEm);

  return {
    id: numero,
    cliente: avaliacao.cliente,
    telefone: '',
    departamento: 'Suporte',
    prioridade: avaliacao.nota === 1 ? 'alta' : 'media',
    assunto: limitar(`Avaliação de ${estrelas} no pedido #${numeroCurto}`, LIMITES.assunto),
    descricao: limitar(`${comentario} Avaliação feita pelo Freguês depois da entrega do pedido #${numeroCurto}.`, LIMITES.descricao),
    status: 'aberto',
    dataAbertura: data,
    ultimaAtualizacao: data,
    historico: [registroHistorico('aberto', data, AUTOR_FREGUES)],
    origem: 'fregues',
    referencia: { tipo: 'avaliacao', pedidoId: avaliacao.id, numero: numeroCurto },
  };
}

/* ---------- A ponte em funcionamento ---------- */

/**
 * dados: o dados-firebase.js. avisar: mostra um aviso na tela.
 * Devolve a função que a tela chama sempre que a lista de atendimentos muda.
 */
export function iniciarPonte(dados, avisar) {
  const pedidos = collection(db, 'lojas', LOJA_ID, 'pedidos');
  const avaliacoes = collection(db, 'lojas', LOJA_ID, 'avaliacoes');

  let naoPagos = null; // ids dos pedidos que estão como não pagos agora
  let atendimentos = null;
  const emAndamento = new Set(); // evita repetir a mesma gravação enquanto ela acontece

  async function trazer(idDoDocumento, montar, descricao) {
    if (emAndamento.has(idDoDocumento)) return;
    emAndamento.add(idDoDocumento);
    try {
      const numero = await dados.criarSeNaoExistir(idDoDocumento, montar);
      if (numero) avisar(`Novo atendimento #${numero} vindo do Freguês: ${descricao}.`);
    } catch (erro) {
      console.error(erro);
    } finally {
      emAndamento.delete(idDoDocumento);
    }
  }

  // Um pedido só sai da lista de não pagos quando o pagamento é confirmado no Freguês.
  // Então: atendimento de não pago ainda aberto, cujo pedido saiu da lista → resolvido.
  async function resolverOsPagos() {
    if (!naoPagos || !atendimentos) return;
    const resolvidos = atendimentos.filter((atendimento) =>
      atendimento.referencia?.tipo === 'nao-pago' &&
      !STATUS[atendimento.status].final &&
      !naoPagos.has(atendimento.referencia.pedidoId) &&
      !emAndamento.has(atendimento.documento)
    );

    for (const atendimento of resolvidos) {
      emAndamento.add(atendimento.documento);
      try {
        await dados.salvar(alterarStatus(atendimento, 'resolvido', new Date(), AUTOR_FREGUES));
        avisar(`Atendimento #${atendimento.id} resolvido: o pagamento do pedido #${atendimento.referencia.numero} foi confirmado no Freguês.`);
      } catch (erro) {
        console.error(erro);
      } finally {
        emAndamento.delete(atendimento.documento);
      }
    }
  }

  onSnapshot(
    query(pedidos, where('situacaoPagamento', '==', 'nao_pago')),
    (resultado) => {
      // Pedido cancelado antes de ir para a cozinha não gerou prejuízo: fica de fora
      const lista = resultado.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.status !== 'cancelado');
      naoPagos = new Set(lista.map((p) => p.id));
      lista.forEach((pedido) => trazer(
        `fregues-nao-pago-${pedido.id}`,
        (numero) => atendimentoDeNaoPago(pedido, numero),
        `pedido #${numeroDoPedido(pedido.id)} não pago`
      ));
      resolverOsPagos();
    },
    (erro) => console.error('Ponte com o Freguês (pedidos):', erro)
  );

  onSnapshot(
    query(avaliacoes, where('nota', '<=', NOTA_MAXIMA_PARA_ATENDIMENTO)),
    (resultado) => {
      resultado.docs.forEach((d) => {
        const avaliacao = { id: d.id, ...d.data() };
        trazer(
          `fregues-avaliacao-${avaliacao.id}`,
          (numero) => atendimentoDeAvaliacao(avaliacao, numero),
          `avaliação de ${avaliacao.nota} estrela${avaliacao.nota === 1 ? '' : 's'}`
        );
      });
    },
    (erro) => console.error('Ponte com o Freguês (avaliações):', erro)
  );

  return (listaAtual) => {
    atendimentos = listaAtual;
    resolverOsPagos();
  };
}
