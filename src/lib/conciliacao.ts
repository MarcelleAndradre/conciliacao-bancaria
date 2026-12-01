import Papa from "papaparse";
import * as XLSX from "xlsx";

/** Tolerância, em dias, entre a data do extrato e a do razão. */
export const TOLERANCIA_DIAS = 2;

/** Nomes possíveis de cada coluna -> campo padrão usado pelo conciliador. */
const DEPARA = {
  data: ["Data", "Dt. Movimento", "DATA"],
  descricao: ["Descrição", "Histórico", "Descricao"],
  valor: ["Valor", "Vlr", "VALOR"],
} as const;

export type Origem = "extrato" | "razão";

export interface Lancamento {
  id: number;
  origem: Origem;
  data: Date | null;
  dataTexto: string;
  descricao: string;
  valor: number;
  /** Valor como veio no arquivo, antes de qualquer inversão de sinal. */
  valorOriginal?: number;
}

export interface ParFechado {
  extrato: Lancamento;
  razao: Lancamento;
}

export interface NaoConciliado extends Lancamento {
  causa: string;
}

export interface ResultadoConciliacao {
  conta: string;
  conciliados: ParFechado[];
  naoExtrato: NaoConciliado[];
  naoRazao: NaoConciliado[];
  resumo: {
    qtdConciliados: number;
    valorConciliado: number;
    qtdNaoExtrato: number;
    qtdNaoRazao: number;
    valorNaoExtrato: number;
    valorNaoRazao: number;
  };
}

/* ------------------------------------------------------------------ valores e datas */

/**
 * Trata valores de extrato e razão.
 * Aceita 1.234,56 | 1234.56 | R$ 1.234,56 | (123,45) | 123,45- | -123,45 (negativos),
 * 123,45D (débito, negativo) e 123,45C (crédito, positivo).
 */
export function parseValor(bruto: unknown): number {
  let s = String(bruto ?? "")
    .trim()
    .replace(/R\$/g, "")
    .replace(/ /g, "")
    .replace(/\s/g, "");
  if (s === "" || s === "nan" || s === "None" || s === "-") return NaN;

  let negativo = false;
  if (s.startsWith("(") && s.endsWith(")")) {
    negativo = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith("-") || s.endsWith("-")) {
    negativo = true;
    s = s.replace(/^-+|-+$/g, "");
  }
  const ultimo = s.slice(-1).toUpperCase();
  if (ultimo === "D") {
    negativo = true;
    s = s.slice(0, -1);
  } else if (ultimo === "C") {
    s = s.slice(0, -1);
  }
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");

  const v = Number(s);
  if (!Number.isFinite(v)) return NaN;
  return negativo ? -v : v;
}

/** Aceita dd/mm/aaaa, aaaa-mm-dd ou um Date (planilhas Excel). */
export function parseData(bruto: unknown): Date | null {
  if (bruto instanceof Date) {
    if (Number.isNaN(bruto.getTime())) return null;
    return new Date(bruto.getFullYear(), bruto.getMonth(), bruto.getDate());
  }
  const s = String(bruto ?? "").trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return null;
}

function diasEntre(a: Date, b: Date): number {
  return Math.round(Math.abs(a.getTime() - b.getTime()) / 86_400_000);
}

function mesmoValor(a: number, b: number): boolean {
  return Math.round((a - b) * 100) === 0;
}

/* ------------------------------------------------------------------ leitura dos arquivos */

type Linha = Record<string, unknown>;

function decodificar(buffer: ArrayBuffer): string {
  // Exportações de banco e ERP costumam vir em UTF-8 ou em Windows-1252 (cp1252).
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function lerLinhas(nome: string, buffer: ArrayBuffer): Linha[] {
  if (/\.(xlsx|xls)$/i.test(nome)) {
    const wb = XLSX.read(buffer, { type: "array", cellDates: true });
    const primeira = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json<Linha>(primeira, { defval: "", raw: true });
  }
  const texto = decodificar(buffer);
  const r = Papa.parse<Linha>(texto, {
    header: true,
    skipEmptyLines: true,
    delimitersToGuess: [";", ",", "\t", "|"],
  });
  return r.data;
}

function acharColuna(colunas: string[], opcoes: readonly string[]): string | undefined {
  const mapa = new Map(colunas.map((c) => [c.trim().toLowerCase(), c]));
  for (const o of opcoes) {
    const achou = mapa.get(o.toLowerCase());
    if (achou) return achou;
  }
  return undefined;
}

/** Lê um CSV ou Excel e devolve os lançamentos padronizados (de-para aplicado). */
export async function lerArquivo(file: File, origem: Origem): Promise<Lancamento[]> {
  const buffer = await file.arrayBuffer();
  const linhas = lerLinhas(file.name, buffer);
  if (linhas.length === 0) throw new Error(`${file.name}: arquivo sem linhas`);

  const colunas = Object.keys(linhas[0]);
  const colData = acharColuna(colunas, DEPARA.data);
  const colDesc = acharColuna(colunas, DEPARA.descricao);
  const colValor = acharColuna(colunas, DEPARA.valor);
  for (const [campo, achou] of [
    ["data", colData],
    ["descricao", colDesc],
    ["valor", colValor],
  ] as const) {
    if (!achou) {
      throw new Error(`${file.name}: sem coluna para '${campo}' (procurei ${DEPARA[campo].join(", ")})`);
    }
  }

  const out: Lancamento[] = [];
  linhas.forEach((linha) => {
    const bruto = { data: linha[colData!], descricao: linha[colDesc!], valor: linha[colValor!] };
    const vazia = [bruto.data, bruto.descricao, bruto.valor].every((x) => String(x ?? "").trim() === "");
    if (vazia) return;
    out.push({
      id: out.length,
      origem,
      data: parseData(bruto.data),
      dataTexto: bruto.data instanceof Date ? bruto.data.toLocaleDateString("pt-BR") : String(bruto.data ?? ""),
      descricao: String(bruto.descricao ?? "").trim(),
      valor: parseValor(bruto.valor),
      valorOriginal: parseValor(bruto.valor),
    });
  });
  return out;
}

/* ------------------------------------------------------------------ similaridade (desempate) */

// Equivale ao SequenceMatcher(None, a, b).ratio() do Python (sem autojunk),
// usado só para escolher entre candidatos de mesmo valor e data próxima.
function ratio(a: string, b: string): number {
  const total = a.length + b.length;
  if (total === 0) return 1;
  return (2 * casados(a, 0, a.length, b, 0, b.length)) / total;
}

function casados(a: string, alo: number, ahi: number, b: string, blo: number, bhi: number): number {
  if (alo >= ahi || blo >= bhi) return 0;
  const [i, j, k] = maiorBloco(a, alo, ahi, b, blo, bhi);
  if (k === 0) return 0;
  return k + casados(a, alo, i, b, blo, j) + casados(a, i + k, ahi, b, j + k, bhi);
}

function maiorBloco(
  a: string,
  alo: number,
  ahi: number,
  b: string,
  blo: number,
  bhi: number,
): [number, number, number] {
  let besti = alo;
  let bestj = blo;
  let bestk = 0;
  let anterior = new Map<number, number>();
  for (let i = alo; i < ahi; i++) {
    const atual = new Map<number, number>();
    for (let j = blo; j < bhi; j++) {
      if (a[i] === b[j]) {
        const k = (anterior.get(j - 1) ?? 0) + 1;
        atual.set(j, k);
        if (k > bestk) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestk = k;
        }
      }
    }
    anterior = atual;
  }
  return [besti, bestj, bestk];
}

/* ------------------------------------------------------------------ conciliação */

/** Concilia por valor exato e data dentro da tolerância. A descrição só desempata. Cada razão casa uma vez. */
export function conciliar(
  extrato: Lancamento[],
  razao: Lancamento[],
  tolerancia = TOLERANCIA_DIAS,
): { pares: Array<[number, number]>; naoExtrato: Lancamento[]; naoRazao: Lancamento[] } {
  const usadosRazao = new Set<number>();
  const pares: Array<[number, number]> = [];

  extrato.forEach((e, i) => {
    let melhor = -1;
    let melhorNota = -Infinity;
    razao.forEach((r, j) => {
      if (usadosRazao.has(j)) return;
      if (!Number.isFinite(e.valor) || !Number.isFinite(r.valor)) return;
      if (!mesmoValor(e.valor, r.valor)) return;
      if (!e.data || !r.data) return;
      const dias = diasEntre(e.data, r.data);
      if (dias > tolerancia) return;
      const nota = ratio(e.descricao.toLowerCase(), r.descricao.toLowerCase()) - dias * 0.01;
      if (melhor === -1 || nota > melhorNota) {
        melhor = j;
        melhorNota = nota;
      }
    });
    if (melhor !== -1) {
      usadosRazao.add(melhor);
      pares.push([i, melhor]);
    }
  });

  const usadosExtrato = new Set(pares.map(([i]) => i));
  return {
    pares,
    naoExtrato: extrato.filter((_, i) => !usadosExtrato.has(i)),
    naoRazao: razao.filter((_, j) => !usadosRazao.has(j)),
  };
}

/** Hipótese simples de por que o lançamento não casou com nada do outro lado. */
function causa(item: Lancamento, outro: Lancamento[], tolerancia = TOLERANCIA_DIAS): string {
  for (const o of outro) {
    if (!item.data || !o.data) continue;
    if (!Number.isFinite(item.valor) || !Number.isFinite(o.valor)) continue;
    const igual = mesmoValor(item.valor, o.valor);
    const dias = diasEntre(item.data, o.data);
    if (igual && dias > tolerancia) return "Mesmo valor, data fora da tolerância";
    if (!igual && dias === 0) return "Mesma data, valor diferente";
  }
  return "Sem correspondente no outro lado";
}

/** Concilia extrato e razão de uma conta e devolve o resultado com as causas dos não conciliados. */
export function processarConta(
  conta: string,
  extrato: Lancamento[],
  razao: Lancamento[],
  opcoes: { inverterSinalRazao?: boolean; tolerancia?: number } = {},
): ResultadoConciliacao {
  const tolerancia = opcoes.tolerancia ?? TOLERANCIA_DIAS;
  const razaoAjustada = opcoes.inverterSinalRazao
    ? razao.map((r) => ({ ...r, valor: -r.valor }))
    : razao;

  const { pares, naoExtrato, naoRazao } = conciliar(extrato, razaoAjustada, tolerancia);
  const conciliados: ParFechado[] = pares.map(([i, j]) => ({ extrato: extrato[i], razao: razaoAjustada[j] }));
  const soma = (xs: Lancamento[]) => xs.reduce((acc, x) => acc + (Number.isFinite(x.valor) ? x.valor : 0), 0);

  const naoE: NaoConciliado[] = naoExtrato.map((x) => ({ ...x, causa: causa(x, naoRazao, tolerancia) }));
  const naoR: NaoConciliado[] = naoRazao.map((x) => ({ ...x, causa: causa(x, naoExtrato, tolerancia) }));

  return {
    conta,
    conciliados,
    naoExtrato: naoE,
    naoRazao: naoR,
    resumo: {
      qtdConciliados: conciliados.length,
      valorConciliado: conciliados.reduce((acc, p) => acc + Math.abs(p.extrato.valor), 0),
      qtdNaoExtrato: naoE.length,
      qtdNaoRazao: naoR.length,
      valorNaoExtrato: soma(naoE),
      valorNaoRazao: soma(naoR),
    },
  };
}

/** Causas dos não conciliados, contadas, para o resumo e para o Excel. */
export function contarCausas(resultado: ResultadoConciliacao): Array<{ causa: string; quantidade: number }> {
  const cont = new Map<string, number>();
  [...resultado.naoExtrato, ...resultado.naoRazao].forEach((x) => cont.set(x.causa, (cont.get(x.causa) ?? 0) + 1));
  return [...cont.entries()].map(([causa, quantidade]) => ({ causa, quantidade })).sort((a, b) => b.quantidade - a.quantidade);
}
