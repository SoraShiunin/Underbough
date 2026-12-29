"""Bundle the standalone game or the client and Worker for hosting."""
from pathlib import Path
import argparse
import json
import build

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--sites',action='store_true',help='Route the playable page through the custom-domain Worker.')
parser.add_argument('--compile',action='store_true',help='Compile gameplay with Blood first.')
args=parser.parse_args()
root=Path(__file__).resolve().parent
build.build(args.compile)
out=root/'dist'
# The client and Android builds work without a hosting account. Only a
# developer's local, ignored manifest may supply deployment identifiers.
manifest=root/'.openai/hosting.json'
project=json.loads(manifest.read_text(encoding='utf-8')) if manifest.is_file() else {'d1':'DB'}
server=out/'server'
client=out/'client'
server.mkdir(exist_ok=True)
client.mkdir(exist_ok=True)
# Sites can serve a root index before the Worker sees the hostname. Keep
# the one client file inert for hosting and directly playable offline.
offline=client/'index.html'
hosted=client/'underbough.bin'
(out/'index.html').replace(hosted if args.sites else offline)
(offline if args.sites else hosted).unlink(missing_ok=True)
static_file=out/'.openai/hosting.json'
static_file.parent.mkdir(exist_ok=True)
static_file.write_text(json.dumps(project,indent=2)+'\n',encoding='utf-8')
rooms=(root/'worker/rooms.mjs').read_text(encoding='utf-8')
entry=(root/'worker/entry.mjs').read_text(encoding='utf-8').split('\n',1)[1]
(server/'index.js').write_text(rooms+'\n'+entry,encoding='utf-8')
(server/'wrangler.json').write_text(json.dumps({
    'name':'underbough',
    'main':'index.js',
    'compatibility_date':'2026-12-01',
    'assets':{'directory':'../client','binding':'ASSETS','run_worker_first':True}
},indent=2)+'\n')
