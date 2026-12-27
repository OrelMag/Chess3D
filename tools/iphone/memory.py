"""The memory of every web page in a log of an iPhone, and the pages iOS ended for it.

    uvx pymobiledevice3 syslog live --label --no-debug > run.log    # stop with Ctrl+C
    python tools/iphone/memory.py run.log

The phone is connected by cable and trusts the PC, and Apple Devices is open there. The log is of the whole phone, so
it stays out of the repository. Seconds are counted from the first note WebKit wrote about a page's process.
"""
import re,sys
from datetime import datetime
T=lambda s:datetime.strptime(s[:26],'%Y-%m-%d %H:%M:%S.%f')
runs={};order=[]
for line in open(sys.argv[1],encoding='utf8',errors='replace'):
    if 'WebContent' not in line: continue
    m=re.search(r'WebContent ?\[(\d+)\]:? *(.*?)(?: \[com\.apple|$)',line)
    if not m: continue
    try:t=T(line)
    except ValueError:continue
    p,x=m.groups()
    if p not in runs: runs[p]=[];order.append(p)
    r=runs[p]
    if re.search(r'phys_footprint_mb|MB in \d+ regions|exceeded|javascript_gc_heap_(size|extra)|compressed_mb|internal_mb|relief: Total|Process was using|Memory usage info|^Dirty|at time of',x): r.append((t,x))
for p in order:
    r=runs[p]
    if not r or (r[-1][0]-r[0][0]).total_seconds()<4: continue
    t0=r[0][0];print('\n== pid',p,'first note',t0.time())
    for t,x in r:
        m=re.search(r'MB in',x) and re.search(r': (\d+) MB',x)
        if m and int(m[1])<15: continue
        m=re.search(r'res\+swap = (\d+)/(\d+)',x)
        if m:x=f'pressure relief: {int(m[1])/2**20:.0f} -> {int(m[2])/2**20:.0f} MB'
        m=re.search(r'using (\d+) bytes',x)
        if m:x=f'after page load {int(m[1])/2**20:.0f} MB'
        print(f'{(t-t0).total_seconds():6.1f}',x[:110])
