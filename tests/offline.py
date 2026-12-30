"""Keeps a test away from the live relay, which all the games share. Everything sent there gets an empty answer here, and a WebSocket opens but stays silent.
from offline import offline;  offline(context)      call it before the first page is opened. e2e.py has its own stand-in, a real relay on this Mac (mock_relay.py)"""
def offline(c, sent=None):
    def answer(r):
        if sent is not None: sent.append((r.request.method, r.request.url, (r.request.post_data or '')[:300]))
        r.fulfill(status=200, body='{}', content_type='application/json', headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    c.route('**://game-relay.*/**', answer); c.route('**://ntfy.sh/**', answer); c.route_web_socket('**://game-relay.*/**', lambda ws: None); return c
