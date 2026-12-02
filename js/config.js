/* ==========================================================
   CONFIGURAÇÕES
   Listas fixas do sistema, definidas num lugar só.
   Se surgir um departamento novo, é só acrescentar aqui.
   ========================================================== */

export const STATUS = {
  aberto: { rotulo: 'Aberto', final: false },
  'em-andamento': { rotulo: 'Em andamento', final: false },
  aguardando: { rotulo: 'Aguardando cliente', final: false },
  resolvido: { rotulo: 'Resolvido', final: true },
  cancelado: { rotulo: 'Cancelado', final: true },
};

// A ordem em que os status aparecem nas listas
export const ORDEM_STATUS = Object.keys(STATUS);

export const PRIORIDADES = {
  baixa: { rotulo: 'Baixa', peso: 1 },
  media: { rotulo: 'Média', peso: 2 },
  alta: { rotulo: 'Alta', peso: 3 },
};

export const DEPARTAMENTOS = ['Vendas', 'Suporte', 'Financeiro', 'Entregas'];

export const QUANTIDADE_RECENTES = 5;

// Limites de tamanho dos campos do formulário
export const LIMITES = {
  nomeMinimo: 3,
  assunto: 80,
  descricao: 500,
};

// Opções do "Ordenar por". A chave é o value do <option> no HTML.
export const ORDENACOES = {
  recentes: { campo: 'dataAbertura', direcao: 'desc' },
  antigos: { campo: 'dataAbertura', direcao: 'asc' },
  prioridade: { campo: 'prioridade', direcao: 'desc' },
  status: { campo: 'status', direcao: 'asc' },
};

export const ITENS_POR_PAGINA = 10;

// A partir de quantos dias ÚTEIS em espera o atendimento ganha destaque na lista
export const DIAS_PARA_ALERTA = 5;

// Dias da semana sem expediente, que não contam no tempo de espera (0 = domingo, 6 = sábado).
// Delivery abre aos sábados, então só o domingo fica de fora.
// Uma loja que fecha às segundas, por exemplo, usaria [0, 1].
export const DIAS_SEM_EXPEDIENTE = [0];

// Feriados nacionais (BrasilAPI). Sem conexão, usa os feriados de data fixa.
export const URL_FERIADOS = 'https://brasilapi.com.br/api/feriados/v1/';

// Quantos clientes a tabela "Por cliente" mostra antes do botão "Ver todos"
export const CLIENTES_NO_RELATORIO = 10;

/* ---------- Conta da loja e integração com o Freguês ---------- */

// Loja atendida por esta instalação. É o mesmo id usado no Freguês (white-label):
// os dois sistemas leem e gravam em lojas/{LOJA_ID} no mesmo projeto do Firebase.
export const LOJA_ID = 'ze-burger';

// Endereço do Freguês. Relativo: no GitHub Pages, katiadutra.github.io/centraliza/
// e katiadutra.github.io/fregues/ ficam lado a lado, e o login vale para os dois.
export const FREGUES_URL = '../fregues/';

// Número a partir do qual os atendimentos são contados
export const ID_INICIAL = 1001;

// Origem dos atendimentos: registrados pela equipe ou trazidos do Freguês
export const ORIGENS = {
  manual: { rotulo: 'Equipe' },
  fregues: { rotulo: 'Freguês' },
};

/*
 * Papéis da equipe no Centraliza (os mesmos documentos equipe/{uid} do Freguês).
 * Cada papel vê só os departamentos de que precisa: privilégio mínimo.
 * O admin vê todos. A mesma regra está no firestore.rules, que é quem garante de verdade.
 */
export const DEPARTAMENTOS_DO_PAPEL = {
  financeiro: ['Financeiro'],
  atendimento: ['Vendas', 'Suporte', 'Entregas'],
};

export const PAPEIS_DA_GESTAO = ['admin', ...Object.keys(DEPARTAMENTOS_DO_PAPEL)];

/*
 * Quem fez cada mudança fica gravado no histórico do atendimento, como { uid, nome }.
 * Estes dois não são pessoas da equipe: a demonstração e a ponte com o Freguês.
 */
export const AUTOR_DEMONSTRACAO = { uid: 'demonstracao', nome: 'Você (demonstração)' };
export const AUTOR_FREGUES = { uid: 'fregues', nome: 'Freguês (automático)' };

