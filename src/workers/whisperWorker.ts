import { env, pipeline } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let transcriberPromise: Promise<AsrPipeline> | null = null;

async function detectDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = self.navigator as unknown as {
      gpu?: { requestAdapter?: () => Promise<unknown> };
    };
    if (nav?.gpu?.requestAdapter) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // Fall back to wasm
  }
  return 'wasm';
}

async function getTranscriber(): Promise<AsrPipeline> {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const device = await detectDevice();
      const loaded = await pipeline(
        'automatic-speech-recognition',
        'onnx-community/whisper-base',
        {
          dtype: 'q8',
          device,
          progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
            if (info.status === 'progress' && typeof info.progress === 'number') {
              self.postMessage({
                type: 'progress',
                progress: Math.round(info.progress),
                file: info.file
              });
            }
          }
        }
      );
      self.postMessage({ type: 'ready', device });
      return loaded as unknown as AsrPipeline;
    })().catch((err) => {
      transcriberPromise = null;
      throw err;
    });
  }
  return transcriberPromise;
}

self.addEventListener('message', async (event: MessageEvent) => {
  const data = event.data as { type?: string; id?: string; audio?: Float32Array };
  if (!data) return;

  if (data.type === 'preload') {
    try {
      await getTranscriber();
    } catch (err) {
      self.postMessage({
        type: 'error',
        error: err instanceof Error ? err.message : 'Failed to load Whisper model'
      });
    }
    return;
  }

  if (data.type === 'transcribe' && data.audio) {
    try {
      const transcriber = await getTranscriber();
      const result = await transcriber(data.audio, {
        task: 'transcribe',
        return_timestamps: false,
        chunk_length_s: 30,
        stride_length_s: 5
      });

      const text = Array.isArray(result)
        ? result.map((r) => r.text ?? '').join(' ').trim()
        : (result?.text ?? '').trim();

      self.postMessage({
        type: 'result',
        id: data.id,
        text
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        id: data.id,
        error: err instanceof Error ? err.message : 'Transcription failed'
      });
    }
  }
});

