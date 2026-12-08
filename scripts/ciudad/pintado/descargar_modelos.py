"""Baja (una sola vez) los modelos gratuitos para pintar los mapas con IA en la Mac.
Uso: ~/acteck/ia/venv/bin/python scripts/ciudad/pintado/descargar_modelos.py
Quedan en ~/acteck/ia/hf (fuera del repo)."""
import os
os.environ.setdefault('HF_HOME', os.path.expanduser('~/acteck/ia/hf'))
from huggingface_hub import snapshot_download

MODELOS = [
    # SDXL base, sólo pesos fp16 en safetensors (≈7 GB)
    ('stabilityai/stable-diffusion-xl-base-1.0', ['*.json', '*.txt', 'tokenizer*/*', 'text_encoder/model.fp16.safetensors', 'text_encoder_2/model.fp16.safetensors', 'unet/diffusion_pytorch_model.fp16.safetensors', 'scheduler/*']),
    # VAE que no se rompe en fp16 (≈330 MB)
    ('madebyollin/sdxl-vae-fp16-fix', ['config.json', 'diffusion_pytorch_model.safetensors']),
    # ControlNet de bordes: obliga a respetar calles y edificios (≈2.5 GB)
    ('diffusers/controlnet-canny-sdxl-1.0', ['config.json', 'diffusion_pytorch_model.fp16.safetensors']),
    # Ajuste de estilo pixel art (≈170 MB)
    ('nerijs/pixel-art-xl', ['pixel-art-xl.safetensors']),
]
for repo, patrones in MODELOS:
    print('bajando', repo, flush=True)
    print('  ->', snapshot_download(repo, allow_patterns=patrones), flush=True)
print('listo')
