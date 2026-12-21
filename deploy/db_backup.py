"""Produce a consistent SQLite snapshot, including transactions in the WAL."""
from __future__ import annotations

import argparse
from contextlib import closing
import os
from pathlib import Path
import sqlite3


def backup(database: Path, target: Path):
    source = database.resolve(strict=True).as_uri() + '?mode=ro'
    # Never overwrite an earlier snapshot.
    os.close(os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
    try:
        with closing(sqlite3.connect(source, uri=True)) as src, closing(sqlite3.connect(target)) as dst:
            src.backup(dst, pages=128)
            if dst.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
                raise RuntimeError('SQLite integrity check failed.')
    except BaseException:
        target.unlink(missing_ok=True)
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('target', type=Path)
    args = parser.parse_args()
    backup(Path(os.environ['JBR_DB']), args.target)
    print('Snapshot created and verified.')
