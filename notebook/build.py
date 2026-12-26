"""Turn source.py into kind-again.ipynb and run it: python notebook/build.py"""
import re, pathlib, nbformat as nf
from nbclient import NotebookClient
here = pathlib.Path(__file__).parent; nb = nf.v4.new_notebook(metadata={'kernelspec': {'name': 'python3', 'display_name': 'Python 3', 'language': 'python'}})
for kind, body in re.findall(r'^# %%( \[markdown\])?\n(.*?)(?=^# %%|\Z)', (here / 'source.py').read_text(), re.S | re.M):
    body = body.strip()
    nb.cells.append(nf.v4.new_markdown_cell(re.sub(r'^# ?', '', body, flags=re.M)) if kind else nf.v4.new_code_cell(body))
NotebookClient(nb, timeout=900, kernel_name='python3').execute(); nf.write(nb, here / 'kind-again.ipynb')
