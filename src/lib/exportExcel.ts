import * as XLSX from "xlsx";
import type { ResultadoConciliacao } from "./conciliacao";

/** Excel com as mesmas abas do robô: Resumo, Conciliados e Não conciliados (todas as contas). */
export function exportarExcel(resultados: ResultadoConciliacao[]) {
  const wb = XLSX.utils.book_new();

  const resumo = XLSX.utils.json_to_sheet(
    resultados.map((r) => ({
      Conta: r.conta,
      "Qtd conciliados": r.resumo.qtdConciliados,
      "Valor conciliado": r.resumo.valorConciliado,
      "Qtd não conciliados": r.resumo.qtdNaoExtrato + r.resumo.qtdNaoRazao,
      "Valor não conciliado": r.resumo.valorNaoExtrato + r.resumo.valorNaoRazao,
    })),
  );
  resumo["!cols"] = [{ wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, resumo, "Resumo");

  const conc = XLSX.utils.json_to_sheet(
    resultados.flatMap((r) =>
      r.conciliados.map((p) => ({
        Conta: r.conta,
        "Data extrato": p.extrato.dataTexto,
        "Descrição extrato": p.extrato.descricao,
        "Data razão": p.razao.dataTexto,
        "Descrição razão": p.razao.descricao,
        "Valor razão": p.razao.valorOriginal ?? p.razao.valor,
        "Valor extrato": p.extrato.valor,
      })),
    ),
  );
  conc["!cols"] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 40 },
    { wch: 14 },
    { wch: 40 },
    { wch: 16 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, conc, "Conciliados");

  const nao = XLSX.utils.json_to_sheet(
    resultados.flatMap((r) =>
      [...r.naoExtrato, ...r.naoRazao].map((x) => ({
        Conta: r.conta,
        Origem: x.origem,
        Data: x.dataTexto,
        Descrição: x.descricao,
        Valor: x.valor,
        "Possível causa": x.causa,
      })),
    ),
  );
  nao["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 40 }, { wch: 16 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, nao, "Não conciliados");

  const hoje = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `conciliacao_${resultados.map((r) => r.conta).join("_")}_${hoje}.xlsx`);
}
