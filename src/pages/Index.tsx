import { UploadSection } from "@/components/upload/UploadSection";
import { ReconciliationResults } from "@/components/reconciliation/ReconciliationResults";
import { DashboardConciliacao } from "@/components/dashboard/DashboardConciliacao";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileSpreadsheet, LayoutDashboard, Upload } from "lucide-react";
import type { ResultadoConciliacao } from "@/lib/conciliacao";

const Index = () => {
  const [resultados, setResultados] = useState<ResultadoConciliacao[]>([]);
  const [aba, setAba] = useState("importar");

  const handleProcessed = (resultado: ResultadoConciliacao) => {
    // Cada conta conciliada entra na lista; contas repetidas substituem a anterior.
    setResultados((atual) => [...atual.filter((r) => r.conta !== resultado.conta), resultado]);
    setAba("dashboard");
  };

  const temResultados = resultados.length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-background dark:from-slate-950">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight text-foreground">Conciliador Bancário</h1>
              <p className="text-xs text-muted-foreground">Extrato x razão, conta por conta</p>
            </div>
          </div>
          {temResultados && (
            <span className="hidden rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success sm:inline">
              {resultados.length} {resultados.length > 1 ? "contas processadas" : "conta processada"}
            </span>
          )}
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <Tabs value={aba} onValueChange={setAba} className="space-y-8">
          <TabsList className="grid w-full max-w-md grid-cols-3 rounded-xl p-1">
            <TabsTrigger value="importar" className="gap-2 rounded-lg">
              <Upload className="h-4 w-4" />
              Importar
            </TabsTrigger>
            <TabsTrigger value="dashboard" disabled={!temResultados} className="gap-2 rounded-lg">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="detalhes" disabled={!temResultados} className="rounded-lg">
              Detalhes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="importar" className="space-y-6">
            <UploadSection onProcessed={handleProcessed} />
          </TabsContent>

          <TabsContent value="dashboard">
            {temResultados ? (
              <DashboardConciliacao resultados={resultados} />
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                Importe o extrato e o razão de uma conta para ver o dashboard.
              </div>
            )}
          </TabsContent>

          <TabsContent value="detalhes" className="space-y-6">
            {temResultados ? (
              <ReconciliationResults resultados={resultados} />
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                Importe o extrato e o razão de uma conta para ver os detalhes.
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
