"""Puts a folder of files into the R2 bucket, 24 at a time: python3 tools/r2-put.py <folder> <where in the bucket>. Needs boto3 and CLOUDFLARE_API_TOKEN: R2's
S3 door takes an API token's number as the key and the SHA-256 of the token as the secret. It stops before the bucket holds more than LIMIT, so that it can never cost
anything (owner: nothing may cost money; R2 is free to 10 GB)."""
import hashlib, json, mimetypes, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import boto3
from botocore.config import Config
LIMIT, token = 8.5e9, os.environ['CLOUDFLARE_API_TOKEN'].strip(); folder, to = sys.argv[1].rstrip('/'), sys.argv[2].strip('/')
ask = lambda p: json.load(urllib.request.urlopen(urllib.request.Request('https://api.cloudflare.com/client/v4/' + p, headers={'authorization': f'Bearer {token}'}), timeout=30))['result']
account = ask('accounts')[0]['id']
try: key = ask('user/tokens/verify')['id']
except Exception: key = ask(f'accounts/{account}/tokens/verify')['id']
for hidden in (account, key, hashlib.sha256(token.encode()).hexdigest()): print(f'::add-mask::{hidden}', flush=True)      # the logs are public
s3 = boto3.client('s3', endpoint_url=f'https://{account}.r2.cloudflarestorage.com', aws_access_key_id=key, aws_secret_access_key=hashlib.sha256(token.encode()).hexdigest(), region_name='auto', config=Config(max_pool_connections=30, retries={'max_attempts': 8, 'mode': 'adaptive'}, request_checksum_calculation='when_required', response_checksum_validation='when_required'))
there, count = 0, 0
for page in s3.get_paginator('list_objects_v2').paginate(Bucket='skystalker-data'): there += sum(o['Size'] for o in page.get('Contents', [])); count += page.get('KeyCount', 0)
files = [os.path.join(d, f) for d, _, l in os.walk(folder) for f in l]; new = sum(os.path.getsize(f) for f in files); print(f'the bucket holds {there / 1e9:.2f} GB in {count} files; {new / 1e9:.3f} GB in {len(files)} files to come')
if there + new > LIMIT: raise SystemExit('stopped: this would be more than the bucket may hold')
def put(f): name = os.path.relpath(f, folder); s3.upload_file(f, 'skystalker-data', f'{to}/{name}', ExtraArgs={'ContentType': {'.avif': 'image/avif', '.json': 'application/json'}.get(os.path.splitext(f)[1], 'application/octet-stream'), 'CacheControl': 'public, max-age=31536000, immutable'})
with ThreadPoolExecutor(24) as pool: list(pool.map(put, files))
print('put', len(files), 'files')
