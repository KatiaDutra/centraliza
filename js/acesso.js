/* ==========================================================
   ACESSO
   Login e papéis da equipe. São as mesmas contas do Freguês:
   cada pessoa tem um documento equipe/{uid} com a lista de papéis,
   criado à mão no console do Firebase.
     admin       → tudo no Centraliza, mais os pagamentos do Freguês
     financeiro  → atendimentos do Financeiro
     atendimento → atendimentos de Vendas, Suporte e Entregas
     cozinha     → vai para o painel da cozinha do Freguês
   ========================================================== */

import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { auth, db } from './firebase.js';
import { FREGUES_URL, DEPARTAMENTOS, DEPARTAMENTOS_DO_PAPEL, PAPEIS_DA_GESTAO } from './config.js';

const MENSAGENS_DE_ERRO = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.',
};

export function mensagemDeErro(erro) {
  return MENSAGENS_DE_ERRO[erro.code] ?? 'Não foi possível entrar. Tente de novo.';
}

export function entrar(email, senha) {
  return signInWithEmailAndPassword(auth, email, senha);
}

export function sair() {
  return signOut(auth);
}

export async function buscarPapeis(uid) {
  const documento = await getDoc(doc(db, 'equipe', uid));
  return documento.exists() ? documento.data().papeis ?? [] : [];
}

/** Espera o Firebase dizer se há alguém logado. Devolve o usuário ou null. */
export function usuarioLogado() {
  return new Promise((resolver) => {
    const parar = onAuthStateChanged(auth, (usuario) => {
      parar();
      resolver(usuario);
    });
  });
}

/**
 * Para onde cada pessoa vai depois de entrar.
 * Quem tem os dois papéis vai para a gestão, e de lá chega à cozinha pelo menu.
 */
export function destinoDosPapeis(papeis) {
  if (papeis.some((papel) => PAPEIS_DA_GESTAO.includes(papel))) return 'app.html';
  if (papeis.includes('cozinha')) return `${FREGUES_URL}cozinha.html`;
  return null;
}

/** Departamentos que a pessoa pode ver, conforme os papéis. */
export function departamentosPermitidos(papeis) {
  if (papeis.includes('admin')) return [...DEPARTAMENTOS];
  const permitidos = papeis.flatMap((papel) => DEPARTAMENTOS_DO_PAPEL[papel] ?? []);
  return DEPARTAMENTOS.filter((departamento) => permitidos.includes(departamento));
}

/**
 * Usada pelo app.html: só segue quem tem um papel da gestão.
 * Sem login, volta para a tela de entrada; logada sem o papel, também, com um aviso.
 */
export async function exigirAcessoAGestao() {
  const usuario = await usuarioLogado();
  if (!usuario) {
    window.location.replace('entrar.html');
    return null;
  }

  let papeis = [];
  try {
    papeis = await buscarPapeis(usuario.uid);
  } catch (erro) {
    console.error(erro);
  }

  if (!papeis.some((papel) => PAPEIS_DA_GESTAO.includes(papel))) {
    window.location.replace('entrar.html?aviso=sem-acesso');
    return null;
  }
  return { usuario, papeis, departamentos: departamentosPermitidos(papeis), admin: papeis.includes('admin') };
}
