import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertTriangle, Download, Wallet } from "lucide-react";
import type { ResultadoConciliacao } from "@/lib/conciliacao";
import { exportarExcel } from "@/lib/exportExcel";
import { brl, recomendacoes, totais } from "@/lib/resumo";

interface ReconciliationResultsProps {
  resultados: ResultadoConciliacao[];
}

export function ReconciliationResults({ resultados }: ReconciliationResultsProps) {
  const t = totais(resultados);

  const conciliados = resultados.flatMap((r) => r.conciliados.map((p) => ({ conta: r.conta, ...p })));
  const pendentes = resultados.flatMap((r) =>
    [...r.naoExtrato, ...r.naoRazao].map((x) => ({ conta: r.conta, ...x })),
  );

  return (
    <div className="space-y-6">
      {/* Cards de resumo */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Conciliados</p>
                <p className="text-2xl font-bold text-success">{t.qtdConc}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Não conciliados – extrato</p>
                <p className="text-2xl font-bold text-warning">{t.naoExt}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Não conciliados – razão</p>
                <p className="text-2xl font-bold text-warning">{t.naoRaz}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Valor conciliado</p>
                <p className="text-2xl font-bold">{brl(t.vlConc)}</p>
              </div>
              <Wallet className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Por conta */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Resumo por conta</CardTitle>
              <CardDescription>Mesmos números das abas do Excel e do e-mail do robô.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => exportarExcel(resultados)} className="gap-2">
                <Download className="h-4 w-4" />
                Baixar Excel
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Conta</TableHead>
                  <TableHead>Conciliados</TableHead>
                  <TableHead>Valor conciliado</TableHead>
                  <TableHead>Não conc. extrato</TableHead>
                  <TableHead>Não conc. razão</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resultados.map((r) => (
                  <TableRow key={r.conta}>
                    <TableCell className="font-mono">{r.conta}</TableCell>
                    <TableCell>{r.resumo.qtdConciliados}</TableCell>
                    <TableCell>{brl(r.resumo.valorConciliado)}</TableCell>
                    <TableCell>{r.resumo.qtdNaoExtrato}</TableCell>
                    <TableCell>{r.resumo.qtdNaoRazao}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <p className="text-sm font-medium mb-2">Possíveis causas e recomendações</p>
            <ul className="text-xs text-muted-foreground space-y-1">
              {recomendacoes(resultados).map((linha) => (
                <li key={linha}>• {linha}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Detalhes */}
      <Card>
        <CardContent className="pt-6">
          <Tabs defaultValue="conciliados">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="conciliados">Conciliados ({conciliados.length})</TabsTrigger>
              <TabsTrigger value="pendentes">Não conciliados ({pendentes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="conciliados" className="pt-4">
              {conciliados.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Nenhum lançamento conciliado.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Conta</TableHead>
                        <TableHead>Data extrato</TableHead>
                        <TableHead>Descrição extrato</TableHead>
                        <TableHead>Valor extrato</TableHead>
                        <TableHead>Data razão</TableHead>
                        <TableHead>Descrição razão</TableHead>
                        <TableHead>Valor razão</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {conciliados.map((p, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-sm">{p.conta}</TableCell>
                          <TableCell>{p.extrato.dataTexto}</TableCell>
                          <TableCell>{p.extrato.descricao || "-"}</TableCell>
                          <TableCell>{brl(p.extrato.valor)}</TableCell>
                          <TableCell>{p.razao.dataTexto}</TableCell>
                          <TableCell>{p.razao.descricao || "-"}</TableCell>
                          <TableCell>{brl(p.razao.valorOriginal ?? p.razao.valor)}</TableCell>
                          <TableCell>
                            <Badge className="bg-success">
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                              Conciliado
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="pendentes" className="pt-4">
              {pendentes.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Nenhum item pendente.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Conta</TableHead>
                        <TableHead>Origem</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead>Possível causa</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendentes.map((x, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-sm">{x.conta}</TableCell>
                          <TableCell>{x.origem}</TableCell>
                          <TableCell>{x.dataTexto}</TableCell>
                          <TableCell>{x.descricao || "-"}</TableCell>
                          <TableCell>{brl(x.valor)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="whitespace-normal text-left">
                              <AlertTriangle className="mr-1 h-3 w-3 shrink-0" />
                              {x.causa}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
