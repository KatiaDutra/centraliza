/* ==========================================================
   DADOS NO NAVEGADOR (modo demonstração)
   Os atendimentos ficam no localStorage, como na Versão 1.
   Ninguém precisa de senha e nada sai deste navegador:
   é o modo que qualquer pessoa usa para testar o Centraliza.

   Tem as mesmas funções do dados-firebase.js, então o main.js
   não precisa saber em qual modo está.
   ========================================================== */

import {
  carregarAtendimentos, salvarAtendimentos, reservarProximoId, sincronizarProximoId,
} from './storage.js';
import { gerarAtendimentosExemplo } from './exemplos.js';
import { criarAtendimento, filtrarRegistrosValidos, removerAtendimento } from './atendimentos.js';

/** autor: quem aparece no histórico. Na demonstração, "Você (demonstração)". */
export function criarDadosLocais(autor = null) {
  let lista = [];
  let aoMudar = () => {};
  let avisar = () => {};

  function persistir() {
    if (!salvarAtendimentos(lista)) {
      avisar('Não foi possível salvar no navegador. A alteração vale só até fechar a página.', 'aviso');
    }
    aoMudar(lista);
  }

  return {
    modo: 'demonstracao',

    /** Carrega os dados e passa a avisar a tela a cada mudança. */
    iniciar(callbackMudanca, callbackAviso) {
      aoMudar = callbackMudanca;
      avisar = callbackAviso;
      const { atendimentos, situacao } = carregarAtendimentos();

      // Primeiro acesso: começa com os exemplos e já salva
      if (situacao === 'vazio') {
        lista = gerarAtendimentosExemplo();
        salvarAtendimentos(lista);
      } else {
        lista = filtrarRegistrosValidos(atendimentos);
      }
      sincronizarProximoId(lista);

      if (situacao === 'corrompido') {
        avisar('Os dados salvos neste navegador estavam ilegíveis e foram ignorados. A lista começou vazia.', 'erro');
      } else if (situacao === 'indisponivel') {
        avisar('O navegador bloqueou o armazenamento local. Os atendimentos não serão mantidos ao fechar a página.', 'aviso');
      }
      aoMudar(lista);
    },

    /** Cria um atendimento a partir do formulário e devolve o número dele. */
    async criar(dados) {
      const id = reservarProximoId(lista);
      lista = [...lista, criarAtendimento(dados, id, new Date(), autor)];
      persistir();
      return id;
    },

    /** Grava um atendimento alterado (por exemplo, com status novo). */
    async salvar(atualizado) {
      lista = lista.map((atendimento) => (atendimento.id === atualizado.id ? atualizado : atendimento));
      persistir();
    },

    async excluir(atendimento) {
      lista = removerAtendimento(lista, atendimento.id);
      persistir();
    },
  };
}
