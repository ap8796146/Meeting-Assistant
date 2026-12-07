export const API_BASE = '/api'

export const MEETINGS_POLL_MS = 5_000   // refresh meetings every 5 s while processing
export const HEALTH_POLL_MS = 15_000    // check backend health every 15 s

export const ASK_TOP_K = 3              // chunks per question (fewer = faster on CPU)

export const ACCEPTED_AUDIO = '.mp3,.m4a,.wav,.ogg,.webm,.mp4'
export const ACCEPTED_AUDIO_LABEL = 'MP3, M4A, WAV, OGG, WEBM or MP4'
