from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import sqlite3, json, os
ROOT=os.path.dirname(os.path.abspath(__file__)); DB=os.path.join(ROOT,'kinokg.sqlite3')
FIELDS=['title_ky','title_en','title_ru','year','genre_ky','genre_en','genre_ru','poster','description_ky','description_en','description_ru','views','published']
def init_db():
    with sqlite3.connect(DB) as db:
        db.execute('''CREATE TABLE IF NOT EXISTS films(id INTEGER PRIMARY KEY AUTOINCREMENT,title_ky TEXT,title_en TEXT,title_ru TEXT,year INTEGER,genre_ky TEXT,genre_en TEXT,genre_ru TEXT,poster TEXT,description_ky TEXT,description_en TEXT,description_ru TEXT,views INTEGER DEFAULT 0,published INTEGER DEFAULT 1)''')
        if not db.execute('SELECT COUNT(*) FROM films').fetchone()[0]:
            data=[
            ('Космостогу саякат','Journey Through Space','Путешествие в космос',2024,'Фантастика','Sci-fi','Фантастика','https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=600&q=85','Космосту изилдеген экипаж белгисиз дүйнөгө сапар тартат.','A crew exploring space sets out for an unknown world.','Экипаж исследователей отправляется в неизвестный мир.' ,2961),
            ('Акыркы шаар','The Last City','Последний город',2023,'Драма','Drama','Драма','https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=600&q=85','Келечектеги шаарда жашоонун жаңы үмүтү жаралат.','A new hope for life emerges in a city of the future.','В городе будущего появляется новая надежда.' ,2450),
            ('Тоолордун чакырыгы','Call of the Mountains','Зов гор',2022,'Укмуштуу','Adventure','Приключения','https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=600&q=85','Тоолорго болгон экспедиция күтүлбөгөн окуяларга туш болот.','An expedition into the mountains faces the unexpected.','Экспедиция в горы сталкивается с неожиданностями.' ,1980),
            ('Түнкү жарыктар','Night Lights','Ночные огни',2024,'Триллер','Thriller','Триллер','https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=600&q=85','Шаардагы сырдуу окуялардын артынан ким турат?','Who is behind the mysterious events in the city?','Кто стоит за загадочными событиями в городе?' ,1875),
            ('Жылдыздарга жол','Road to the Stars','Дорога к звёздам',2021,'Фантастика','Sci-fi','Фантастика','https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=600&q=85','Бир чечим бүтүндөй адамзаттын келечегин өзгөртөт.','One decision changes the future of humanity.','Одно решение меняет будущее всего человечества.' ,1630),
            ('Жашыруун миссия','Secret Mission','Секретная миссия',2020,'Экшн','Action','Боевик','https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=85','Командага аткаруу мүмкүн эместей көрүнгөн тапшырма берилет.','A team is given a mission that seems impossible.','Команда получает задание, которое кажется невыполнимым.' ,1450)]
            db.executemany('INSERT INTO films(title_ky,title_en,title_ru,year,genre_ky,genre_en,genre_ru,poster,description_ky,description_en,description_ru,views) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',data)
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw): super().__init__(*a,directory=ROOT,**kw)
 def js(self,obj,code=200):
  b=json.dumps(obj,ensure_ascii=False).encode(); self.send_response(code); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
 def do_GET(self):
  if urlparse(self.path).path=='/api/films':
   q=parse_qs(urlparse(self.path).query); term=q.get('q',[''])[0].lower(); genre=q.get('genre',['all'])[0]; sort=q.get('sort',['popular'])[0]
   with sqlite3.connect(DB) as d:
    d.row_factory=sqlite3.Row; rows=[dict(x) for x in d.execute('SELECT * FROM films WHERE published=1')]
   rows=[x for x in rows if (genre=='all' or genre in (x['genre_ky'],x['genre_en'],x['genre_ru'])) and (not term or term in ' '.join(str(v).lower() for v in x.values()))]
   rows.sort(key=lambda x:x['id'] if sort=='new' else x['views'],reverse=True); return self.js(rows)
  return super().do_GET()
 def do_POST(self):
  if urlparse(self.path).path!='/api/films': return self.js({'error':'Not found'},404)
  try:
   x=json.loads(self.rfile.read(int(self.headers.get('Content-Length',0))));
   if any(not x.get(k) for k in FIELDS if k not in ('views','published')): return self.js({'error':'Fill all fields'},400)
   with sqlite3.connect(DB) as d:
    c=d.execute('INSERT INTO films('+','.join(FIELDS)+') VALUES('+','.join('?' for _ in FIELDS)+')',[x.get(k,0 if k=='views' else 1) for k in FIELDS]); x['id']=c.lastrowid
   return self.js(x,201)
  except Exception as e:return self.js({'error':str(e)},400)
if __name__=='__main__':
 init_db()
 port = int(os.environ.get('PORT', '8000'))
 print(f'Serving on 0.0.0.0:{port}')
 ThreadingHTTPServer(('0.0.0.0', port), H).serve_forever()
