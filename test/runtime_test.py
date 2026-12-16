import unittest, tempfile, threading, json, base64, urllib.request, urllib.error, zipfile, subprocess
from pathlib import Path
import server
from storage import Storage


class Runtime(unittest.TestCase):

    # Exercise the HTTP API using temporary storage and the supplied real sprite fixtures.
    def test_http(self):
        with tempfile.TemporaryDirectory() as d:
            original = server.storage
            server.storage = Storage(d)
            h = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
            t = threading.Thread(target=h.serve_forever, daemon=True)
            t.start()

            # Send a local HTTP request and return its response body.
            def req(path, data=None):
                with urllib.request.urlopen('http://127.0.0.1:' + str(h.server_port) + path, None if data is None else json.dumps(data).encode()) as r:
                    return r.read()
            try:
                prefs = json.loads(original.pref.read_bytes())
                legacy = json.loads(json.dumps(prefs))
                count = 0
                for a in legacy['activities']:
                    if a['pack']:
                        for k, v in a['pack']['images'].items():
                            a['pack']['images'][k] = 'data:image/png;base64,' + base64.b64encode(original.read(v)).decode()
                            count += 1
                raw = json.dumps(legacy).encode()
                server.storage.pref.write_bytes(raw)
                server.storage.migrate()
                self.assertEqual(json.loads(req('/preferences')), prefs)
                self.assertEqual(next((Path(d) / 'backups').glob('*.json')).read_bytes(), raw)
                print('Migrated', count, 'actual sprites')
                packs = [a['pack']['images'] for a in prefs['activities'] if a['pack']]
                for pack in packs:
                    rev = json.loads(req('/pack', pack))['revision']
                    state = json.loads(req('/state'))
                    self.assertEqual(state['revision'], rev)
                    self.assertEqual(state['images'], pack)
                    for k, v in pack.items():
                        self.assertEqual(req(v), original.read(v))
                        req('/state', {'key': k})
                        self.assertEqual(json.loads(req('/state'))['key'], k)
                req('/pack', {})
                self.assertEqual(json.loads(req('/state'))['keys'], [])
                req('/preferences', prefs)
                self.assertEqual(json.loads(req('/preferences')), prefs)
                bad = dict(prefs, active='invalid')
                with self.assertRaises(urllib.error.HTTPError):
                    req('/preferences', bad)
                self.assertEqual(json.loads(req('/preferences')), prefs)
                for path in ['/control', '/output', '/control/script.js', '/output/script.js', '/control/styles.css', '/output/styles.css']:
                    self.assertTrue(req(path))
            finally:
                h.shutdown()
                h.server_close()
                server.storage = original
if __name__ == '__main__':
    unittest.main()
