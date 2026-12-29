"""Use the standalone CLI that supports read-only shell access in this environment."""
import client, os
from pathlib import Path
exe=Path(os.environ['APPDATA'])/'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'
client.cli=lambda:str(exe)
flags=['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--disable','plugins','--disable','apps','--disable','memories','-c','model_reasoning_effort="medium"','-c','web_search="disabled"','-c','project_doc_max_bytes=0']
for name in ('rea','node_repl','agent-browser','openaiDeveloperDocs'):flags+=['-c',f'mcp_servers.{name}.enabled=false']
client.FLAGS[:]=flags+['--model',client.MODEL,'--json']
if __name__=='__main__':
    import worker
    assert worker.FIELD and not worker.SIM
    worker.LIMIT=2
    worker.start()
