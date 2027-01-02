"""Takes a test set of map pieces out of the R2 bucket, once nothing reads it: python3 tools/r2-clear.py maps/<name>-test/<number>. Nothing else can be named. Needs boto3 and
CLOUDFLARE_API_TOKEN, as tools/r2-put.py. maps/mars-test/2 and 3 are in use (docs/BRAINSTORM.md) and are refused."""
import hashlib, json, os, re, sys, urllib.request
import boto3
what, token = sys.argv[1].strip('/'), os.environ['CLOUDFLARE_API_TOKEN'].strip(); assert re.fullmatch(r'maps/[a-z]+-test/\d+', what) and what not in ('maps/mars-test/2', 'maps/mars-test/3'), what
ask = lambda p: json.load(urllib.request.urlopen(urllib.request.Request('https://api.cloudflare.com/client/v4/' + p, headers={'authorization': f'Bearer {token}'}), timeout=30))['result']
account = ask('accounts')[0]['id']
try: key = ask('user/tokens/verify')['id']
except Exception: key = ask(f'accounts/{account}/tokens/verify')['id']
secret = hashlib.sha256(token.encode()).hexdigest()
for hidden in (account, key, secret): print(f'::add-mask::{hidden}', flush=True)      # the logs are public
s3 = boto3.client('s3', endpoint_url=f'https://{account}.r2.cloudflarestorage.com', aws_access_key_id=key, aws_secret_access_key=secret, region_name='auto'); n = size = 0
for page in s3.get_paginator('list_objects_v2').paginate(Bucket='skystalker-data', Prefix=what + '/'):
    l = page.get('Contents', [])
    if l: r = s3.delete_objects(Bucket='skystalker-data', Delete={'Objects': [{'Key': o['Key']} for o in l], 'Quiet': True}); assert not r.get('Errors'), r['Errors'][:3]; n += len(l); size += sum(o['Size'] for o in l)
print(f'taken out: {n} files, {size / 1e9:.2f} GB')
