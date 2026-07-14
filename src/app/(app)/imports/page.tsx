import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const steps = ["Upload file", "Map columns", "Review rows", "Import"];

export default function ImportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">CSV imports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Import Firstrade or generic holding and transaction files safely.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        {steps.map((step, index) => (
          <div
            key={step}
            className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/50 p-3"
          >
            <span
              className={`grid size-6 place-items-center rounded-full text-[10px] font-semibold ${index === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
            >
              {index + 1}
            </span>
            <span
              className={
                index === 0
                  ? "text-xs font-medium"
                  : "text-xs text-muted-foreground"
              }
            >
              {step}
            </span>
            {index < steps.length - 1 && (
              <ArrowRight className="ml-auto hidden size-3 text-muted-foreground sm:block" />
            )}
          </div>
        ))}
      </div>
      <Card className="max-w-3xl border-0 bg-card/75 shadow-none">
        <CardHeader>
          <CardTitle>Upload a portfolio CSV</CardTitle>
          <CardDescription>
            You&apos;ll preview and validate every row before anything is saved.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex min-h-60 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/30 p-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/5">
            <input type="file" accept=".csv,text/csv" className="sr-only" />
            <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
              <UploadCloud className="size-5" />
            </span>
            <p className="mt-4 text-sm font-medium">
              Drop a CSV here, or choose a file
            </p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
              Holdings and transactions are supported. A SHA-256 file
              fingerprint prevents accidental duplicate imports.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-5">
              <FileSpreadsheet className="size-3.5" />
              Choose CSV
            </Button>
          </label>
          <div className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-primary" />
            Files are validated in a preview before import.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
