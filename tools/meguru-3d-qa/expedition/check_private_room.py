"""Check the private trial. Supply JSON over stdin only, after READY when interactive."""
import json
import sys
import termios
import urllib.error
import urllib.parse
import urllib.request

HOST = 'naotocchi-meguru-walk.kerzion214.chatgpt.site'
PATH = '/expedition/'
MARKER = '夕凪の魚市場'.encode()
HEADER = 'OAI-Sites-Authorization'


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_keys():
    fd = sys.stdin.fileno()
    saved = termios.tcgetattr(fd) if sys.stdin.isatty() else None
    try:
        if saved is not None:
            quiet = list(saved)
            quiet[3] &= ~termios.ECHO
            termios.tcsetattr(fd, termios.TCSANOW, quiet)
        print('READY', flush=True)
        return json.loads(sys.stdin.readline())
    finally:
        if saved is not None:
            termios.tcsetattr(fd, termios.TCSANOW, saved)


def read_site(path, key):
    # Only relative paths on the exact trial origin. Redirects must never carry credentials.
    local = urllib.parse.urlsplit(path)
    if local.scheme or local.netloc or not path.startswith('/') or path.startswith('//'):
        raise ValueError('invalid trial path')
    request = urllib.request.Request('https://' + HOST + path, headers={'Accept-Encoding': 'identity'})
    if key:
        request.add_unredirected_header(HEADER, 'Bearer ' + key)
    opener = urllib.request.build_opener(NoRedirect())
    try:
        response = opener.open(request, timeout=35)
    except urllib.error.HTTPError as exc:
        response = exc
    with response:
        return response.status, response.headers, response.read()


def probe(key):
    status, headers, body = read_site(PATH, key)
    if status in (401, 403):
        return 'denied', status
    if status in (301, 302, 303, 307, 308) and 'Location' in headers:
        return 'redirect', status
    if status == 200 and MARKER in body:
        return 'room', status
    return 'unexpected', status


def main():
    keys = read_keys()
    if not all(isinstance(keys.get(k), str) and keys[k] for k in ('old', 'new')):
        return False
    if keys['old'] == keys['new']:
        return False
    empty, old, new = (probe(k) for k in (None, keys['old'], keys['new']))
    print(json.dumps({'anonymous': empty, 'retired': old, 'current': new}), flush=True)
    # A redirect alone does not establish that its destination is protected.
    if empty[0] != 'denied' or old[0] != 'denied' or new[0] != 'room':
        return False
    protected_paths = ('/expedition/meguru.js', '/engine-frame/', '/expedition-device.js',
                       '/evidence/expedition-market-current.webp', '/evidence/expedition-waterfront.mp4')
    for path in protected_paths:
        if any(read_site(path, key)[0] not in (401, 403) for key in (None, keys['old'])):
            return False
    print(json.dumps({'protectedAssetChecks': 2 * len(protected_paths)}), flush=True)
    return True


if __name__ == '__main__':
    try:
        ok = main()
    except Exception:
        # Never serialize request objects, headers, response bodies, or exceptions.
        print('Private room check did not complete.', file=sys.stderr)
        ok = False
    sys.exit(0 if ok else 1)
