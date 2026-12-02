/* ==========================================================
   DADOS NO FIREBASE (conta da loja)
   Os atendimentos ficam no Firestore, no mesmo projeto do Freguês:
     lojas/{LOJA_ID}/atendimentos/{documento}
     lojas/{LOJA_ID}/contadores/atendimentos  →  { proximo: 1023 }

   Em tempo real: o que uma pessoa muda aparece na hora
   para todos os aparelhos logados na loja.

   Tem as mesmas funções do dados-local.js.
   ========================================================== */

import {
  collection, doc, onSnapshot, runTransaction, setDoc, deleteDoc, query, where,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { db } from './firebase.js';
import { LOJA_ID, ID_INICIAL } from './config.js';
import { criarAtendimento, filtrarRegistrosValidos } from './atendimentos.js';

const colecao = collection(db, 'lojas', LOJA_ID, 'atendimentos');
const contador = doc(db, 'lojas', LOJA_ID, 'contadores', 'atendimentos');

/*
 * O número do atendimento (#1001, #1002...) vem de um contador no banco.
 * A "transação" lê o contador e grava o atendimento numa operação só:
 * se duas pessoas registrarem ao mesmo tempo, o Firebase repete uma delas
 * e cada uma recebe um número diferente. Nunca há número repetido.
 */
async function gravarComNumero(idDoDocumento, montar) {
  return runTransaction(db, async (transacao) => {
    // Atendimentos do Freguês têm documento com nome fixo: se já existe, não cria de novo
    if (idDoDocumento) {
      const existente = await transacao.get(doc(colecao, idDoDocumento));
      if (existente.exists()) return null;
    }

    const leitura = await transacao.get(contador);
    const numero = Math.max(leitura.exists() ? leitura.data().proximo : 0, ID_INICIAL);

    transacao.set(doc(colecao, idDoDocumento ?? String(numero)), montar(numero));
    transacao.set(contador, { proximo: numero + 1 });
    return numero;
  });
}

// O nome do documento fica guardado só na memória, para saber onde gravar depois
function paraOBanco(atendimento) {
  const { documento, ...dados } = atendimento;
  return dados;
}

/**
 * departamentos: os que a pessoa logada pode ver (acesso.js), ou null para o admin, que vê todos.
 * autor: { uid, nome } de quem está logado, gravado no histórico de cada atendimento criado.
 * Quem não é admin consulta um departamento de cada vez: as regras do Firebase
 * recusam qualquer consulta que poderia trazer atendimentos de outro departamento.
 */
export function criarDadosFirebase(departamentos = null, autor = null) {
  const consultas = departamentos
    ? departamentos.map((departamento) => query(colecao, where('departamento', '==', departamento)))
    : [colecao];

  const ouvintes = [];
  const partes = new Map(); // o resultado de cada consulta, para juntar numa lista só
  let lista = [];

  return {
    modo: 'loja',

    iniciar(aoMudar, avisar) {
      consultas.forEach((consulta, indice) => {
        ouvintes.push(onSnapshot(
          consulta,
          (resultado) => {
            partes.set(indice, resultado.docs.map((d) => ({ ...d.data(), documento: d.id })));
            lista = filtrarRegistrosValidos([...partes.values()].flat());
            aoMudar(lista);
          },
          (erro) => {
            console.error(erro);
            avisar('Sem permissão para ver os atendimentos. Confira as regras do Firestore e os papéis do seu login.', 'erro');
          }
        ));
      });
    },

    parar() {
      ouvintes.forEach((parar) => parar());
    },

    async criar(dados) {
      return gravarComNumero(null, (numero) => criarAtendimento(dados, numero, new Date(), autor));
    },

    /**
     * Usado pela ponte com o Freguês. idDoDocumento é fixo para cada ocorrência
     * (por exemplo "fregues-nao-pago-<pedido>"), então ela vira atendimento uma vez só.
     * Devolve o número criado, ou null se já existia.
     */
    async criarSeNaoExistir(idDoDocumento, montar) {
      return gravarComNumero(idDoDocumento, montar);
    },

    async salvar(atualizado) {
      const documento = atualizado.documento ?? lista.find((a) => a.id === atualizado.id)?.documento;
      await setDoc(doc(colecao, documento), paraOBanco(atualizado));
    },

    async excluir(atendimento) {
      await deleteDoc(doc(colecao, atendimento.documento));
    },

    atuais() {
      return lista;
    },
  };
}
