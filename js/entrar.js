/* ==========================================================
   TELA DE ENTRADA
   Depois do login, cada pessoa vai para a tela do seu papel
   (acesso.js decide). Se já estiver logada, segue direto.
   ========================================================== */

import {
  entrar, sair, mensagemDeErro, usuarioLogado, buscarPapeis, destinoDosPapeis,
} from './acesso.js';

const formulario = document.getElementById('formulario-entrar');
const aviso = document.getElementById('aviso');
const carregando = document.getElementById('carregando');
const semAcesso = document.getElementById('sem-acesso');

function mostrar(tela) {
  carregando.hidden = tela !== 'carregando';
  formulario.hidden = tela !== 'formulario';
  semAcesso.hidden = tela !== 'sem-acesso';
}

function avisar(texto) {
  aviso.textContent = texto;
  aviso.hidden = !texto;
}

/** Leva a pessoa à tela do papel dela, ou mostra que ela não tem acesso. */
async function seguir(usuario) {
  mostrar('carregando');
  let papeis = [];
  try {
    papeis = await buscarPapeis(usuario.uid);
  } catch (erro) {
    console.error(erro);
  }

  const destino = destinoDosPapeis(papeis);
  if (destino) {
    window.location.replace(destino);
    return;
  }
  document.getElementById('sem-acesso-email').textContent = usuario.email;
  mostrar('sem-acesso');
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = formulario.elements.email.value.trim();
  const senha = formulario.elements.senha.value;

  if (!email || !senha) {
    avisar('Preencha o e-mail e a senha.');
    (email ? formulario.elements.senha : formulario.elements.email).focus();
    return;
  }

  const botao = evento.submitter;
  botao.disabled = true;
  avisar('');
  try {
    const credencial = await entrar(email, senha);
    await seguir(credencial.user);
  } catch (erro) {
    avisar(mensagemDeErro(erro));
    formulario.elements.senha.select();
  } finally {
    botao.disabled = false;
  }
});

document.getElementById('botao-trocar').addEventListener('click', async () => {
  await sair();
  avisar('');
  mostrar('formulario');
  formulario.elements.email.focus();
});

async function iniciar() {
  const veioSemAcesso = new URLSearchParams(window.location.search).get('aviso') === 'sem-acesso';
  const usuario = await usuarioLogado();

  if (usuario && !veioSemAcesso) {
    await seguir(usuario);
    return;
  }

  if (usuario && veioSemAcesso) {
    document.getElementById('sem-acesso-email').textContent = usuario.email;
    mostrar('sem-acesso');
    return;
  }

  mostrar('formulario');
  formulario.elements.email.focus();
}

iniciar();
