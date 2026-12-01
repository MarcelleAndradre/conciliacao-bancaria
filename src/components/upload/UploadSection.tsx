import { useState } from "react";
import { FileUploadZone } from "./FileUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, RefreshCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { lerArquivo, processarConta, type ResultadoConciliacao } from "@/lib/conciliacao";

interface UploadSectionProps {
  onProcessed: (resultado: ResultadoConciliacao) => void;
}

const FORMATOS = ".csv,.xlsx,.xls";

export function UploadSection({ onProcessed }: UploadSectionProps) {
  const [conta, setConta] = useState("");
  const [extratoFile, setExtratoFile] = useState<File | null>(null);
  const [razaoFile, setRazaoFile] = useState<File | null>(null);
  const [inverterSinal, setInverterSinal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  const limpar = () => {
    setConta("");
    setExtratoFile(null);
    setRazaoFile(null);
  };

  const handleProcess = async () => {
    const contaLimpa = conta.trim();
    if (!contaLimpa) {
      toast({
        title: "Informe a conta",
        description: "Digite o número da conta, por exemplo 2354.",
        variant: "destructive",
      });
      return;
    }
    if (!extratoFile || !razaoFile) {
      toast({
        title: "Arquivos faltando",
        description: "Selecione o extrato e o razão desta conta.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const [extrato, razao] = await Promise.all([
        lerArquivo(extratoFile, "extrato"),
        lerArquivo(razaoFile, "razão"),
      ]);
      const resultado = processarConta(contaLimpa, extrato, razao, { inverterSinalRazao: inverterSinal });
      const naoConc = resultado.resumo.qtdNaoExtrato + resultado.resumo.qtdNaoRazao;

      toast({
        title: `Conta ${contaLimpa} conciliada`,
        description: `${resultado.resumo.qtdConciliados} conciliados, ${naoConc} não conciliados.`,
      });
      onProcessed(resultado);
      limpar();
    } catch (error) {
      toast({
        title: "Erro ao processar arquivos",
        description: error instanceof Error ? error.message : "Verifique se os arquivos estão no formato correto.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Conciliação bancária: extrato x razão</CardTitle>
        <CardDescription>
          Informe a conta, envie o extrato e o razão dela e processe. Depois você pode conciliar outra conta.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="max-w-xs space-y-2">
          <Label htmlFor="conta">Número da conta</Label>
          <Input
            id="conta"
            placeholder="Ex.: 2354"
            value={conta}
            onChange={(e) => setConta(e.target.value)}
            inputMode="numeric"
          />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <FileUploadZone
            title="Extrato bancário"
            description="Extrato da conta (CSV ou Excel)"
            acceptedTypes={FORMATOS}
            onFileSelect={setExtratoFile}
            uploadedFile={extratoFile}
            onClearFile={() => setExtratoFile(null)}
          />

          <FileUploadZone
            title="Razão contábil"
            description="Razão da mesma conta (CSV ou Excel)"
            acceptedTypes={FORMATOS}
            onFileSelect={setRazaoFile}
            uploadedFile={razaoFile}
            onClearFile={() => setRazaoFile(null)}
          />
        </div>

        <div className="flex items-center gap-2">
          <Checkbox
            id="inverter"
            checked={inverterSinal}
            onCheckedChange={(v) => setInverterSinal(v === true)}
          />
          <Label htmlFor="inverter" className="text-sm font-normal">
            Inverter o sinal dos valores do razão (use se o razão registra débito e crédito ao contrário do extrato)
          </Label>
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <Button variant="outline" onClick={limpar} disabled={!conta && !extratoFile && !razaoFile}>
            <RefreshCcw className="mr-2 h-4 w-4" />
            Limpar
          </Button>

          <Button onClick={handleProcess} disabled={isProcessing} size="lg">
            {isProcessing ? "Processando..." : "Conciliar conta"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>

        <div className="bg-muted/50 border border-border rounded-lg p-4">
          <p className="text-sm font-medium mb-2">Regras de conciliação:</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• <strong>Valor:</strong> deve bater exatamente, até o centavo</li>
            <li>• <strong>Data:</strong> aceita diferença de até 2 dias entre extrato e razão</li>
            <li>• <strong>Descrição:</strong> só serve para escolher entre candidatos de mesmo valor e data próxima</li>
            <li>• <strong>Colunas:</strong> Data (ou Dt. Movimento), Descrição (ou Histórico) e Valor</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
