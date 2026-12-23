import http.server,sys,os,re
D=sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def do_OPTIONS(s): s.send_response(204); s.send_header('Access-Control-Allow-Origin','*'); s.send_header('Access-Control-Allow-Headers','*'); s.end_headers()
    def do_POST(s):
        n=re.sub(r'[^\w.]','',s.path); b=s.rfile.read(int(s.headers['Content-Length'])); open(os.path.join(D,n),'wb').write(b); s.send_response(200); s.send_header('Access-Control-Allow-Origin','*'); s.end_headers(); s.wfile.write(b'ok')
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',5199),H).serve_forever()
