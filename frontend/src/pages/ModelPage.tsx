import { Activity, Clock, Cpu, Gauge, RefreshCw, Zap } from 'lucide-react'
import { BenchmarkPanel } from '@/components/model/BenchmarkPanel'
import { CallsTable } from '@/components/model/CallsTable'
import { InfoList } from '@/components/model/InfoList'
import type { InfoRow } from '@/components/model/InfoList'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { Spinner } from '@/components/ui/Spinner'
import { StatCard } from '@/components/ui/StatCard'
import { ASK_TOP_K } from '@/constants/config'
import { CALL_KIND_LABELS } from '@/constants/model'
import { useModelDashboard } from '@/hooks/useModelDashboard'
import type { ModelDescription } from '@/types/model'
import { formatBytes, formatDateTime } from '@/utils/format'

function modelRows(model: ModelDescription | null): InfoRow[] {
  if (!model) return []
  if (model.error) return [{ label: 'Error', value: model.error }]
  return [
    { label: 'Name', value: model.name },
    { label: 'Built from', value: model.parent_model },
    { label: 'Base model', value: model.base_model },
    { label: 'Family', value: model.family },
    { label: 'Size', value: model.parameter_size },
    { label: 'Parameters', value: model.parameter_count?.toLocaleString('en-IN') },
    { label: 'Quantization', value: model.quantization },
    { label: 'Format', value: model.format },
    { label: 'Max context (model)', value: model.max_context?.toLocaleString('en-IN') },
    { label: 'Embedding size', value: model.embedding_length?.toLocaleString('en-IN') },
    { label: 'Layers', value: model.layers },
    { label: 'Attention heads', value: model.attention_heads },
    { label: 'Capabilities', value: model.capabilities?.join(', ') },
    { label: 'License', value: model.license },
    { label: 'Last changed', value: model.modified_at ? formatDateTime(model.modified_at) : null },
  ]
}

export function ModelPage() {
  const { info, stats, error, benchmarking, benchmark, refresh, runBenchmark } = useModelDashboard()
  const summary = stats?.summary
  const llmParameters = Object.entries(info?.llm?.parameters ?? {})

  return (
    <>
      <PageHeader
        title="Model"
        description="How the local AI is configured and how fast it runs on this machine."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void refresh()}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => void runBenchmark()} disabled={benchmarking}>
              {benchmarking ? <Spinner /> : <Zap className="h-4 w-4" />}
              {benchmarking ? 'Testing…' : 'Run speed test'}
            </Button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}
      {info && !info.reachable && (
        <ErrorBanner message={`Ollama is not reachable at ${info.ollama_url}. Start it, then click Refresh.`} />
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Writing speed"
          value={benchmark?.output_tps != null ? `${benchmark.output_tps} tok/s` : '—'}
          icon={Gauge}
        />
        <StatCard
          label="Reading speed"
          value={benchmark?.prompt_tps != null ? `${benchmark.prompt_tps} tok/s` : '—'}
          icon={Activity}
          tone="emerald"
        />
        <StatCard
          label="Avg time per AI call"
          value={summary?.avg_seconds != null ? `${summary.avg_seconds}s` : '—'}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Tokens since restart"
          value={summary ? (summary.prompt_tokens + summary.output_tokens).toLocaleString('en-IN') : '—'}
          icon={Cpu}
        />
      </div>

      <Card title="Speed test" description="One short answer with exact timings reported by Ollama.">
        <BenchmarkPanel benchmark={benchmark} />
      </Card>

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Card title="Language model" description="Writes answers, summaries, tasks and document edits.">
          <InfoList rows={modelRows(info?.llm ?? null)} />
        </Card>
        <Card title="Embedding model" description="Turns text into vectors for search.">
          <InfoList rows={modelRows(info?.embed ?? null)} />
        </Card>

        <Card title="Model settings" description="From the model's Modelfile (Ollama).">
          <InfoList rows={llmParameters.map(([label, value]) => ({ label, value }))} />
          {info?.llm?.system_prompt && (
            <>
              <p className="mt-4 mb-1 text-xs font-medium tracking-wide text-slate-500 uppercase">System prompt</p>
              <p className="rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
                {info.llm.system_prompt}
              </p>
            </>
          )}
        </Card>
        <Card title="Loaded in memory" description="Models Ollama has in RAM right now (they unload when idle).">
          {info?.loaded.length ? (
            <div className="space-y-4">
              {info.loaded.map((m) => (
                <InfoList
                  key={m.name}
                  rows={[
                    { label: 'Model', value: m.name },
                    { label: 'Memory', value: formatBytes(m.size_bytes) },
                    { label: 'Runs on', value: m.vram_bytes ? `GPU (${formatBytes(m.vram_bytes)})` : 'CPU' },
                    { label: 'Context in use', value: m.context_length.toLocaleString('en-IN') },
                    { label: 'Unloads at', value: formatDateTime(m.expires_at) },
                  ]}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No model is loaded. The next question loads it (slower first answer).</p>
          )}
        </Card>

        <Card title="App settings" description="How the backend uses the models.">
          <InfoList
            rows={[
              { label: 'Ollama', value: info ? `${info.ollama_url} (v${info.version ?? '?'})` : null },
              ...Object.entries(info?.settings ?? {}).map(([label, value]) => ({ label, value: String(value) })),
              { label: 'Chunks per search question', value: ASK_TOP_K },
            ]}
          />
        </Card>
        <Card title="Speech to text (Whisper)" description="Transcribes uploaded recordings.">
          {info && (
            <InfoList
              rows={[
                { label: 'Model folder', value: info.whisper.model_path },
                { label: 'Found', value: info.whisper.found ? 'Yes' : 'No — transcription will fail' },
                { label: 'Device', value: info.whisper.device.toUpperCase() },
                { label: 'Compute type', value: info.whisper.compute_type },
                { label: 'Beam size', value: info.whisper.beam_size },
                { label: 'Skip silence (VAD)', value: info.whisper.vad_filter ? 'On' : 'Off' },
              ]}
            />
          )}
        </Card>
      </div>

      <Card title="By type of call" description="Since the backend last started.">
        {stats && Object.keys(stats.by_kind).length > 0 ? (
          <InfoList
            rows={Object.entries(stats.by_kind).map(([kind, s]) => ({
              label: CALL_KIND_LABELS[kind] ?? kind,
              value: `${s.count} ${s.count === 1 ? 'call' : 'calls'} · avg ${s.avg_seconds}s · max ${s.max_seconds}s${
                s.avg_total_tps != null ? ` · ${s.avg_total_tps} tok/s` : ''
              } · ${(s.prompt_tokens + s.output_tokens).toLocaleString('en-IN')} tokens`,
            }))}
          />
        ) : (
          <p className="text-sm text-slate-500">No AI calls yet since the backend started.</p>
        )}
      </Card>

      <Card
        title="Recent AI calls"
        description="Last 50 calls. Tok/s = (prompt + output tokens) ÷ time; long prompts make calls slow because reading is the main cost on CPU."
      >
        <CallsTable calls={stats?.calls ?? []} />
      </Card>
    </>
  )
}
