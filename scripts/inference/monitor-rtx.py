"""Private Linux CPU/RAM/network counters; no processes, prompts or user identities."""
import datetime, json, os, sys, time
output, stop = sys.argv[1:3]
def cpu():
    with open('/proc/stat') as stream:
        ticks = list(map(int, stream.readline().split()[1:9]))
    return sum(ticks), ticks[3]+ticks[4]
previous = cpu()
fd = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, 'w', buffering=1) as out:
    while not os.path.exists(stop):
        time.sleep(1)
        current = cpu()
        total, idle = current[0]-previous[0], current[1]-previous[1]
        previous = current
        with open('/proc/meminfo') as stream:
            memory = {line.split(':')[0]: int(line.split()[1]) for line in stream}
        with open('/proc/net/dev') as stream:
            interfaces = {}
            for line in stream:
                if ':' in line:
                    name, values = line.split(':'); values = values.split()
                    if name.strip() != 'lo':
                        interfaces[name.strip()] = {'rxBytes': int(values[0]), 'txBytes': int(values[8])}
        row = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'cpuBusyPct': 100*(total-idle)/total if total else None, 'availableMemMiB': memory['MemAvailable']/1024, 'totalMemMiB': memory['MemTotal']/1024, 'load1': os.getloadavg()[0], 'interfaces': interfaces}
        out.write(json.dumps(row)+'\n')
print('Telemetría privada de host finalizada.')
