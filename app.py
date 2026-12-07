#!/usr/bin/env python3
"""KINO.KG — кыргыз фильмдеринин порталы.

Иштетүү:
    python3 app.py            # http://localhost:8000
    PORT=3000 python3 app.py

Демо кирүү:
    admin@kinokg.kg / admin1234   (админ)
    demo@kinokg.kg  / demo1234    (колдонуучу)
"""
import os
import sys

from kinokg.server import run

if __name__ == "__main__":
    port = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PORT", 8000)
    run(int(port))
