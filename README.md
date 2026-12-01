# Conciliador Bancário: extrato x razão

Aplicação web que concilia o **extrato bancário** com o **razão contábil**, conta por conta. É a versão web do robô Python `conciliador.py`, com as mesmas regras, as mesmas abas de Excel e o mesmo resumo do e-mail.

## Como funciona

1. Informe o **número da conta** (por exemplo, 2354).
2. Envie o **extrato** e o **razão** dessa conta (CSV, XLSX ou XLS).
3. Clique em **Conciliar conta**. Repita para outra conta, se quiser. Os resultados de todas as contas ficam na aba **Resultados**.
4. Baixe o **Excel** (abas Resumo, Conciliados e Não conciliados) e o **resumo em HTML** (o mesmo layout de cartões azuis do e-mail).

## Regras

| Critério | Regra |
|---|---|
| Valor | Deve bater exatamente, até o centavo. |
| Data | Aceita diferença de até 2 dias (`TOLERANCIA_DIAS` em `src/lib/conciliacao.ts`). |
| Descrição | Não decide sozinha. Só desempata entre candidatos de mesmo valor e data próxima. |
| Pareamento | Um lançamento do razão só casa com um do extrato. |
| Sinal | Opção "Inverter o sinal do razão", para razões que registram débito e crédito ao contrário. |

Valores aceitos: `1.234,56`, `R$ 1.234,56`, `(123,45)`, `123,45-`, `-123,45`, `123,45D` e `123,45C`.

Colunas aceitas (o nome pode variar):

- Data: `Data`, `Dt. Movimento`
- Descrição: `Descrição`, `Histórico`
- Valor: `Valor`, `Vlr`

Os arquivos CSV podem estar em UTF-8 ou Windows-1252, separados por `;`, `,`, tab ou `|`.

Causas dos não conciliados:

- **Mesmo valor, data fora da tolerância**
- **Mesma data, valor diferente**
- **Sem correspondente no outro lado**

## Rodar localmente

Requisito: Node.js 20.19 ou superior.

```bash
npm install
npm run dev
```

Depois, abra o endereço que aparecer no terminal (normalmente `http://localhost:8080`).

Para gerar a versão de produção:

```bash
npm run build
```

## Estrutura

```
src/
  lib/
    conciliacao.ts   regras de conciliação (leitura, valores, datas, pareamento, causas)
    resumo.ts        resumo em HTML e texto, com recomendações
    exportExcel.ts   Excel com as abas Resumo, Conciliados e Não conciliados
  components/
    upload/          tela de importação (conta, extrato, razão)
    reconciliation/  cards, tabelas e downloads
  pages/Index.tsx    página principal
```

## Publicar

Para o código ir para o GitHub e a aplicação ir para o Vercel:

1. Crie um repositório no GitHub e envie o código.
2. No Vercel, importe o repositório. Ele detecta o Vite sozinho: build `npm run build`, pasta de saída `dist`.

## Sobre o e-mail

Esta aplicação não envia e-mail. Ela gera o resumo em HTML, que você abre no navegador e copia para o Outlook, ou anexa junto com o Excel. O envio automático pelo Outlook está no robô Python (`conciliador.py`), na pasta `projetos/01-conciliacao-lancamento-bancario`.
