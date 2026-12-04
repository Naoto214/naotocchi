"""Serve the listening panel inside the real game on the owner-authenticated Cloud preview."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os

here = Path(__file__).resolve().parent
root = here.parents[1]
os.chdir(root)

class Preview(SimpleHTTPRequestHandler):
    def list_directory(self, path):
        self.send_error(404)

    def do_GET(self):
        route = urlsplit(self.path).path
        if any(part.startswith('.') for part in Path(self.translate_path(self.path)).relative_to(root).parts):
            return self.send_error(404)
        if route in ('/', '/index.html'):
            text = (root/'index.html').read_text().replace('</body>', (here/'panel.inc').read_text()+'</body>')
            seed = """<script>
              if (!localStorage.getItem('naotocchi-save-v1')) {
                localStorage.setItem('naotocchi-save-v1',JSON.stringify({
                  stage:'growing', speciesLine:'dog', ageTicks:12, lastSavedAt:Date.now()
                }));
              }
            </script>"""
            text = text.replace('<head>', '<head>'+seed, 1)
            mime = 'text/html'
        elif route == '/script.js':
            # Keep the view running while comparing mixes. An encounter dialog
            # otherwise covers the home and (correctly) silences it after a few minutes.
            listening = "document.getElementById('listening')?.open"
            text = (root/'script.js').read_text().replace(
                'if (isTimePaused()) {', f'if ({listening} || isTimePaused()) {{', 1
            ).replace('const canEncounter = !gameActive', f'const canEncounter = !{listening} && !gameActive', 1)
            mime = 'text/javascript'
        elif route == '/audio.js':
            text = (root/'audio.js').read_text().replace(' getState, STAGE', ' getState: originalState, STAGE',1)
            text = text.replace('    const BGM2', '''    const getState = () => {
      const state=originalState();
      return state && {...state,lifetime:{...state.lifetime,...window.previewAudio}};
    };
    window.updatePreviewAudio = settingsChanged;
    const BGM2''',1)
            mime = 'text/javascript'
        else:
            return super().do_GET()
        content = text.encode()
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        self.wfile.write(content)

ThreadingHTTPServer(('0.0.0.0',3000), Preview).serve_forever()
