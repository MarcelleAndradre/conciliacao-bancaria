import type { LucideIcon } from "lucide-react";
import { AlertTriangle, ArrowDownRight, CheckCircle2, Layers, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { contarCausas, type ResultadoConciliacao } from "@/lib/conciliacao";
import { brl, totais } from "@/lib/resumo";

const CORES = {
  conciliado: "#16a34a",
  extrato: "#f59e0b",
  razao: "#f43f5e",
  azul: "#1d5fc4",
  ciano: "#06b6d4",
};

interface DashboardProps {
  resultados: ResultadoConciliacao[];
}

function Indicador({
  titulo,
  valor,
  detalhe,
  icone: Icone,
  cor,
}: {
  titulo: string;
  valor: string;
  detalhe: string;
  icone: LucideIcon;
  cor: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: cor }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">{valor}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>
        </div>
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `${cor}1a`, color: cor }}
        >
          <Icone className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return <p className="py-16 text-center text-sm text-muted-foreground">{texto}</p>;
}

export function DashboardConciliacao({ resultados }: DashboardProps) {
  const t = totais(resultados);

  const pendentes = resultados.flatMap((r) =>
    [...r.naoExtrato, ...r.naoRazao].map((x) => ({ conta: r.conta, ...x })),
  );
  const valorPendente = pendentes.reduce((acc, x) => acc + Math.abs(x.valor), 0);
  const valorConciliado = t.vlConc;

  // Cada par conta como 2 lançamentos (um de cada lado); cada não conciliado conta como 1.
  const totalLancamentos = 2 * t.qtdConc + t.qtdNao;
  const taxa = totalLancamentos ? (2 * t.qtdConc * 100) / totalLancamentos : 0;

  const pizza = [
    { nome: "Conciliado", valor: valorConciliado, cor: CORES.conciliado },
    { nome: "Pendente", valor: valorPendente, cor: CORES.extrato },
  ];

  const porConta = resultados.map((r) => ({
    conta: r.conta,
    Conciliados: r.resumo.qtdConciliados,
    "Pendente extrato": r.resumo.qtdNaoExtrato,
    "Pendente razão": r.resumo.qtdNaoRazao,
  }));

  const cont = new Map<string, number>();
  resultados.forEach((r) =>
    contarCausas(r).forEach(({ causa, quantidade }) => cont.set(causa, (cont.get(causa) ?? 0) + quantidade)),
  );
  const causas = [...cont.entries()]
    .map(([causa, quantidade]) => ({ causa, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade);

  const maiores = [...pendentes].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Faixa de destaque */}
      <section
        className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg md:p-8"
        style={{ background: "linear-gradient(135deg, #0b3d91 0%, #1d5fc4 55%, #06b6d4 100%)" }}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-20 right-32 h-44 w-44 rounded-full bg-white/10" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-white/80">Panorama da conciliação bancária</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
              {resultados.length} {resultados.length > 1 ? "contas" : "conta"} analisada
              {resultados.length > 1 ? "s" : ""}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {resultados.map((r) => (
                <span
                  key={r.conta}
                  className="rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur"
                >
                  Conta {r.conta}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-5">
            <div className="text-right">
              <p className="text-sm text-white/80">Taxa de conciliação</p>
              <p className="text-5xl font-extrabold tracking-tight md:text-6xl">{taxa.toFixed(1)}%</p>
              <p className="text-xs text-white/70">dos lançamentos encontraram par</p>
            </div>
          </div>
        </div>
      </section>

      {/* Indicadores */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          titulo="Conciliados"
          valor={String(t.qtdConc)}
          detalhe={`${t.qtdConc} pares encontrados`}
          icone={CheckCircle2}
          cor={CORES.conciliado}
        />
        <Indicador
          titulo="Valor conciliado"
          valor={brl(valorConciliado)}
          detalhe="soma dos valores pareados"
          icone={Wallet}
          cor={CORES.azul}
        />
        <Indicador
          titulo="Sem par no extrato"
          valor={String(t.naoRaz)}
          detalhe="lançamentos só no razão"
          icone={AlertTriangle}
          cor={CORES.razao}
        />
        <Indicador
          titulo="Sem par no razão"
          valor={String(t.naoExt)}
          detalhe="lançamentos só no extrato"
          icone={Layers}
          cor={CORES.extrato}
        />
      </section>

      {/* Gráficos principais */}
      <section className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Conciliado x pendente</CardTitle>
            <CardDescription>Peso de cada um pelo valor (em módulo)</CardDescription>
          </CardHeader>
          <CardContent>
            {valorConciliado + valorPendente === 0 ? (
              <Vazio texto="Sem lançamentos para mostrar." />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pizza}
                      dataKey="valor"
                      nameKey="nome"
                      innerRadius="62%"
                      outerRadius="90%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {pizza.map((p) => (
                        <Cell key={p.nome} fill={p.cor} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => brl(Number(v))} />
                    <Legend verticalAlign="bottom" iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Por conta</CardTitle>
            <CardDescription>Quantidade de conciliados e de pendentes em cada conta</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porConta} barGap={4} barCategoryGap="22%">
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="conta" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                  <Tooltip cursor={{ fill: "hsl(var(--muted))" }} />
                  <Legend iconType="circle" />
                  <Bar dataKey="Conciliados" fill={CORES.conciliado} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Pendente extrato" fill={CORES.extrato} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Pendente razão" fill={CORES.razao} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Causas e maiores pendências */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Causas dos pendentes</CardTitle>
            <CardDescription>Hipótese mais provável para cada item sem par</CardDescription>
          </CardHeader>
          <CardContent>
            {causas.length === 0 ? (
              <Vazio texto="Nenhum item pendente. Tudo conciliou." />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={causas} layout="vertical" margin={{ left: 8, right: 24 }}>
                    <XAxis type="number" allowDecimals={false} hide />
                    <YAxis
                      type="category"
                      dataKey="causa"
                      width={190}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip cursor={{ fill: "hsl(var(--muted))" }} />
                    <Bar dataKey="quantidade" name="Itens" fill={CORES.azul} radius={[0, 8, 8, 0]} barSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Maiores pendências</CardTitle>
            <CardDescription>Os seis itens de maior valor sem par</CardDescription>
          </CardHeader>
          <CardContent>
            {maiores.length === 0 ? (
              <Vazio texto="Nenhuma pendência." />
            ) : (
              <ul className="divide-y">
                {maiores.map((x, i) => (
                  <li key={i} className="flex items-center gap-3 py-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500">
                      <ArrowDownRight className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{x.descricao || "Sem descrição"}</p>
                      <p className="text-xs text-muted-foreground">
                        Conta {x.conta} · {x.dataTexto} · {x.causa}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{brl(x.valor)}</p>
                      <Badge variant="outline" className="mt-1 text-[10px]">
                        {x.origem}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
