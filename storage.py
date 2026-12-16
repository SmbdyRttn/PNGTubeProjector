"""
# PNGTubeProjector/storage.py 
#
# Binary, immutable sprite storage and legacy preference migration.
# 
# Copyright (c) 2026 SmbdyRttn All rights reserved.
# BSD-1-Clause
"""
import base64, hashlib, json, os, re, tempfile
from pathlib import Path

KEYS = {'idle', 'blink', 'talk_a', 'talk_b', 'talk_c', 'talk_a_blink', 'talk_b_blink', 'talk_c_blink', 'action'}
REF = re.compile('/packs/([0-9a-f]{64})/([a-z_]+)\\.png')
PNG = b'\x89PNG\r\n\x1a\n'


# Write and flush a temporary sibling file before replacing the destination atomically.
def atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent)

    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())

        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


class Storage:

    def __init__(self, folder):
        self.folder = Path(folder)
        self.pref = self.folder / 'preferences.json'

    # Accept only known sprite names and content-addressed pack paths.
    def resolve(self, url):
        m = REF.fullmatch(url) if isinstance(url, str) else None

        if not m or m[2] not in KEYS:
            raise ValueError('Invalid sprite reference')
        
        return self.folder / 'packs' / m[1] / (m[2] + '.png')

    # Read the binary sprite at a validated reference.
    def read(self, url):
        return self.resolve(url).read_bytes()

    # Validate complete sprite sets, reuse existing references or hash and store new PNG data.
    def store(self, images):
        if not isinstance(images, dict) or not set(images) <= KEYS:
            raise ValueError('Invalid sprite keys')
        if images and set(images) not in ({'idle', 'blink', 'talk_a', 'talk_a_blink'}, KEYS - {'action'}, KEYS):
            raise ValueError('Incomplete pack')
        if images and all((isinstance(v, str) and REF.fullmatch(v) for v in images.values())):
            ids = set()

            for k, v in images.items():
                m = REF.fullmatch(v)

                ids.add(m[1])

                if m[2] != k or not self.resolve(v).is_file():
                    raise ValueError('Missing sprite')
                
            if len(ids) != 1:
                raise ValueError('Mixed pack')
            
            return dict(images)
        
        decoded = {}

        for k, v in images.items():
            if not isinstance(v, str) or not v.startswith('data:image/png;base64,'):
                raise ValueError('Invalid PNG encoding')
            
            b = base64.b64decode(v.split(',', 1)[1], validate=True)

            if not b.startswith(PNG):
                raise ValueError('Invalid PNG')
            
            decoded[k] = b

        h = hashlib.sha256()

        for k, b in sorted(decoded.items()):
            h.update(k.encode() + b'\x00' + hashlib.sha256(b).digest())

        ident = h.hexdigest()
        result = {}

        for k, b in decoded.items():
            url = f'/packs/{ident}/{k}.png'
            p = self.resolve(url) 

            if not p.exists():
                atomic(p, b)

            elif p.read_bytes() != b:
                raise ValueError('Pack integrity mismatch')
            
            result[k] = url
        return result

    # Validate activity preferences and convert embedded images into stored references.
    def normalize(self, data):
        if not isinstance(data, dict) or not isinstance(data.get('activities'), list) or (not isinstance(data.get('values'), dict)):
            raise ValueError('Invalid preferences')
        
        names = [a['name'] for a in data['activities']]

        if len(set(names)) != len(names) or data.get('active') not in names:
            raise ValueError('Invalid activities')
        
        for a in data['activities']:
            if a.get('pack') is not None:
                a['pack']['images'] = self.store(a['pack']['images'])

        return data

    # Persist normalized preferences atomically.
    def save(self, data):
        atomic(self.pref, json.dumps(self.normalize(data), ensure_ascii=False, indent=2).encode())

    # Back up legacy embedded preferences before converting them to binary pack references.
    def migrate(self):
        if not self.pref.exists():
            return
        raw = self.pref.read_bytes()
        data = json.loads(raw)
        legacy = any((v.startswith('data:') for a in data['activities'] if a.get('pack') for v in a['pack']['images'].values()))

        if legacy:
            backup = self.folder / 'backups' / ('preferences-' + hashlib.sha256(raw).hexdigest() + '.json')

            if not backup.exists():
                atomic(backup, raw)
                
            self.save(data)
        else:
            self.normalize(data)
