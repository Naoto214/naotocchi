#!/usr/bin/env python3
"""ミニゲーム品質改善の 各回の バイト差分(歴史的な保護テスト用)を作る。
tests/helpers/approved-notation-v6.cjs の restoreDelta が、現在の バイトから main の バイトへ もどすのに使う。
使い方: python3 tools/minigame-quality/release-pins.py <base-ref> <out.json>   (例: origin/main tests/helpers/minigame-quality-release-pins.json)
"""
import difflib, hashlib, json, subprocess, sys

def blob(b):
    return hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()

def main(base, out):
    names = subprocess.run(['git', 'diff', '--name-only', '--diff-filter=M', base], capture_output=True, check=True, text=True).stdout.split()
    pins = {}
    for f in names:
        before = subprocess.run(['git', 'show', f'{base}:{f}'], capture_output=True, check=True).stdout
        after = open(f, 'rb').read()
        a, b = before.splitlines(keepends=True), after.splitlines(keepends=True)
        offs = [0]
        for line in b: offs.append(offs[-1] + len(line))
        rev = []
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag == 'equal': continue
            rev.append([offs[j1], offs[j2], b''.join(a[i1:i2]).decode('utf8')])
        rev.sort(key=lambda r: -r[0])
        # 検算: うしろから もどして main の バイトに なる
        prior = after
        for s, e, p in rev: prior = prior[:s] + p.encode('utf8') + prior[e:]
        assert prior == before, f
        pins[f] = {'size': len(after), 'after': blob(after), 'before': blob(before), 'reverse': rev}
    json.dump(pins, open(out, 'w'), ensure_ascii=False, indent=1)
    print(out, sorted(pins))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
