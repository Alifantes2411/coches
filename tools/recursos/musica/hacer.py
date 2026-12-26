# Hace las canciones: python hacer.py <carpeta> [id…]. Necesita fluidsynth, la fuente FluidR3 y las voces de piper es_ES-davefx y es_MX-ald (ver LEEME.md).
import sys, os, json, subprocess, re, time
import estudio, letras
sal = sys.argv[1]; ids = sys.argv[2:]; os.makedirs(sal, exist_ok=True)
for c in letras.C:
    if ids and c['id'] not in ids: continue
    t = time.time(); w = f"{sal}/{c['id']}.wav"; estudio.produce(c, f"{sal}/{c['id']}-voz.wav", 'voz') if os.environ.get('SOLO_VOZ') else None
    secc, dur = estudio.produce(c, w); m = subprocess.run(['ffmpeg', '-hide_banner', '-i', w, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    af = f"loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}"
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', w, '-af', af, '-ar', '48000', '-c:a', 'libopus', '-b:a', '96k', '-map_metadata', '-1', '-metadata', f"title={c['name']}", '-metadata', 'artist=The Last Tenth', f"{sal}/{c['id']}.ogg"], check=True)
    print(c['id'], f'{dur:.0f}s', 'I', j['input_i'], 'TP', j['input_tp'], 'LRA', j['input_lra'], f'({time.time() - t:.0f}s)', ' '.join(f'{s}@{int(q)}' for s, q in secc), flush=True)
