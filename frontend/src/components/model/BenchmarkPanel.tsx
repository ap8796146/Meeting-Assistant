import type { Benchmark } from '@/types/model'
import { formatDateTime } from '@/utils/format'
import { InfoList } from './InfoList'

// Result of the speed test (exact timings from Ollama)
export function BenchmarkPanel({ benchmark }: { benchmark: Benchmark | null }) {
  if (!benchmark) {
    return (
      <p className="text-sm text-slate-500">
        Click <strong>Run speed test</strong> to measure how fast the model reads a prompt and writes an answer (about
        30–60 s on CPU).
      </p>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <InfoList
        rows={[
          { label: 'Writing speed (output)', value: `${benchmark.output_tps ?? '—'} tokens/s` },
          { label: 'Reading speed (prompt)', value: `${benchmark.prompt_tps ?? '—'} tokens/s` },
          { label: 'Output', value: `${benchmark.output_tokens} tokens in ${benchmark.output_seconds}s` },
          { label: 'Prompt', value: `${benchmark.prompt_tokens} tokens in ${benchmark.prompt_seconds}s` },
          { label: 'Model load time', value: `${benchmark.load_seconds}s` },
          { label: 'Total', value: `${benchmark.total_seconds}s` },
          { label: 'Measured', value: formatDateTime(benchmark.at) },
        ]}
      />
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Test answer</p>
        <p className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">{benchmark.text}</p>
        <p className="mt-2 text-xs text-slate-500">
          A 3,000-token transcript at {benchmark.prompt_tps ?? '—'} tokens/s takes about{' '}
          {benchmark.prompt_tps ? Math.round(3000 / benchmark.prompt_tps) : '—'}s just to read — that is why
          whole-meeting answers are slower than search answers.
        </p>
      </div>
    </div>
  )
}
