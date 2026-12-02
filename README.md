<p align="center">
  <img src="assets/centraliza-app-icon.svg" alt="Ícone do Centraliza" width="96">
</p>

<h1 align="center">Centraliza</h1>
<p align="center">Gestão inteligente de atendimentos para pequenos comércios, integrada ao <a href="https://github.com/KatiaDutra/fregues">Freguês</a>.</p>

<p align="center">
  <a href="https://katiadutra.github.io/centraliza/"><strong>Conhecer o Centraliza</strong></a> ·
  <a href="https://katiadutra.github.io/centraliza/app.html?modo=demo"><strong>Abrir a demonstração</strong></a>
</p>

---

## Sobre o projeto

Pequenos comércios de bairro recebem pedidos e reclamações pelo WhatsApp, pelo telefone e no balcão. Sem um lugar único para registrar tudo, fica difícil saber o que está pendente, quem está esperando resposta e o que é prioridade.

O Centraliza reúne esses atendimentos em um só lugar. A equipe registra cada solicitação, acompanha o status, pesquisa pelo cliente e vê os indicadores gerais na tela inicial. A interface foi pensada para funcionar também no celular, no balcão da loja.

Desenvolvido com HTML, CSS e JavaScript puro, sem frameworks, com o Firebase no plano gratuito para login e banco de dados.

## Centraliza e Freguês

O Centraliza faz parte de um sistema com o [Freguês](https://github.com/KatiaDutra/fregues), o atendimento de delivery da loja: o cliente pede pelo chat, acompanha o pedido e junta selos no cartão fidelidade.

- **O Freguês vende e fideliza; o Centraliza resolve e organiza.**
- Os dois usam o **mesmo projeto do Firebase**: o mesmo banco e o mesmo login. Cada pessoa da equipe entra uma vez e chega à tela do seu papel.
- Cada um continua funcionando sozinho, em repositórios separados. Uma lanchonete pode usar só o Freguês; um mercadinho, só o Centraliza.

O que dá errado no Freguês vira atendimento aqui, sozinho:

| No Freguês | No Centraliza |
|---|---|
| Pedido marcado como **não pago** | Atendimento do **Financeiro**, prioridade alta, com o valor e os itens. Se o cliente pagar depois, o atendimento é **resolvido automaticamente**. |
| Avaliação de **1 ou 2 estrelas** | Atendimento do **Suporte** (nota 1: prioridade alta; nota 2: média), com o comentário do cliente. |

Esses atendimentos aparecem com o selo **Freguês**. Cada ocorrência tem um documento com nome fixo no banco, então nunca vira atendimento duas vezes, mesmo com várias telas abertas. Como o Freguês não guarda o telefone do cliente, eles chegam sem telefone, e os detalhes indicam o número do pedido para achar a conversa no WhatsApp da loja.

## Duas formas de usar

| | Demonstração | Conta da loja |
|---|---|---|
| Como entrar | Botão **Ver a demonstração**, sem senha | Botão **Entrar**, com e-mail e senha |
| Onde ficam os dados | No navegador (`localStorage`) | No Firebase, em tempo real em todos os aparelhos |
| Para quê | Qualquer pessoa conhecer e testar à vontade | O uso de verdade pela equipe |

As duas formas usam o mesmo código de tela: só muda o arquivo de dados (`dados-local.js` ou `dados-firebase.js`), que têm as mesmas funções.

## Papéis da equipe

São as mesmas contas do Freguês. Cada pessoa tem um documento `equipe/{uid}` no Firestore com a lista de papéis, e pode ter mais de um.

| Papel | Depois de entrar |
|---|---|
| `admin` | Gestão completa: todos os departamentos, exclusão de atendimentos e a ponte com o Freguês. No menu, acessa os pagamentos do Freguês. |
| `financeiro` | Só os atendimentos do **Financeiro**. |
| `atendimento` | Só os atendimentos de **Vendas, Suporte e Entregas**. |
| `cozinha` | Vai direto para o painel da cozinha do Freguês. |

Cada pessoa vê só o que precisa para trabalhar (privilégio mínimo). Quem garante isso são as **regras do Firestore**, não só a tela: uma consulta de quem é do financeiro por atendimentos do Suporte é recusada pelo próprio banco.

## Capturas de tela

**Página de apresentação**, com o sistema funcionando ao vivo e uma história em cenas que acompanha a rolagem:

| Topo, com o painel ao vivo | Cena da integração com o Freguês |
|---|---|
| ![Página de apresentação clara e colorida, com o título e um painel de atendimentos chegando ao vivo](screenshots/landing-topo.png) | ![Cena em que um pedido não pago do Freguês entra na lista de atendimentos](screenshots/landing-cena-fregues.png) |

**A aplicação**, logada como administrador:

| Início | Atendimentos, com o selo Freguês |
|---|---|
| ![Tela inicial com indicadores, distribuição por status e atendimentos recentes](screenshots/desktop-inicio.png) | ![Lista de atendimentos com filtros e atendimentos vindos do Freguês](screenshots/desktop-atendimentos.png) |

| Atendimento que veio do Freguês | Visão do papel financeiro |
|---|---|
| ![Detalhes de um pedido não pago trazido pela ponte com o Freguês](screenshots/desktop-detalhes-fregues.png) | ![Lista mostrando só os atendimentos do Financeiro](screenshots/desktop-papel-financeiro.png) |

| Tela de entrada | Relatórios no tema escuro |
|---|---|
| ![Tela de entrada com os quatro papéis da equipe](screenshots/entrar.png) | ![Tela de relatórios no tema escuro](screenshots/desktop-tema-escuro.png) |

| Celular: apresentação | Celular: demonstração | Celular: lista |
|---|---|---|
| ![Página de apresentação no celular](screenshots/celular-landing.png) | ![Tela inicial da demonstração no celular](screenshots/celular-demonstracao.png) | ![Lista de atendimentos em cartões no celular](screenshots/celular-atendimentos.png) |

## Funcionalidades

**Cadastro**

- Nome do cliente, telefone, departamento, prioridade, assunto e descrição.
- Número sequencial a partir de #1001, que nunca se repete, e data de abertura registrados automaticamente.
- Todo atendimento novo começa com o status "Aberto".
- Validação com a mensagem de erro junto de cada campo e foco no primeiro campo com problema.
- Máscara de telefone durante a digitação e contadores de caracteres.

**Consulta**

- Tela inicial com indicadores (total, em aberto, em andamento, aguardando cliente, resolvidos e cancelados), barra de distribuição por status e os cinco atendimentos mais recentes.
- Listagem com número, cliente, assunto, departamento, prioridade, data de abertura e status. No tablet e no celular, cada linha vira um cartão.
- Pesquisa pelo nome do cliente (sem diferenciar acentos e maiúsculas) ou pelo número, com atualização enquanto se digita.
- Filtros por departamento e status, combináveis com a pesquisa, e botão para limpar tudo.
- Ordenação por data, prioridade ou status, e paginação de 10 em 10.
- Exportação em CSV do que a pesquisa e os filtros mostram, em todas as páginas e na mesma ordem da tela.

**Acompanhamento**

- Mudança de status direto na lista ou nos detalhes, entre Aberto, Em andamento, Aguardando cliente, Resolvido e Cancelado.
- Confirmação antes de cancelar um atendimento.
- Detalhes em modal, com o histórico de status em linha do tempo, mostrando quem fez cada mudança.
- Tempo de espera dos atendimentos não encerrados em dias úteis, sem domingos e feriados nacionais (da [BrasilAPI](https://brasilapi.com.br/docs#tag/Feriados-Nacionais), guardados no navegador por ano), com destaque a partir de 5 dias úteis. Sem conexão com a API, valem os feriados de data fixa.
- Botão para conversar com o cliente no WhatsApp, com mensagem pronta.
- Edição dos dados de um atendimento já registrado (nome, telefone, prioridade, assunto e descrição), a partir dos detalhes. Usa o mesmo formulário do cadastro, com a mesma validação, e cada edição fica no histórico com o que mudou e quem mudou. O departamento não muda, porque decide quem da equipe vê o atendimento.
- Exclusão de atendimentos registrados por engano, a partir dos detalhes e com confirmação. O número excluído não é reaproveitado.

**Relatórios**

- Filtro por período pela data de abertura, que atualiza o relatório ao escolher as datas, sem botão de aplicar. Os dois campos vazios mostram todo o período.
- Resumo do período: atendimentos abertos, resolvidos, taxa de resolução e tempo médio até resolver (calculado pelo histórico de status).
- Tabelas por status, por departamento e por faixa de tempo em espera dos atendimentos pendentes.
- Por atendente: quem registrou e quem resolveu os atendimentos do período, o tempo médio até resolver de cada pessoa e quantos clientes diferentes ela atendeu.
- Por cliente: quantas vezes cada cliente abriu atendimento no período, agrupando pelo telefone (e não pelo nome digitado), e quem da equipe o atendeu. Mostra os 10 que mais abriram, com a opção de ver todos.
- Gráfico de barras por dia, desenhado em SVG sem biblioteca, com abertos e resolvidos, e a tabela com os mesmos números para leitores de tela.
- Exportação em CSV, uma linha por atendimento do período, pronta para abrir no Excel em português ou no Power BI.
- Versão para impressão, que também serve para salvar em PDF.

**Versão 2: conta da loja e integração**

- Página de apresentação com um painel do sistema funcionando ao vivo e uma história em quatro cenas que acompanha a rolagem (do atendimento espalhado à lista organizada, à ponte com o Freguês e aos papéis da equipe). Respeita a preferência do sistema por menos movimento.
- Login com e-mail e senha e direcionamento pelo papel de cada pessoa.
- Atendimentos no Firebase, atualizados em tempo real em todos os aparelhos.
- Números dos atendimentos reservados por transação no banco: mesmo com duas pessoas registrando ao mesmo tempo, nenhum número se repete.
- Ponte com o Freguês: não pagos e avaliações ruins viram atendimentos, e o não pago se resolve sozinho quando o pagamento é confirmado.

**Geral**

- Na demonstração, dados salvos no navegador (`localStorage`). Se os dados salvos estiverem corrompidos ou o navegador bloquear o armazenamento, a aplicação avisa e continua funcionando.
- Tema claro e escuro: segue a configuração do sistema e lembra a escolha feita.
- Avisos de sucesso e erro na própria tela, sem `alert()`.

## Tecnologias

- HTML5 semântico
- CSS3 com variáveis, Grid e Flexbox
- JavaScript com ES Modules
- Firebase (Authentication e Firestore), no plano gratuito
- [BrasilAPI](https://brasilapi.com.br/docs#tag/Feriados-Nacionais) para os feriados nacionais, com `fetch`
- `localStorage` para a demonstração e para lembrar o tema
- Fonte [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)

## Como executar

O projeto usa ES Modules (`import` e `export`), que os navegadores só carregam a partir de um servidor. Abrir o `index.html` com duplo clique não funciona.

**Com o VS Code**

1. Instale a extensão **Live Server**.
2. Abra a pasta do projeto.
3. Clique com o botão direito no `index.html` e escolha **Open with Live Server**.

Os links para os painéis do Freguês usam o endereço `../fregues/`, que no GitHub Pages leva ao Freguês publicado ao lado. Para testar esses links no computador, abra no VS Code a pasta que contém as duas pastas, `centraliza` e `fregues`, e inicie o Live Server a partir dela.

**Com Python**

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

### Dados de exemplo

No primeiro acesso à demonstração, a aplicação carrega 16 atendimentos de exemplo, 2 deles vindos do Freguês, para a demonstração não começar vazia. Para recomeçar, rode no console do navegador (F12):

```js
localStorage.clear();
location.reload();
```

Os exemplos voltam. Para começar realmente vazio, rode `localStorage.setItem('centraliza:atendimentos', '[]')` antes de recarregar.

## Estrutura de pastas

```
centraliza/
├── index.html            Página de apresentação
├── entrar.html           Login da equipe
├── app.html              A aplicação: telas, modais e menu
├── firestore.rules       Regras de segurança (iguais às do Freguês: mesmo projeto do Firebase)
├── assets/               Ícone, ícone de aplicativo e favicon em SVG
├── css/
│   ├── base.css          Paleta, tema escuro, reset e acessibilidade
│   ├── layout.css        Menu lateral, topo e responsividade geral
│   ├── components.css    Botões, indicadores, tabela, formulário, modais e avisos
│   ├── landing.css       Página de apresentação (visual claro e colorido próprio)
│   └── site.css          Tela de entrada
├── js/
│   ├── main.js           Estado da aplicação, navegação e eventos
│   ├── atendimentos.js   Regras: validar, criar, excluir, filtrar, ordenar, paginar, mudar status
│   ├── relatorios.js     Contas dos relatórios: período, agrupamentos, tempo até resolver e CSV
│   ├── ui.js             Funções que desenham a interface
│   ├── storage.js        Único arquivo que acessa o localStorage (atendimentos, tema e feriados)
│   ├── dados-local.js    Dados da demonstração, no navegador
│   ├── dados-firebase.js Dados da conta da loja, no Firestore
│   ├── firebase.js       Conexão com o Firebase (o mesmo projeto do Freguês)
│   ├── acesso.js         Login, papéis e departamentos permitidos
│   ├── entrar.js         Lógica da tela de entrada
│   ├── landing.js        Painel ao vivo e cenas da página de apresentação
│   ├── ponte-fregues.js  Não pagos e avaliações do Freguês viram atendimentos
│   ├── feriados.js       Feriados nacionais da BrasilAPI, para o tempo de espera em dias úteis
│   ├── config.js         Status, prioridades, departamentos e limites
│   ├── utils.js          Datas, telefone e tratamento de texto
│   └── exemplos.js       Atendimentos de exemplo do primeiro acesso
└── screenshots/
```

### Decisões de organização

- **Regras separadas da tela.** As funções de `atendimentos.js` e `relatorios.js` só recebem e devolvem dados, sem mexer no HTML nem no armazenamento. Por isso podem ser testadas direto no console do navegador.
- **Armazenamento trocável.** A tela conversa com um objeto de dados com quatro funções (`iniciar`, `criar`, `salvar`, `excluir`). Na Versão 2, o Firebase entrou criando um segundo objeto com as mesmas funções (`dados-firebase.js`), sem reescrever as telas, e a Versão 1 continuou viva como a demonstração (`dados-local.js`).
- **Segurança no banco, não só na tela.** Os papéis e os departamentos são conferidos pelas regras do Firestore. A tela só esconde o que a pessoa não pode usar.
- **Uma fonte para as listas fixas.** Status, prioridades e departamentos ficam em `config.js`.
- **Tema escuro com variáveis CSS.** O tema escuro só redefine variáveis de cor. Nenhuma regra de layout é repetida.
- **Segurança.** Todo texto digitado passa por uma função que impede que seja interpretado como HTML. Um nome como `<script>` aparece como texto e não é executado.

## Acessibilidade

- HTML semântico, com rótulo em todos os campos e mensagens de erro ligadas a eles por `aria-describedby`.
- O status nunca é indicado só pela cor: o nome aparece sempre junto.
- Uso completo pelo teclado, com foco visível. Os modais fecham com `Esc` e devolvem o foco ao botão que os abriu.
- Link "Pular para o conteúdo", e anúncio das mudanças de contagem e dos avisos para leitores de tela.
- Respeita a preferência do sistema por menos animação.
- Verificado com [axe](https://github.com/dequelabs/axe-core) nos dois temas, sem problemas encontrados.

## Próximos passos

- Contas a pagar e a receber, com as vendas do Freguês ([contrato de dados](https://github.com/KatiaDutra/fregues/blob/main/docs/contrato-de-dados.md)) entrando como receita.
- Compras e estoque de insumos, com baixa pela ficha técnica de cada produto vendido.
- Lucro e indicadores do negócio em painéis de BI.

## Autora

Desenvolvido por **Katia Dutra**. [GitHub](https://github.com/KatiaDutra)
