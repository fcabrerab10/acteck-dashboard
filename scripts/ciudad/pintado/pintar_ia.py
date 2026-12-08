"""Repinta una captura de Google 3D (vista Mini World, 45°/36°) en pixel art cálido con IA local y gratis.
SDXL + ControlNet de bordes (respeta calles/edificios) + LoRA pixel art, corriendo en la Mac (MPS).
Se pinta en cuadros de 1024 con traslape y se funden con bordes suaves para que no haya costuras.

Uso:
  ~/acteck/ia/venv/bin/python scripts/ciudad/pintado/pintar_ia.py entrada.png salida.png [opciones]
  --recorte x,y,w,h   pinta sólo esa parte (para probar)
  --fuerza 0.55       cuánto se aleja de la foto (0 = igual, 1 = inventa)
  --control 0.6       qué tanto respeta los bordes
  --lora 0.8          intensidad del pixel art
  --pixel 2           tamaño del pixel final (1 = sin pixelar)
"""
import argparse, os, time, math, gc
os.environ.setdefault('HF_HOME', os.path.expanduser('~/acteck/ia/hf'))
os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')
import numpy as np, cv2, torch
from PIL import Image, ImageEnhance
from huggingface_hub import hf_hub_download
from diffusers import StableDiffusionXLControlNetImg2ImgPipeline, ControlNetModel, AutoencoderKL

PROMPT = ('pixel art, isometric aerial view of a city in Mexico, detailed video game map, crisp clean pixels, '
          'warm golden afternoon sunlight, soft long shadows, terracotta orange roofs, light grey ribbed warehouse roofs, '
          'cream and white walls with tiny windows, lush round green trees with highlights, dark asphalt streets with white lines, '
          'vibrant saturated colors, cozy, highly detailed')
NEG = ('photo, photorealistic, blurry, noise, grain, jpeg artifacts, haze, fog, washed out, text, watermark, logo, signature, '
       'people, low quality, distorted buildings, melted, smooth gradient, 3d render, dark')

def cargar(lora):
    dt = torch.float16
    cn = ControlNetModel.from_pretrained('diffusers/controlnet-canny-sdxl-1.0-small', variant='fp16', torch_dtype=dt)
    vae = AutoencoderKL.from_pretrained('madebyollin/sdxl-vae-fp16-fix', torch_dtype=dt)
    p = StableDiffusionXLControlNetImg2ImgPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', controlnet=cn, vae=vae, variant='fp16', use_safetensors=True, torch_dtype=dt)
    p.load_lora_weights(hf_hub_download('nerijs/pixel-art-xl', 'pixel-art-xl.safetensors'), adapter_name='pixel')
    p.set_adapters(['pixel'], adapter_weights=[lora])
    # el texto se codifica una vez y los codificadores se tiran para que quepa en 16 GB
    with torch.no_grad():
        pe, npe, ppe, nppe = p.encode_prompt(prompt=PROMPT, negative_prompt=NEG, device='cpu', do_classifier_free_guidance=True)
    emb = dict(prompt_embeds=pe, negative_prompt_embeds=npe, pooled_prompt_embeds=ppe, negative_pooled_prompt_embeds=nppe)
    p.text_encoder = p.text_encoder_2 = None; gc.collect()
    p.to('mps'); p.enable_attention_slicing(); p.vae.enable_tiling()
    p.set_progress_bar_config(disable=True)
    emb = {k: v.to('mps') for k, v in emb.items()}
    return p, emb

def bordes(img):
    g = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2GRAY)
    e = cv2.Canny(cv2.GaussianBlur(g, (3, 3), 0), 60, 150)
    return Image.fromarray(np.stack([e] * 3, -1))

def pixelar(img, k):
    if k <= 1: return img
    w, h = img.size
    return img.resize((w // k, h // k), Image.BOX).resize((w, h), Image.NEAREST)

def ventana(n, solape):
    v = np.ones(n, np.float32)
    if solape: r = np.linspace(0, 1, solape, dtype=np.float32); v[:solape] = r; v[-solape:] = r[::-1]
    return np.outer(v, v)[..., None]

def main():
    a = argparse.ArgumentParser()
    a.add_argument('entrada'); a.add_argument('salida')
    a.add_argument('--recorte'); a.add_argument('--tam', type=int, default=1024); a.add_argument('--solape', type=int, default=160)
    a.add_argument('--fuerza', type=float, default=.55); a.add_argument('--control', type=float, default=.6); a.add_argument('--lora', type=float, default=.8)
    a.add_argument('--pasos', type=int, default=30); a.add_argument('--guia', type=float, default=6.5); a.add_argument('--pixel', type=int, default=2); a.add_argument('--semilla', type=int, default=7)
    a.add_argument('--escala', type=float, default=1); a.add_argument('--color', type=float, default=1.25)
    o = a.parse_args()
    src = Image.open(o.entrada).convert('RGB')
    if o.recorte: x, y, w, h = map(int, o.recorte.split(',')); src = src.crop((x, y, x + w, y + h))
    if o.escala != 1: src = src.resize((round(src.width * o.escala), round(src.height * o.escala)), Image.LANCZOS)
    W, H, T, S = src.width, src.height, o.tam, o.solape
    paso = T - S
    xs = list(range(0, max(1, W - T) + 1, paso)); ys = list(range(0, max(1, H - T) + 1, paso))
    if xs[-1] + T < W: xs.append(W - T)
    if ys[-1] + T < H: ys.append(H - T)
    t0 = time.time(); p, emb = cargar(o.lora); print(f'modelo cargado en {time.time() - t0:.0f}s, {len(xs) * len(ys)} cuadros', flush=True)
    acum = np.zeros((H, W, 3), np.float32); peso = np.zeros((H, W, 1), np.float32); vent = ventana(T, S if len(xs) * len(ys) > 1 else 0) + 1e-4
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            t = time.time(); c = src.crop((x, y, x + T, y + T))
            g = torch.Generator('cpu').manual_seed(o.semilla + j * 100 + i)
            paso_cb = lambda pl, k, ts, kw: (print(f'  paso {k + 1}', flush=True) if k % 5 == 4 else None) or kw
            r = p(**emb, image=c, callback_on_step_end=paso_cb, control_image=bordes(c), strength=o.fuerza, controlnet_conditioning_scale=o.control,
                  num_inference_steps=o.pasos, guidance_scale=o.guia, generator=g).images[0]
            r = ImageEnhance.Contrast(ImageEnhance.Color(r).enhance(o.color)).enhance(1.06)
            r = pixelar(r, o.pixel)
            acum[y:y + T, x:x + T] += np.asarray(r, np.float32) * vent; peso[y:y + T, x:x + T] += vent
            print(f'cuadro {j},{i} en {time.time() - t:.0f}s', flush=True)
            Image.fromarray(np.clip(acum / np.maximum(peso, 1e-4), 0, 255).astype(np.uint8)).save(o.salida)
    out = Image.fromarray(np.clip(acum / np.maximum(peso, 1e-4), 0, 255).astype(np.uint8))
    pixelar(out, o.pixel).save(o.salida); print(f'listo en {(time.time() - t0) / 60:.1f} min -> {o.salida}', flush=True)

if __name__ == '__main__':
    main()
