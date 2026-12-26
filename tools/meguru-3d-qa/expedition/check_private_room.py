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


def read_site(path, key, *, byte_range=None):
    # Only relative paths on the exact trial origin. Redirects must never carry credentials.
    local = urllib.parse.urlsplit(path)
    if local.scheme or local.netloc or not path.startswith('/') or path.startswith('//'):
        raise ValueError('invalid trial path')
    request = urllib.request.Request('https://' + HOST + path, headers={'Accept-Encoding': 'identity'})
    if byte_range is not None:
        request.add_header('Range', byte_range)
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
    root_status, headers, body = read_site('/', keys['new'])
    if root_status in (301, 302, 303, 307, 308):
        target = urllib.parse.urljoin('https://' + HOST + '/', headers.get('Location', ''))
        if target != 'https://' + HOST + PATH:
            return False
    elif root_status != 200 or MARKER not in body:
        return False
    previous_rooms = ('/islands/', '/tidal/', '/harbor-life/')
    for path in previous_rooms:
        status, _, body = read_site(path, keys['new'])
        if status != 200 or b'<html' not in body.lower():
            return False
    print(json.dumps({'existingRoomUrls': len(previous_rooms) + 1}), flush=True)
    protected_paths = ('/expedition/meguru.js', '/engine-frame/', '/expedition-device.js',
                       '/evidence/expedition-market-current.webp', '/evidence/expedition-waterfront.mp4')
    for path in protected_paths:
        if any(read_site(path, key)[0] not in (401, 403) for key in (None, keys['old'])):
            return False
    video = '/evidence/expedition-waterfront.mp4'
    for key in (None, keys['old']):
        if read_site(video, key, byte_range='bytes=0-1')[0] not in (401, 403):
            return False
    status, headers, body = read_site(video, keys['new'], byte_range='bytes=4-7')
    if status != 206 or not headers.get('Content-Range','').startswith('bytes 4-7/') or body != b'ftyp':
        return False
    print(json.dumps({'protectedAssetChecks': 2 * (len(protected_paths) + 1), 'videoRange': 206}), flush=True)
    return True


if __name__ == '__main__':
    try:
        ok = main()
    except Exception:
        # Never serialize request objects, headers, response bodies, or exceptions.
        print('Private room check did not complete.', file=sys.stderr)
        ok = False
    sys.exit(0 if ok else 1)
