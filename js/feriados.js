/* ==========================================================
   FERIADOS NACIONAIS
   Consulta a BrasilAPI uma vez por ano necessário e guarda no navegador.
   Enquanto a resposta não chega (ou se a API estiver fora do ar),
   valem os feriados nacionais de data fixa, que não dependem de cálculo.
   ========================================================== */

import { URL_FERIADOS } from './config.js';
import { carregarFeriadosSalvos, salvarFeriados } from './storage.js';

// Feriados nacionais que caem sempre no mesmo dia (mês-dia).
// Os que mudam de data (como a Sexta-feira Santa) vêm só da BrasilAPI.
const FERIADOS_FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];

const feriados = new Set(); // datas no formato "2026-12-25"
const anosCompletos = new Set(); // anos que já vieram da BrasilAPI (ou do que foi salvo dela)
const anosComFixos = new Set();

/** Põe os feriados fixos do ano no conjunto. Devolve true se era a primeira vez. */
function incluirFixos(ano) {
  if (anosComFixos.has(ano)) return false;
  anosComFixos.add(ano);
  FERIADOS_FIXOS.forEach((mesDia) => feriados.add(`${ano}-${mesDia}`));
  return true;
}

/** O conjunto atual de feriados. Os cálculos de dias úteis leem daqui. */
export function feriadosConhecidos() {
  return feriados;
}

/** Busca um ano na BrasilAPI. Devolve a lista de datas, ou null se não deu. */
async function buscarAno(ano) {
  try {
    const resposta = await fetch(`${URL_FERIADOS}${ano}`);
    if (!resposta.ok) throw new Error(`BrasilAPI respondeu ${resposta.status}`);
    const lista = await resposta.json();

    // Só aceita o que parece uma data "2026-12-25"
    const datas = lista.map((feriado) => feriado.date).filter((data) => /^\d{4}-\d{2}-\d{2}$/.test(data));
    if (datas.length === 0) throw new Error('Resposta sem feriados');
    return datas;
  } catch (erro) {
    console.warn(`Feriados de ${ano} indisponíveis; usando os de data fixa.`, erro);
    return null;
  }
}

/**
 * Garante os feriados dos anos pedidos.
 * Devolve true se algum feriado novo entrou, para a tela se redesenhar.
 */
export async function carregarFeriados(anos) {
  let mudou = false;

  const faltando = [];
  for (const ano of anos) {
    if (incluirFixos(ano)) mudou = true;
    if (anosCompletos.has(ano)) continue;

    const salvos = carregarFeriadosSalvos(ano);
    if (salvos) {
      salvos.forEach((data) => feriados.add(data));
      anosCompletos.add(ano);
      mudou = true;
    } else {
      faltando.push(ano);
    }
  }

  // Os anos que faltam são buscados ao mesmo tempo
  const respostas = await Promise.all(faltando.map(buscarAno));
  respostas.forEach((datas, indice) => {
    if (!datas) return;
    const ano = faltando[indice];
    datas.forEach((data) => feriados.add(data));
    anosCompletos.add(ano);
    salvarFeriados(ano, datas);
    mudou = true;
  });

  return mudou;
}
