"""Fail closed on credential-shaped literals in tracked Meguru development material."""
import argparse
import base64
import os
import re
import subprocess
import sys
from pathlib import Path

SCOPE = ['art/coast', 'tools/meguru-3d-qa', 'meguru.js', 'meguru-3d.mjs',
         ':(glob)**/*meguru*.md', ':(glob).github/workflows/*meguru*']
PATTERNS = [
    rb'(?:gh[pousr]_|github_pat_)[a-zA-Z0-9_]{30,}',
    rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
    rb'Bearer[ \t]+[A-Za-z0-9_./+=-]{24,}',
    rb'''(?i)\b(?:access_token|api_key|site_token|secret_key|sites_authorization|authorization)\b['"]?\s*[:=]\s*['"][A-Za-z0-9_./+=-]{24,}['"]''',
]
PATTERNS = [re.compile(pattern) for pattern in PATTERNS]


def suspicious(content, known=()):
    return any(key in content for key in known) or any(pattern.search(content) for pattern in PATTERNS)


def check(known=()):
    # Inspect exactly the bytes that would be committed. A working copy can
    # be clean while an earlier version of the same file is still staged.
    entries = subprocess.check_output(['git', 'ls-files', '--stage', '-z', '--', *SCOPE])
    blobs = set()
    for record in filter(None, entries.split(b'\0')):
        meta, name = record.split(b'\t', 1)
        file = Path(os.fsdecode(name))
        if file.suffix.lower() in {
            '.js', '.mjs', '.json', '.cjs', '.md', '.txt', '.csv', '.yml', '.yaml', '.py', '.html', '.sh', '.log'
        }:
            blobs.add(meta.split()[1])
    failures = 0
    with subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as objects:
        for sha in blobs:
            objects.stdin.write(sha + b'\n')
            objects.stdin.flush()
            info = objects.stdout.readline().split()
            if len(info) != 3 or info[1] != b'blob':
                raise ValueError('Missing staged blob')
            content = objects.stdout.read(int(info[2]))
            objects.stdout.read(1)
            if suspicious(content, known):
                failures += 1
        objects.stdin.close()
    if failures:
        print(f'Meguru publication blocked: {failures} staged blobs require local credential review.')
    return failures


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--known', action='store_true', help='also match active and retired trial keys from protected stdin')
    args = parser.parse_args()
    try:
        known = []
        if args.known:
            from check_private_room import read_keys
            keys = read_keys()
            known = [keys[name].encode() for name in ('old', 'new')]
            if not all(known):
                raise ValueError('Empty key')
            known += [base64.b64encode(value) for value in known]
        blocked = check(known)
    except Exception:
        sys.exit('Meguru publication check could not complete.')
    sys.exit(bool(blocked))
