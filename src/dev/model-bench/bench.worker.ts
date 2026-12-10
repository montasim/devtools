/// <reference lib="webworker" />
import {
    AutoModelForCausalLM,
    AutoTokenizer,
    env,
    type PreTrainedModel,
    type PreTrainedTokenizer,
    type Tensor,
} from '@huggingface/transformers';

import { setupRuntime } from '@/features/ai/runtime';

export type BenchIn =
    | { type: 'load'; repo: string; dtype: string; device: 'webgpu' | 'wasm' }
    | {
          type: 'run';
          seq: number;
          messages: { role: string; content: string }[];
          tools: unknown[];
          template: Record<string, unknown>;
          maxNew: number;
      }
    | {
          type: 'count';
          seq: number;
          messages: { role: string; content: string }[];
          tools: unknown[];
          template: Record<string, unknown>;
      };
export type BenchOut =
    | { type: 'progress'; loaded: number; total: number }
    | { type: 'loaded'; ms: number }
    | {
          type: 'reply';
          seq: number;
          text: string;
          promptTokens: number;
          newTokens: number;
          ms: number;
      }
    | { type: 'count'; seq: number; tokens: number }
    | { type: 'error'; seq?: number; message: string };

const post = (m: BenchOut) => self.postMessage(m);
let model: PreTrainedModel;
let tokenizer: PreTrainedTokenizer;

function prompt(data: Extract<BenchIn, { type: 'run' | 'count' }>) {
    return tokenizer.apply_chat_template(data.messages, {
        tools: data.tools as never,
        add_generation_prompt: true,
        return_dict: true,
        ...data.template, // e.g. enable_thinking: false, passed through to the template
    }) as unknown as { input_ids: Tensor; attention_mask: Tensor };
}

self.onmessage = async ({ data }: MessageEvent<BenchIn>) => {
    try {
        if (data.type === 'load') {
            env.allowLocalModels = false;
            // The app's plain SIMD runtime for the CPU; WebGPU needs the default build
            if (data.device === 'wasm') setupRuntime(env);
            const t0 = performance.now();
            [tokenizer, model] = await Promise.all([
                AutoTokenizer.from_pretrained(data.repo),
                AutoModelForCausalLM.from_pretrained(data.repo, {
                    dtype: data.dtype as 'q4f16',
                    device: data.device,
                    progress_callback: (p) => {
                        if (p.status === 'progress_total')
                            post({ type: 'progress', loaded: p.loaded, total: p.total });
                    },
                }),
            ]);
            post({ type: 'loaded', ms: performance.now() - t0 });
        } else if (data.type === 'count') {
            post({ type: 'count', seq: data.seq, tokens: prompt(data).input_ids.dims[1] });
        } else {
            const inputs = prompt(data);
            const promptTokens = inputs.input_ids.dims[1];
            const t0 = performance.now();
            const out = (await model.generate({
                ...inputs,
                max_new_tokens: data.maxNew,
                do_sample: false,
            })) as Tensor;
            const ms = performance.now() - t0;
            const fresh = out.slice(null, [promptTokens, out.dims[1]]);
            const text = tokenizer.batch_decode(fresh, { skip_special_tokens: false })[0];
            post({
                type: 'reply',
                seq: data.seq,
                text,
                promptTokens,
                newTokens: fresh.dims[1],
                ms,
            });
        }
    } catch (e) {
        post({
            type: 'error',
            seq: 'seq' in data ? data.seq : undefined,
            message: e instanceof Error ? e.message : String(e),
        });
    }
};
