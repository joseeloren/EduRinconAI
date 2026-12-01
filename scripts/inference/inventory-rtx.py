"""Read-only remote inventory. Writes a new private file; never overwrites evidence."""
import datetime, json, os, platform, shutil, subprocess, sys
out = sys.argv[1]
gpus = []
try:
    rows = subprocess.check_output(['nvidia-smi', '--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits'], timeout=20, stderr=subprocess.DEVNULL, text=True)
    for line in rows.strip().splitlines():
        name, memory, driver = [v.strip() for v in line.split(',')]
        gpus.append({'name': name, 'memoryMiB': int(memory), 'driver': driver})
except (OSError, ValueError, subprocess.SubprocessError):
    pass
data = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'hostname': platform.node(), 'os': platform.system(), 'kernel': platform.release(), 'cpuThreads': os.cpu_count(), 'gpus': gpus, 'gpuError': not bool(gpus), 'freeDiskMiB': shutil.disk_usage(os.path.dirname(os.path.abspath(out))).free // 1048576, 'rtx96GBObserved': any('6000' in g['name'] and g['memoryMiB'] >= 90000 for g in gpus), 'certifiesCapacity': False}
fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, 'w') as stream:
    json.dump(data, stream, indent=2)
print('Inventario privado guardado; GPU operativa:', bool(gpus), '; no acredita capacidad.')
