import { contarCausas, type ResultadoConciliacao } from "./conciliacao";

/** Dicas por causa, as mesmas usadas pelo robô Python. */
const DICAS: Record<string, string> = {
  "Mesmo valor, data fora da tolerância": "Conferir a data de lançamento ou a data de compensação no banco.",
  "Mesma data, valor diferente": "Conferir valor digitado, tarifas ou arredondamento.",
  "Sem correspondente no outro lado":
    "Verificar se o lançamento foi feito no razão, ou se o extrato tem tarifa não registrada.",
};

const AZUL = "#1d5fc4";

export const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number.isFinite(v) ? v : 0);
const num = (v: number) => v.toLocaleString("pt-BR");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Totais {
  qtdConc: number;
  vlConc: number;
  naoExt: number;
  naoRaz: number;
  qtdNao: number;
  vlNao: number;
}

/** Soma os resultados de todas as contas processadas. */
export function totais(resultados: ResultadoConciliacao[]): Totais {
  const t = resultados.reduce(
    (acc, r) => ({
      qtdConc: acc.qtdConc + r.resumo.qtdConciliados,
      vlConc: acc.vlConc + r.resumo.valorConciliado,
      naoExt: acc.naoExt + r.resumo.qtdNaoExtrato,
      naoRaz: acc.naoRaz + r.resumo.qtdNaoRazao,
      vlNao: acc.vlNao + r.resumo.valorNaoExtrato + r.resumo.valorNaoRazao,
    }),
    { qtdConc: 0, vlConc: 0, naoExt: 0, naoRaz: 0, vlNao: 0 },
  );
  return { ...t, qtdNao: t.naoExt + t.naoRaz };
}

/** Mesmo título do e-mail do robô: "conta 2354" ou "contas 2345, 2346". */
export function tituloResumo(resultados: ResultadoConciliacao[]): string {
  const rotulo = resultados.length > 1 ? "contas" : "conta";
  return `Resumo da Conciliação Bancária – ${rotulo} ${resultados.map((r) => r.conta).join(", ")}`;
}

/** Causas dos não conciliados, somadas de todas as contas, com a recomendação de cada uma. */
export function recomendacoes(resultados: ResultadoConciliacao[]): string[] {
  const cont = new Map<string, number>();
  resultados.forEach((r) =>
    contarCausas(r).forEach(({ causa, quantidade }) => cont.set(causa, (cont.get(causa) ?? 0) + quantidade)),
  );
  if (cont.size === 0) return ["Nenhum item não conciliado."];
  return [...cont.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([causa, quantidade]) => `${causa}: ${quantidade} item(ns). ${DICAS[causa] ?? ""}`.trim());
}

function panorama(resultados: ResultadoConciliacao[], t: Totais): string {
  const contas = resultados.map((r) => r.conta).join(", ");
  const abertura =
    t.qtdNao === 0
      ? "A conciliação bancária não apresenta diferenças"
      : "A conciliação bancária apresenta diferenças pendentes";
  const alvo = resultados.length > 1 ? "das contas" : "da conta";
  return (
    `${abertura} entre o extrato bancário e o razão contábil ${alvo} ${contas}. ` +
    `Foram conciliadas ${num(t.qtdConc)} transações, totalizando ${brl(t.vlConc)}. ` +
    `Restaram ${num(t.qtdNao)} itens pendentes (${brl(t.vlNao)}): ${num(t.naoExt)} no extrato e ${num(t.naoRaz)} no razão.`
  );
}

/** Corpo em texto simples, para colar em um e-mail. */
export function resumoTexto(resultados: ResultadoConciliacao[], anexo = ""): string {
  const t = totais(resultados);
  return [
    tituloResumo(resultados),
    "",
    panorama(resultados, t),
    "",
    "Possíveis causas e recomendações:",
    ...recomendacoes(resultados),
    ...(anexo ? ["", `Anexo: ${anexo}`] : []),
  ].join("\n");
}

/** HTML do resumo, no layout de cartões azuis do e-mail do robô. */
export function resumoHtml(resultados: ResultadoConciliacao[]): string {
  const t = totais(resultados);
  const kpi = (rotulo: string, valor: string) =>
    `<td style="width:25%;padding:4px;vertical-align:top"><table width="100%" cellspacing="0" cellpadding="0" style="background:${AZUL};border-radius:10px"><tr><td style="padding:12px 8px;text-align:center;color:#ffffff"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.03em">${esc(rotulo)}</div><div style="font-size:18px;font-weight:700;margin-top:6px">${esc(valor)}</div></td></tr></table></td>`;

  const kpis =
    kpi("Transações conciliadas", num(t.qtdConc)) +
    kpi("Não conciliados – extrato", num(t.naoExt)) +
    kpi("Não conciliados – razão", num(t.naoRaz)) +
    kpi("Valor conciliado", brl(t.vlConc));

  const itens = recomendacoes(resultados).map((i) => `<li style="margin:4px 0">${esc(i)}</li>`).join("");
  const titulo = tituloResumo(resultados);
  const gerado = new Date().toLocaleString("pt-BR");

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title></head>
<body style="margin:0;background:#f3f6fb;padding:20px;font-family:Arial,Helvetica,sans-serif;color:#132238">
<table width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table width="640" cellspacing="0" cellpadding="16" style="border:2px solid ${AZUL};border-radius:14px;background:#ffffff;max-width:640px">
<tr><td>
  <table width="100%" cellspacing="0" cellpadding="0" style="background:${AZUL};border-radius:10px"><tr>
    <td style="padding:14px 18px;color:#ffffff;font-size:18px;font-weight:700">${esc(titulo)}</td>
  </tr></table>
  <div style="font-size:12px;color:#5f6f86;margin:8px 0 0">Gerado em ${esc(gerado)}</div>
  <table width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px"><tr>${kpis}</tr></table>
  <div style="border:1px solid #d6e0f0;border-radius:10px;padding:16px;margin-top:14px">
    <div style="font-weight:700;font-size:15px">Panorama Geral</div>
    <p style="margin:8px 0;line-height:1.5">${esc(panorama(resultados, t))}</p>
    <div style="font-weight:700;margin-top:12px">Possíveis causas e recomendações</div>
    <ol style="padding-left:20px;margin:6px 0;line-height:1.5">${itens}</ol>
  </div>
  <div style="font-size:12px;color:#5f6f86;margin-top:12px">Excel em anexo com as abas Resumo, Conciliados e Não conciliados.</div>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

/** Baixa o resumo em HTML, para abrir no navegador ou anexar ao e-mail no Outlook. */
export function baixarResumoHtml(resultados: ResultadoConciliacao[]) {
  const blob = new Blob([resumoHtml(resultados)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `resumo_${resultados.map((r) => r.conta).join("_")}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
