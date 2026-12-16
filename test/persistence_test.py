import unittest, tempfile, json, base64, copy
from pathlib import Path
from storage import Storage, PNG


class Tests(unittest.TestCase):

    # Verify migration, idempotence, backup preservation and rejection of invalid references.
    def test_migration(self):
        with tempfile.TemporaryDirectory() as d:
            s = Storage(d)
            images = {k: 'data:image/png;base64,' + base64.b64encode(PNG + k.encode()).decode() for k in ['idle', 'blink', 'talk_a', 'talk_a_blink']}
            p = {'active': 'Chatting', 'values': {}, 'activities': [{'name': 'Chatting', 'settings': {}, 'pack': {'images': images, 'label': 'test'}}]}
            raw = json.dumps(p).encode()
            s.pref.write_bytes(raw)
            s.migrate()
            new = json.loads(s.pref.read_bytes())
            refs = new['activities'][0]['pack']['images']
            self.assertEqual(s.store(images), refs)
            self.assertEqual(s.store(refs), refs)
            self.assertEqual(next((Path(d) / 'backups').glob('*.json')).read_bytes(), raw)
            s.migrate()
            self.assertEqual(json.loads(s.pref.read_bytes()), new)
            bad = copy.deepcopy(new)
            bad['activities'][0]['pack']['images']['idle'] = '/packs/../idle.png'
            with self.assertRaises(ValueError):
                s.save(bad)
            self.assertEqual(json.loads(s.pref.read_bytes()), new)
            for k, v in refs.items():
                self.assertEqual(s.read(v), base64.b64decode(images[k].split(',')[1]))
if __name__ == '__main__':
    unittest.main()
