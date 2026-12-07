# KINO.KG — минималдуу образ (сырткы көз карандылык жок)
FROM python:3.11-slim

WORKDIR /app
COPY app.py index.html ./
COPY kinokg/ ./kinokg/
COPY static/ ./static/

ENV PORT=8000 \
    KINOKG_DATA=/data \
    PYTHONUNBUFFERED=1

VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD python3 -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/api/health')" || exit 1

CMD ["python3", "app.py"]
