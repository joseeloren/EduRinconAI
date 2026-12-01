"""Aggregate-only illustration. Never reads or plots student text or identifiers."""
import csv, datetime, json, math, os, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

report_path, telemetry_path, output = sys.argv[1:4]
with open(report_path, encoding='utf-8-sig') as stream:
    report = json.load(stream)
if not report.get('completed') or report.get('sustainedObservedMs', 0) < 1800000:
    raise ValueError('No se ilustra como completo un ensayo parcial.')
bursts = [p for p in report['phases'] if p['phase'] == 'burst']
samples = [s for s in report['samples'] if s['phase'] == 'sustained-30m']
rounds = [samples[i:i+25] for i in range(0, len(samples), 25)]
if any(len(r) != 25 for r in rounds):
    raise ValueError('Ronda incompleta.')
p95 = [sorted(s['endToEndMs'] for s in r)[math.ceil(len(r)*.95)-1]/1000 for r in rounds]
times, memory = [], []
with open(telemetry_path, encoding='utf-8-sig') as stream:
    for row in csv.reader(stream):
        if len(row) != 6:
            continue
        try:
            times.append(datetime.datetime.strptime(row[0].strip(), '%Y/%m/%d %H:%M:%S.%f'))
            memory.append(float(row[2])/1024)
        except ValueError:
            continue
if not times:
    raise ValueError('Sin telemetría válida.')
minutes = [(t-times[0]).total_seconds()/60 for t in times]
plt.rcParams.update({'font.size': 11, 'axes.spines.top': False, 'axes.spines.right': False})
fig, axes = plt.subplots(3, 1, figsize=(12.8, 9.6), layout='constrained')
fig.suptitle('RTX PRO 6000 · Qwen3.5 4B Q4_K_M\nEnsayo con alumnos ficticios: texto y RAG, hasta 256 tokens de salida', fontsize=16, fontweight='bold')
ax = axes[0]
bars = ax.bar([str(p['users']) for p in bursts], [p['p95Ms']/1000 for p in bursts], color='#1d5fa8', width=.65)
ax.bar_label(bars, fmt='%.2f s', padding=3)
ax.set(xlabel='Alumnos en cada ráfaga', ylabel='Latencia p95 (s)', title='Ráfagas: respuesta completa, incluida la cola')
ax.set_ylim(0, max(p['p95Ms']/1000 for p in bursts)*1.3)
ax = axes[1]
ax.plot(range(1, len(p95)+1), p95, color='#117569', lw=1.1)
ax.set(xlabel='Ronda de 25 alumnos simultáneos', ylabel='Latencia p95 (s)', title=f'Sostenido: {report["sustainedObservedMs"]/60000:.2f} minutos · {len(samples):,} solicitudes'.replace(',', ' '))
ax.set_ylim(bottom=0)
ax.grid(alpha=.18)
ax = axes[2]
ax.plot(minutes, memory, color='#865a24', lw=1)
ax.set(xlabel='Minutos desde el inicio de la telemetría GPU', ylabel='VRAM usada (GiB)', title=f'GPU completa: pico observado {max(memory):.2f} GiB; no es una estimación de capacidad')
ax.set_ylim(0, max(memory)*1.3)
ax.grid(alpha=.18)
os.makedirs(os.path.dirname(os.path.abspath(output)), exist_ok=True)
fig.savefig(output, dpi=100, format='jpeg', pil_kwargs={'quality': 92})
print('Ilustración agregada guardada; no representa una garantía de servicio.')
