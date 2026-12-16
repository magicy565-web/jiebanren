"""Explicit local provisioning: create a fresh moderator account; never grant via public registration."""
import argparse
import getpass
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from market.app import ROOT, SCHEMA, generate_password_hash, now


def provision(database,email,password,name='Platform reviewer'):
    email=email.strip().lower()
    if '@' not in email or len(password)<12:raise ValueError('Use a valid email and password of at least 12 characters')
    Path(database).parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(database)) as con:
        con.execute('PRAGMA foreign_keys=ON');con.executescript(SCHEMA)
        with con:
            cur=con.execute("INSERT INTO users(email,name,role,password_hash,credits,created_at) VALUES(?,?,'operator',?,0,?)",(email,name,generate_password_hash(password),now()))
            con.execute('INSERT INTO moderators VALUES(?,?)',(cur.lastrowid,now()))
            return cur.lastrowid

if __name__=='__main__':
    p=argparse.ArgumentParser(description='Create a new moderator account in the local market database');p.add_argument('email');p.add_argument('--db',default=os.getenv('JBR_DB',str(ROOT/'local-data'/'market'/'market.sqlite3')));a=p.parse_args()
    password=getpass.getpass('New moderator password: ')
    if password!=getpass.getpass('Confirm password: '):p.error('Passwords do not match')
    try:provision(a.db,a.email,password)
    except (ValueError,sqlite3.IntegrityError) as e:p.error('Could not create account: '+str(e))
    print('Moderator created. Sign in through the normal login form.')
