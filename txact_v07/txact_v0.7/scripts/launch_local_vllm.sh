#!/usr/bin/env bash
set -euo pipefail

# TxAct v0.4 local 4x RTX 4090 vLLM launcher (zero-cost draft + strong coder split)
# GPU 0,1 -> DeepSeek-R1-Distill-Qwen-14B (speculative draft branches, prefix cache enabled)
# GPU 2,3 -> Qwen2.5-Coder-32B-Instruct   (local escalation node)

echo "Launching TxAct draft node on GPUs 0,1 (port 8001)..."
CUDA_VISIBLE_DEVICES=0,1 python3 -m vllm.entrypoints.openai.api_server \
  --model deepseek-ai/DeepSeek-R1-Distill-Qwen-14B \
  --tensor-parallel-size 2 \
  --enable-prefix-caching \
  --max-model-len 16384 \
  --port 8001 &

echo "Launching TxAct escalation node on GPUs 2,3 (port 8002)..."
CUDA_VISIBLE_DEVICES=2,3 python3 -m vllm.entrypoints.openai.api_server \
  --model Qwen/Qwen2.5-Coder-32B-Instruct \
  --tensor-parallel-size 2 \
  --enable-prefix-caching \
  --max-model-len 16384 \
  --port 8002 &

wait
