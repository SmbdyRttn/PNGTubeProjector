"""
# PNGTubeProjector/server.py 
#
# Server for Control/Output Management and Logging
#
# Copyright (c) 2026 SmbdyRttn All rights reserved.
# BSD-1-Clause
"""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
import json, threading, base64, os, uuid
from PNGTubeProjector.storage import Storage
#from storage import Storage
import logging

# Configure the timestamped console logger and custom HTTP severity.
def configure_logger(file:str=None):
    if not file:
        logging.basicConfig(level=logging.INFO, format='[%(asctime)s] [%(levelname)-5s] %(message)s', datefmt='%Y-%m-%d %H:%M:%S')
    else:
        logging.basicConfig(level=logging.INFO, format='[%(asctime)s] [%(levelname)-5s] %(message)s', datefmt='%Y-%m-%d %H:%M:%S', filename=file)

    logging.addLevelName(25, 'HTTP')

logger   = logging.getLogger(__name__)

# A new epoch identifies each server process; revision identifies the published pack.
EPOCH    = uuid.uuid4().hex
ROOT     = Path(__file__).resolve().parent
storage  = Storage(ROOT / 'data')
lock     = threading.Lock()
pack     = {}
refs     = {}
key      = ''
revision = 0

# Decode the existing Base64 JSON configuration without changing its on-disk format.
with (ROOT / 'data' / 'server.b64').open('rb') as src:
    cfg = json.loads(base64.b64decode(src.read(), validate=True).decode('utf-8'))


class Handler(BaseHTTPRequestHandler):

    # Send a complete HTTP response; disable caching for mutable state and routes.
    def reply(self, data, mime='application/json', status=200):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    # Resolve configured pages, binary packs, preferences and the current projection snapshot.
    def do_GET(self):
        path = self.path.split('?', 1)[0]
        routes = {}

        for name in ('control', 'output'):
            page = ROOT / cfg['sources'][name]
            routes['/' + name] = (page, 'text/html; charset=utf-8')
            routes['/' + name + '/'] = (page, 'text/html; charset=utf-8')
            routes['/' + name + '/script.js'] = (page.parent / 'script.js', 'text/javascript; charset=utf-8')
            routes['/' + name + '/styles.css'] = (page.parent / 'styles.css', 'text/css; charset=utf-8')

        routes['/'] = routes['/control']

        if path in routes:
            file, mime = routes[path]

            try:
                data = file.read_bytes()

            except OSError:
                self.reply(b'Not found', 'text/plain', 404)
                return
            
            self.reply(data, mime)
            return
        
        if path.startswith('/packs/'):
            try:
                data = storage.read(path)

            except (ValueError, OSError):
                self.reply(b'Not found', 'text/plain', 404)
                return
            
            self.reply(data, 'image/png')
            return
        
        if self.path == '/preferences':
            with lock:
                f = storage.pref
                self.reply(f.read_bytes() if f.exists() else b'null')
                return
            
        with lock:
            if self.path == '/state':
                self.reply(json.dumps({'epoch': EPOCH, 'key': key, 'revision': revision, 'keys': list(pack), 'images': refs}).encode())
                return
            
            if self.path.startswith('/sprite/'):
                name = self.path.split('/')[-1].split('?')[0]
                data = pack.get(name)

                if data:
                    self.reply(data, 'image/png')
                    return
                
        self.reply(b'Not found', 'text/plain', 404)

    # Validate origin and request size, then serialize changes under the shared lock.
    def do_POST(self):
        global pack, refs, key, revision

        if self.headers.get('Origin') not in (None, f"http://{cfg['ip']}:{cfg['port']}", f"http://{cfg['host']}:{cfg['port']}"):
            self.reply(b'{}', status=403)
            return
        
        try:
            n = int(self.headers['Content-Length'])
            if not 0 <= n <= 360 * 1024 * 1024:
                raise ValueError('Request size')
            
            data = json.loads(self.rfile.read(n))
            with lock:
                if self.path == '/preferences':
                    storage.save(data)

                elif self.path == '/shutdown':
                    if self.headers.get('Origin') not in (f"http://{cfg['ip']}:{cfg['port']}", f"http://{cfg['host']}:{cfg['port']}"):
                        self.reply(b'{}', status=403)
                        return
                    
                    logger.info('Shutdown requested from Controller')
                    self.reply(b'{}')
                    threading.Thread(target=self.server.shutdown,daemon=True).start()
                    return

                elif self.path == '/store-pack':
                    self.reply(json.dumps(storage.store(data)).encode())
                    return
                
                elif self.path == '/pack':
                    next_refs = storage.store(data)
                    next_pack = {k: storage.read(v) for k, v in next_refs.items()}
                    refs      = next_refs
                    pack      = next_pack
                    key       = 'idle' if 'idle' in pack else ''
                    revision += 1
                    self.reply(json.dumps({'revision': revision}).encode())
                    return
                
                elif self.path == '/state':
                    key = data['key'] if data['key'] in pack else '' 

                else:
                    raise ValueError('route')
                
            self.reply(b'{}')

        except Exception as e:
            logger.exception('POST req;uest failed: %s', self.path)
            self.reply(b'{}', status=400)

    # Suppress successful state polling and classify remaining HTTP responses by severity.
    def log_request(self, code='-', size='-'):
        status = int(code) if str(code).isdigit() else 0

        if self.path.split('?', 1)[0] == '/state' and 200 <= status < 300:
            return
        
        logger.log(logging.ERROR if status >= 500 else logging.WARNING if status >= 400 else 25, '%s | %s %s | %s', self.client_address[0], self.command, self.path, code)

    # Route HTTP server diagnostics through the application logger.
    def log_message(self, fmt, *args):
        logger.info('%s | %s', self.client_address[0], fmt % args)


# Migrate stored preferences before binding the server; close the socket on shutdown.
def start():
    storage.migrate()
    server = ThreadingHTTPServer((cfg['ip'], cfg['port']), Handler)

    try:
        logger.info('PNGTube Projector (c) 2026 SmbdyRttn, All Rights Reserved; See BSD-1 Clause')
        logger.info('Server is Live; Listening on %s:%s', cfg['ip'], cfg['port'])
        logger.info('Controller: http://%s:%s/control', cfg['ip'], cfg['port'])
        logger.info('Projector: http://%s:%s/output', cfg['ip'], cfg['port'])
        logger.info('Keep this window open.')
        logger.info('Use End Session in Controller to stop server.')
        logger.info('Ctrl+C stops server as fallback.')
        server.serve_forever()

    except KeyboardInterrupt:
        logger.info('Shutdown requested...')

    finally:
        server.server_close()
        logger.info('Server stopped. Goodbye! ^,..,^')

if __name__ == '__main__':
    start()
