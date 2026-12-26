"""Fail closed on credential-shaped literals in tracked Meguru development material."""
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


def check():
    files = subprocess.check_output(['git', 'ls-files', '-z', '--', *SCOPE]).decode().split('\0')
    failures = 0
    for filename in filter(None, files):
        file = Path(filename)
        if not file.exists() or file.suffix.lower() not in {
            '.js', '.mjs', '.json', '.cjs', '.md', '.txt', '.csv', '.yml', '.yaml', '.py', '.html', '.sh', '.log'
        }:
            continue
        content = file.read_bytes()
        if any(p.search(content) for p in PATTERNS):
            # Do not print snippets, filenames (possibly user-controlled), or full diffs.
            failures += 1
    if failures:
        print(f'Meguru publication blocked: {failures} files require local credential review.')
    return failures


if __name__ == '__main__':
    sys.exit(bool(check()))
