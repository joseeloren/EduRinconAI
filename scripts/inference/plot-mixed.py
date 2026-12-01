"""Render only aggregate measurements from a completed mixed-workload validation."""
import json, os, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

with open(sys.argv[1], encoding='utf-8-sig') as source:
    report = json.load(source)
if not report.get('passed') or report['sustained']['observedMs'] < 1800000:
    raise ValueError('Se necesita un sostenido mixto completo y verificado, no un informe parcial.')
if report['sustained']['students'] != 25:
    raise ValueError('El ensayo debe incluir los 25 alumnos ficticios.')

plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 10,
                     'axes.spines.top': False, 'axes.spines.right': False})
fig, axes = plt.subplots(2, 2, figsize=(12.8, 9.6), layout='constrained')
fig.suptitle('Isard · 25 alumnos ficticios · RAG + imagen/OCR + voz\n'
             'Qwen3.5 4B · nomic · Tesseract · Piper CPU', fontsize=17, fontweight='bold')

ax = axes[0, 0]
labels = ['Antes: imagen\ny RAG (25)', 'Antes: voz\ntras RAG (25)',
          f"Después: ciclo\nmixto ({report['sustained']['requests']})"]
success = [report['baseline']['imageCompleted']/25*100,
           report['baseline']['voiceCompleted']/25*100, 100]
ax.bar(labels, success, color='#18836a', label='Completadas')
ax.bar(labels, [100-v for v in success], bottom=success, color='#c74646', label='Rechazadas')
ax.set(ylabel='Solicitudes (%)', ylim=(0, 119), title='Rechazos iniciales y resultado corregido')
ax.legend(loc='upper center', bbox_to_anchor=(.5, 1.02), ncols=2, frameon=False, fontsize=9)
for i, value in enumerate(success):
    ax.text(i, max(4, value/2), f'{value:.0f} %', ha='center', color='white', fontweight='bold')
ax.text(.5, -.26, 'Antes: dos ráfagas diagnósticas distintas.\nDespués: 30 minutos de ciclos completos.',
        transform=ax.transAxes, ha='center', fontsize=9, color='#4b5563')

ax = axes[0, 1]
s = report['sustained']
values = [s['p95TextMs']/1000, s['p95FirstAudioMs']/1000, s['p95TaskMs']/1000]
bars = ax.bar(['Texto\nRAG + OCR', 'Primer WAV\ndesde solicitar voz', 'Ciclo\ncompleto'], values,
              color=['#1d5fa8', '#c97814', '#18836a'])
ax.bar_label(bars, labels=[f'{v:.2f} s'.replace('.', ',') for v in values], padding=4)
ax.set(ylabel='Latencia p95 (s)', ylim=(0, max(values)*1.3), title='Sostenido: respuesta completa de las API')
ax.text(.5, -.26, 'No mide primer token ni reproducción en navegador.\nP95 = 95 % de los casos queda por debajo.',
        transform=ax.transAxes, ha='center', fontsize=9, color='#4b5563')

ax = axes[1, 0]
points = report['queueSeries']
ax.step([p['minutes'] for p in points], [p['ocr'] for p in points], where='post', label='OCR', color='#1d5fa8')
ax.step([p['minutes'] for p in points], [p['voice'] for p in points], where='post', label='Piper', color='#c97814', alpha=.8)
ax.axhline(4, linestyle='--', color='#374151', linewidth=1, label='Límite por servicio')
ax.set(xlabel='Minutos de medición (incluye calentamiento)', ylabel='Procesos simultáneos',
       ylim=(-.2, 5), title='Cupos observados: cuatro OCR y cuatro Piper')
ax.legend(loc='upper center', ncols=3, frameon=False, fontsize=9)
ax.set_yticks(range(6))

ax = axes[1, 1]
ax.axis('off')
t = report['telemetry']
text = (f"CPU del equipo: media {t['cpuMeanPct']:.1f} %, pico {t['cpuMaxPct']:.1f} %\n\n"
        f"RAM disponible mínima: {t['minAvailableMemMiB']/1024:.1f} GiB\n\n"
        f"VRAM máxima del equipo: {t['maxGpuMemMiB']/1024:.1f} GiB\n\n"
        f"Temperatura GPU máxima: {t['maxGpuTemperatureC']:.0f} °C\n\n"
        f"Ciclos completos verificados: {s['requests']}\n"
        f"Errores de texto / voz: {s['textErrors']} / {s['voiceErrors']}")
ax.text(0, .96, 'Recursos del equipo durante la medición', fontsize=12, fontweight='bold', va='top')
ax.text(0, .84, text, fontsize=12, va='top', linespacing=1.25)
ax.text(0, .06, 'Contadores del equipo, no consumo aislado de la aplicación.\n'
        'Captura corta y corpus repetidos; no valida visión nativa,\nPDF simultáneo, otros modelos ni calidad de escucha.',
        va='top', fontsize=9, color='#4b5563')

destination = sys.argv[2]
os.makedirs(os.path.dirname(os.path.abspath(destination)), exist_ok=True)
fig.savefig(destination, dpi=100, format='jpg', facecolor='white', pil_kwargs={'quality': 90})
plt.close(fig)
print('Gráfica agregada guardada; no contiene textos ni identificadores de alumnado real.')
