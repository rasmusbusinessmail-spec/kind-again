# Kind Again

Helps an animal shelter write to the people who gave before: who first, what to say, and whether it worked.
Built for the Kaggle hackathon PetFinder.my - AI Fur Good. Read [WRITEUP.md](WRITEUP.md) for the method and results.

- `web/` is the whole app: static files, no build step, no server. Open it with `python3 -m http.server --directory web`.
- `notebook/source.py` is the analysis. `./build_model.sh` runs it, writes `notebook/kind-again.ipynb` and updates `web/model.js`.
- `node --test tests/core.test.js` checks the rules and that the app gives the same scores as the notebook.
- `node tests/walk.js` clicks through the app in a browser (needs Playwright).
- `video/` holds the script and the code that draws the walkthrough.

Python: `pip install -r requirements.txt`. Payments, the example shelter and its donors are simulated.

Code: MIT. Text: CC BY 4.0. Fonts: Familjen Grotesk and Atkinson Hyperlegible, SIL Open Font License 1.1.
