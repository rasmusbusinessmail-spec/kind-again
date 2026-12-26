# %% [markdown]
# # Kind Again: who to write to, what to say first, and what a sponsor's match is worth
#
# An animal shelter's best source of money is people who have already given once. This notebook trains the two small
# models behind the **Kind Again** web app and checks one sponsor question, using only records of what real people did:
#
# | Decision in the app | Data | People |
# |---|---|---|
# | Who to write to first | Karlan & List (2007) mailing to past donors | 50,082 donors |
# | Which opening line to use | Upworthy Research Archive, randomised headline tests | 32,487 tests |
# | What a sponsor's match does | Karlan & List (2007), match assigned at random | 50,082 donors |
# | Does the donor rule travel? | Blood donors in Taiwan (Yeh 2008) | 748 donors |
#
# No donor, gift or click in this notebook is simulated. None of the data is about pets in Malaysia, and the limits
# section at the end says what that means.

# %%
import glob, hashlib, json, os, shutil, urllib.request, warnings
import numpy as np, pandas as pd, matplotlib.pyplot as plt
from scipy import sparse, stats
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
warnings.filterwarnings('ignore')
SEED = 2027
OUT = os.environ.get('KIND_OUT', '.')
CACHE = os.environ.get('KIND_CACHE', 'data')
os.makedirs(CACHE, exist_ok=True)

# %% [markdown]
# ## 1. Data
# The files are public copies pinned to one commit and checked by SHA-256, so the notebook fails loudly if a file changes.
# Originals: [Karlan & List, doi:10.7910/DVN/27853](https://doi.org/10.7910/DVN/27853),
# [Upworthy Research Archive](https://upworthy.natematias.com/) (Matias et al. 2021),
# [Blood Transfusion Service Center, doi:10.24432/C5GS39](https://doi.org/10.24432/C5GS39).

# %%
GH = 'https://raw.githubusercontent.com/'
UP = GH + 'adebam/Upworthy_Project/7eb0f0e4a9d21a744043917e053a067cddfda57b/data/upworthy-archive-%s-packages-03.12.2020.csv'
FILES = {
    'karlan.dta': (GH + 'rsm-yit029/495website/d465c9efe68180f4dfb44f7dd7efada0d69c14dd/posts/AERtables1-5.dta', '93ce857827992d17d1057aa9999b1d336197893eb71094bc61206d308a0c42cc'),
    'exploratory.csv': (UP % 'exploratory', '8368313b060f4015a0c6fb34e6d788163cee29554144aba9390b14922eb9d8ce'),
    'confirmatory.csv': (UP % 'confirmatory', 'b2a88288c88f2b67d40413c9bdbebe79a1c0b5d9a9354180549f59f3bfff685f'),
    'holdout.csv': (UP % 'holdout', '93832660b831aca16bbe314c60dba4a6815b0a5f9cdded1217671cfbfa5186ea'),
    'blood.csv': (GH + 'PnYuan/Machine-Learning_ZhouZhihua/fbd00f130b7143acd976121f36eb0e7cfaf3f701/ch3_linear_model/3.4_cross_validation/data/transfusion.data', 'cc51b225953b0c4110c6193004af8ce8f5147cdb2c14e73ee726ee49b96fe08e'),
}
for name, (url, digest) in FILES.items():
    path = f'{CACHE}/{name}'
    if not os.path.exists(path):
        attached = glob.glob(f'/kaggle/input/**/{os.path.basename(url)}', recursive=True)  # works without internet when the files are attached
        shutil.copy(attached[0], path) if attached else urllib.request.urlretrieve(url, path)
    assert hashlib.sha256(open(path, 'rb').read()).hexdigest() == digest, f'{name} has changed'
print('5 files checked')

# %% [markdown]
# ## 2. Who to write to first
# Every person in this mailing had given before. The letter went out in 2005 and 2.1% gave again. A shelter's own gift
# list holds the same four facts about each person: how many gifts, months since the last one, years since the first one,
# and the largest gift.

# %%
raw = pd.read_stata(f'{CACHE}/karlan.dta', convert_categoricals=False).dropna(how='all').dropna(subset=['years']).reset_index(drop=True)
gave, amount = raw.gave.values.astype(int), raw.amount.values.astype(float)
def donor_x(gifts, months, years): return np.log1p(np.c_[gifts, months, years].astype(float))
X = donor_x(raw.freq, raw.MRM2, raw.years)
log_max = np.log(raw.HPA.clip(5)).values.reshape(-1, 1)
print(len(raw), 'donors,', gave.sum(), 'gave again,', round(amount.sum()), 'dollars')

# %% [markdown]
# **Model.** A logistic regression on three logged counts gives the chance of a gift. A one-variable regression on the
# largest past gift gives its likely size. People are ranked by chance × size. Five repeats of 5-fold cross-validation,
# so nobody is scored by a model that saw them.
#
# **Baselines** are the rules shelters can already use without us.

# %%
rng = np.random.default_rng(SEED)
chance, size, R = np.zeros(len(X)), np.zeros(len(X)), 5
for r in range(R):
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=SEED + r).split(X, gave):
        chance[te] += make_pipeline(StandardScaler(), LogisticRegression()).fit(X[tr], gave[tr]).predict_proba(X[te])[:, 1] / R
        g = tr[gave[tr] == 1]
        size[te] += np.exp(Ridge(1).fit(log_max[g], np.log(amount[g])).predict(log_max[te])) / R
fifth = lambda v: pd.qcut(pd.Series(v).rank(method='first'), 5, labels=False).values
tie = rng.random(len(X)) * 1e-6
rules = {
    'Random order': rng.random(len(X)),
    'Most recent first': -raw.MRM2.values + tie,
    'Largest past gift first': raw.HPA.values + tie,
    'Recency + frequency + amount score': fifth(-raw.MRM2) + fifth(raw.freq) + fifth(raw.HPA) + tie,
    'Kind Again': chance * size + tie,
}
def share(score, what, top, idx=slice(None)):
    s, w = score[idx], what[idx]; k = int(len(s) * top)
    return w[np.argpartition(-s, k)[:k]].sum() / w.sum()
table = pd.DataFrame({n: {**{f'money, top {int(t*100)}%': share(s, amount, t) for t in (.1, .2, .5)},
                          **{f'givers, top {int(t*100)}%': share(s, gave, t) for t in (.1, .2, .5)}} for n, s in rules.items()}).T
table.round(3)

# %% [markdown]
# **Honest reading.** Sorting by largest past gift is a strong rule. For the first 20% of messages it finds a little
# more money than the model. It does so with few, large gifts. The model finds clearly more people who give again at every
# list size, and much more money once a shelter writes to half its list.
# The intervals below come from resampling donors 500 times.

# %%
boot = [rng.integers(0, len(X), len(X)) for _ in range(500)]
def gap(a, b, what, top):
    d = [share(rules[a], what, top, i) - share(rules[b], what, top, i) for i in boot]
    return [round(float(v), 3) for v in np.quantile(d, [.025, .5, .975])]
gaps = {f'{lab}, top {int(t*100)}%': gap('Kind Again', 'Largest past gift first', w, t) for lab, w in (('money', amount), ('givers', gave)) for t in (.1, .2, .5)}
half = [float(v) for v in np.quantile([share(rules['Kind Again'], amount, .5, i) for i in boot], [.025, .975])]
print('Kind Again minus largest-gift-first (95% interval)'); display(pd.DataFrame(gaps, index=['low', 'middle', 'high']).T)
print('Money kept when writing to half the list:', round(share(rules['Kind Again'], amount, .5), 3), 'interval', np.round(half, 3))

# %%
fig, ax = plt.subplots(1, 2, figsize=(11, 4), sharey=True); tops = np.linspace(.02, .98, 49)
colors = {'Kind Again': '#b3341f', 'Largest past gift first': '#1f5f6b', 'Most recent first': '#9a8f80', 'Random order': '#cfc7ba'}
for a, w, t in zip(ax, (amount, gave), ('Money', 'People who give again')):
    for n, c in colors.items(): a.plot(tops, [share(rules[n], w, k) for k in tops], color=c, lw=2.5 if n == 'Kind Again' else 1.5, label=n)
    a.set(title=t, xlabel='Share of the list written to'); a.spines[['top', 'right']].set_visible(False)
ax[0].set_ylabel('Share found'); ax[1].legend(frameon=False); plt.tight_layout(); plt.savefig(f'{OUT}/who.png', dpi=130); plt.show()

# %% [markdown]
# **Would a more complex model be better?** Boosted trees that may only bend in sensible directions find somewhat more
# money in the first 10% and 20%, and the same at 50%. When trees also see the exact largest gift, accuracy jumps, because in this file people whose
# largest gift was exactly $100 gave almost five times as often as those with $50. We found no reason for that spike and do not expect it in
# a Malaysian shelter's list, so the app uses the three-number model.

# %%
from sklearn.ensemble import HistGradientBoostingClassifier
def cv_score(F, mono):
    s = np.zeros(len(F))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=SEED).split(F, gave):
        s[te] = HistGradientBoostingClassifier(max_iter=120, learning_rate=.05, max_leaf_nodes=8, min_samples_leaf=300, monotonic_cst=mono, random_state=0).fit(F[tr], gave[tr]).predict_proba(F[te])[:, 1]
    return s
trees = cv_score(raw[['freq', 'MRM2', 'years']].values, [1, -1, -1]); free = cv_score(raw[['freq', 'MRM2', 'years', 'HPA']].values, None)
complexity = pd.DataFrame({n: {'AUC': roc_auc_score(gave, s), **{f'money, top {int(t*100)}%': share(s * size, amount, t) for t in (.1, .2, .5)}}
    for n, s in {'Three numbers (used)': chance, 'Trees, sensible directions': trees, 'Trees + exact largest gift': free}.items()}).T
display(complexity.round(3))
print(raw.groupby(raw.HPA.where(raw.HPA.isin([25, 50, 75, 100, 125, 150]))).gave.agg(['size', 'mean']).round(4))

# %% [markdown]
# **Does the rule travel?** We froze the model trained on US letters and applied it to blood donors in Taiwan: another
# country, another kind of giving, no refitting. If it had only learned one charity's habits, it would fail here.

# %%
donor = make_pipeline(StandardScaler(), LogisticRegression()).fit(X, gave)
blood = pd.read_csv(f'{CACHE}/blood.csv'); blood.columns = ['months', 'gifts', 'cc', 'first', 'again']
Xb = donor_x(blood.gifts, blood.months, blood['first'] / 12)
own = np.mean([roc_auc_score(blood.again.iloc[te], make_pipeline(StandardScaler(), LogisticRegression()).fit(Xb[tr], blood.again.iloc[tr]).predict_proba(Xb[te])[:, 1])
               for tr, te in StratifiedKFold(5, shuffle=True, random_state=SEED).split(Xb, blood.again)])
bs = donor.predict_proba(Xb)[:, 1]; yb = blood.again.values
ci = np.quantile([roc_auc_score(yb[i], bs[i]) for i in (rng.integers(0, len(yb), len(yb)) for _ in range(500))], [.025, .975])
travel = {'US donor model, unchanged': float(roc_auc_score(yb, bs)), 'Model trained on the blood donors': float(own), 'Most recent first': float(roc_auc_score(yb, -blood.months)), 'Most gifts first': float(roc_auc_score(yb, blood.gifts))}
print(pd.Series(travel).round(3), '\n95% interval, first row:', ci.round(3), '\nAUC on the US donors themselves:', round(roc_auc_score(gave, chance), 3))

# %% [markdown]
# ## 3. What a sponsor's match is worth
# In the same mailing, chance decided whether the letter offered a match, and whether each dollar was matched 1:1, 2:1 or 3:1.
# That makes the comparison causal, which no model on ordinary records can be.

# %%
def lift(a, b):
    d = [a[rng.integers(0, len(a), len(a))].mean() / b[rng.integers(0, len(b), len(b))].mean() - 1 for _ in range(2000)]
    return [float(a.mean() / b.mean() - 1), *map(float, np.quantile(d, [.025, .975]))]
z = {k: raw.ratio.values == k for k in range(4)}; big = z[2] | z[3]
match = {f'{n}: {w}': lift(v[a], v[b]) for n, a, b in (('any match vs none', raw.treatment.values == 1, z[0]), ('2:1 or 3:1 vs 1:1', big, z[1]))
         for w, v in (('people giving', gave.astype(float)), ('money per letter', amount))}
display(pd.DataFrame(match, index=['effect', 'low', 'high']).T.round(3))

# %% [markdown]
# A match raised the number of people giving. The rise in money has an interval that touches zero, so the app does not promise it.
# Bigger multiples showed no clear extra effect and use up a sponsor's money two or three times as fast. **The app therefore only offers 1:1.**

# %% [markdown]
# ## 4. Which opening line to use
# Upworthy showed different headlines for the same story to visitors chosen at random and counted clicks. The archive's
# authors set aside a holdout. We train on the exploratory and confirmatory files and keep the holdout for the final check.
#
# We compare headlines only when story and picture were the same, and drop tests where visitors were split so unevenly that chance does
# not explain it (chi-square p < 0.001). Such tests were not truly random.

# %%
def load_tests(name):
    d = pd.read_csv(f'{CACHE}/{name}.csv', usecols=['clickability_test_id', 'headline', 'eyecatcher_id', 'impressions', 'clicks'], low_memory=False).dropna(subset=['headline'])
    d['test'] = d.clickability_test_id + '|' + d.eyecatcher_id.astype(str)
    g = d.groupby(['clickability_test_id', 'test', 'headline'], as_index=False)[['impressions', 'clicks']].sum()
    g = g[g.impressions >= 500]; g = g[g.groupby('test').headline.transform('size') > 1]
    e = g.groupby('test').impressions.transform('mean'); n = g.groupby('test').headline.transform('size')
    p = stats.chi2.sf(((g.impressions - e) ** 2 / e).groupby(g.test).transform('sum'), n - 1)
    print(f'{name}: {g.test.nunique()} comparisons, {g[p > .001].test.nunique()} after the balance check')
    g = g[p > .001].reset_index(drop=True)
    g['rate'] = (g.clicks + .5) / (g.impressions + 1); g['w'] = g.clicks + 1.
    l = np.log(g.rate); g['y'] = l - g.test.map((l * g.w).groupby(g.test).sum() / g.w.groupby(g.test).sum())
    return g
explore, confirm, final = map(load_tests, ['exploratory', 'confirmatory', 'holdout'])
assert not set(final.clickability_test_id) & (set(explore.clickability_test_id) | set(confirm.clickability_test_id))

# %% [markdown]
# **Model.** A ridge regression on words and word pairs plus three length counts, fitted to how much better or worse a line did than the others
# in the same test. It is one weight per word, so it runs in a browser and can show its reasons.
# We choose the penalty and vocabulary by training on the confirmatory file and checking on the exploratory file.

# %%
TOKEN = r"\b\w[\w']*\b|[?!.:\"…]"
def extras(h): return sparse.csr_matrix(np.c_[h.str.len() / 20, h.str.split().str.len() / 4, h.str.count('[A-Z]') / 5.])
def within(M, g):
    c = g.test.astype('category').cat.codes.values; n = np.arange(len(g)); G = sparse.csr_matrix((g.w, (c, n)))
    return M - sparse.csr_matrix((np.ones(len(g)), (n, c))) @ (sparse.diags(1 / np.asarray(G.sum(1)).ravel()) @ G @ M)
def fit_lines(g, min_df, alpha):
    v = TfidfVectorizer(ngram_range=(1, 2), min_df=min_df, token_pattern=TOKEN, use_idf=False, norm=None, binary=True)
    M = sparse.hstack([v.fit_transform(g.headline), extras(g.headline)]).tocsr()
    return v, Ridge(alpha, fit_intercept=False, solver='sparse_cg').fit(within(M, g), g.y, sample_weight=g.w / g.w.mean()).coef_
def score_lines(m, h): return sparse.hstack([m[0].transform(h), extras(h)]).tocsr() @ m[1]
def judge(s, g, detail=False):
    g = g.assign(s=np.asarray(s)); a = g[['test', 'headline', 'clicks', 'impressions', 's']]
    p = a.merge(a, on='test'); p = p[p.headline_x < p.headline_y]
    q = (p.clicks_x + p.clicks_y) / (p.impressions_x + p.impressions_y)
    zz = (p.clicks_x / p.impressions_x - p.clicks_y / p.impressions_y) / np.sqrt(q * (1 - q) * (1 / p.impressions_x + 1 / p.impressions_y))
    ok = np.sign(p.s_x - p.s_y) == np.sign(zz); clear = zz.abs() > 1.96
    pick = g.loc[g.groupby('test').s.idxmax()].set_index('test').rate; mean = g.groupby('test').rate.mean(); best = g.groupby('test').rate.max()
    out = {'tests': len(mean), 'right, all pairs': ok.mean(), 'right, clear winners': ok[clear].mean(), 'more clicks than an average line': pick.sum() / mean.sum() - 1, 'perfect choice': best.sum() / mean.sum() - 1}
    if detail:
        d = [pick.iloc[i].sum() / mean.loc[pick.index].iloc[i].sum() - 1 for i in (rng.integers(0, len(pick), len(pick)) for _ in range(1000))]
        out['low'], out['high'] = np.quantile(d, [.025, .975])
    return out
grid = {(md, al): judge(score_lines(fit_lines(confirm, md, al), explore.headline), explore) for md in (20, 40) for al in (10, 30, 100, 300)}
grid = pd.DataFrame(grid).T; best_cfg = grid['more clicks than an average line'].idxmax(); display(grid.round(3)); print('chosen:', best_cfg)

# %%
train = pd.concat([explore, confirm], ignore_index=True); lines = fit_lines(train, *best_cfg); s = score_lines(lines, final.headline)
animals = final.test.isin(final[final.headline.str.contains(r"\b(?:dogs?|cats?|pupp(?:y|ies)|kittens?|animals?|pets?|shelters?|elephants?|horses?)\b", case=False)].test)
unseen = ~final.test.isin(final[final.headline.isin(train.headline)].test)
result = pd.DataFrame({
    'Random line': judge(rng.random(len(final)), final, True), 'Longest line': judge(final.headline.str.len() + rng.random(len(final)) * .01, final, True),
    'Kind Again': judge(s, final, True), 'Kind Again, no headline seen in training': judge(s[unseen], final[unseen], True), 'Kind Again, tests about animals': judge(s[animals], final[animals], True)}).T
result.round(3)

# %% [markdown]
# The model's first choice gets more clicks than an average line from the same writer. It is far from perfect: the last useful column
# shows how much a perfect chooser would get. Upworthy reused headlines, so 1,373 of the 2,231 comparisons contain a headline that was also in training.
# On the 858 comparisons without one the gain is a little smaller, 9.7% against 11.3%. During development we looked at the holdout for four nearby settings, and all gave a similar result,
# but the holdout is therefore not completely untouched.
#
# **Where it fails.** Pairs that really are equal are close to a coin toss, and it knows words, not meaning:

# %%
f = final.assign(s=s); t = f.groupby('test').agg(gap=('rate', lambda v: v.max() / v.min()), n=('rate', 'size'))
worst = f[f.test.isin(t[t.n >= 3].index)].copy(); worst['share_of_best'] = worst.rate / worst.groupby('test').rate.transform('max')
picked = worst.loc[worst.groupby('test').s.idxmax()]
print('Share of tests where the choice was the best line:', round((picked.share_of_best == 1).mean(), 3), ' expected by chance:', round((1 / worst.groupby('test').size()).mean(), 3))
print('Share of tests where the choice got under half the clicks of the best line:', round((picked.share_of_best < .5).mean(), 3))
vocab = np.array([*lines[0].get_feature_names_out(), 'length', 'words', 'capitals']); o = np.argsort(lines[1])
print('Pulls down:', ', '.join(vocab[o[:18]])); print('Pulls up:', ', '.join(vocab[o[::-1][:18]]))

# %% [markdown]
# ## 5. Export to the app
# The app holds the same numbers and does the same sums in JavaScript. `parity.json` holds inputs with the scores Python gave, and
# the app's tests must reproduce them.

# %%
sc, lr = donor[0], donor[-1]; coef = lr.coef_[0] / sc.scale_; bias = float(lr.intercept_[0] - (coef * sc.mean_).sum())
amt = Ridge(1).fit(log_max[gave == 1], np.log(amount[gave == 1]))
words = {w: round(float(c), 4) for w, c in zip(lines[0].get_feature_names_out(), lines[1]) if abs(c) >= .0005}
model = {'donor': {'bias': bias, 'gifts': coef[0], 'months': coef[1], 'years': coef[2]}, 'size': {'power': float(amt.coef_[0])},
         'line': {'length': lines[1][-3], 'words': lines[1][-2], 'capitals': lines[1][-1], 'vocab': words}}
metrics = {'who': table.to_dict('index'), 'gaps': gaps, 'half': half, 'travel': travel, 'travel_ci': ci.tolist(), 'match': match, 'line': result.to_dict('index'), 'donors': len(raw), 'gave': int(gave.sum())}
num = lambda o: o.item() if hasattr(o, 'item') else str(o)
json.dump(model, open(f'{OUT}/model.json', 'w'), default=num, separators=(',', ':')); json.dump(metrics, open(f'{OUT}/metrics.json', 'w'), default=num, indent=1)
probe = raw.sample(40, random_state=1); hp = final.headline.drop_duplicates().sample(60, random_state=1)
json.dump({'donors': [[float(a), float(b), float(c), float(p)] for a, b, c, p in zip(probe.freq, probe.MRM2, probe.years, donor.predict_proba(donor_x(probe.freq, probe.MRM2, probe.years))[:, 1])],
           'lines': [[h, float(v)] for h, v in zip(hp, score_lines(lines, hp))]}, open(f'{OUT}/parity.json', 'w'))
print(len(words), 'words,', os.path.getsize(f'{OUT}/model.json') // 1024, 'KB')

# %% [markdown]
# ## 6. Limits
# - **Not Malaysian, not pets.** The donors wrote back to a US political non-profit in 2005. The blood donor check shows that the order of people travels, not that the response rate does. The app
#   therefore ranks people and never predicts how much a shelter will raise.
# - **Likely to give is not the same as persuaded by us.** Everyone in the donor data got a letter, so the model can't tell who would have given anyway. The app can keep
#   1 in 10 people back at random, so a shelter can measure this itself.
# - **A click is not a gift.** The line model learned from US readers in 2013–2015. It knows English only, and the app refuses to rank lines when it knows too few of the words.
# - **Matching** was tested on letters. We have no evidence for WhatsApp.
