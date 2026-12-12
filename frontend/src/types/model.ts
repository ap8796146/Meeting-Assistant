// ---------- Model dashboard (/api/model…) ----------

export interface ModelDescription {
  name: string
  error?: string
  parent_model?: string | null
  family?: string
  format?: string
  parameter_size?: string
  parameter_count?: number
  quantization?: string
  base_model?: string
  license?: string
  max_context?: number
  embedding_length?: number
  layers?: number
  attention_heads?: number
  capabilities?: string[]
  parameters?: Record<string, string>
  system_prompt?: string | null
  modified_at?: string
}

export interface LoadedModel {
  name: string
  size_bytes: number
  vram_bytes: number
  context_length: number
  expires_at: string
  processor: 'CPU' | 'GPU'
}

export interface WhisperSettings {
  model_path: string
  found: boolean
  device: string
  compute_type: string
  beam_size: number
  vad_filter: boolean
}

export interface ModelInfo {
  ollama_url: string
  reachable: boolean
  version: string | null
  llm: ModelDescription | null
  embed: ModelDescription | null
  loaded: LoadedModel[]
  settings: Record<string, string | number>
  whisper: WhisperSettings
}

export interface LlmCall {
  at: string
  kind: string
  model: string
  prompt_tokens: number | null
  output_tokens: number | null
  seconds: number
  output_tps: number | null
  total_tps: number | null
}

export interface CallSummary {
  count: number
  avg_seconds: number | null
  max_seconds: number | null
  prompt_tokens: number
  output_tokens: number
  avg_total_tps: number | null
}

export interface Benchmark {
  at: string
  model: string
  load_seconds: number
  prompt_tokens: number
  prompt_seconds: number
  prompt_tps: number | null
  output_tokens: number
  output_seconds: number
  output_tps: number | null
  total_seconds: number
  text: string
}

export interface ModelStats {
  summary: CallSummary
  by_kind: Record<string, CallSummary>
  calls: LlmCall[]
  last_benchmark: Benchmark | null
}
