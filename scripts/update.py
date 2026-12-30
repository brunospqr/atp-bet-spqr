"""Met à jour data/app.json : forme, surface, classement (TennisMyLife) et cotes (The Odds API).

Aucune dépendance. La clé est lue dans la variable ODDS_API_KEY (secret GitHub), jamais écrite ni affichée.
Seuls des bilans calculés sont enregistrés, pas les fichiers bruts de TennisMyLife (usage personnel, non commercial).
"""
import csv, datetime as D, io, json, math, os, pathlib, re, sys, unicodedata, urllib.error, urllib.parse, urllib.request

ICI = pathlib.Path(__file__).resolve().parent.parent
SORTIE = ICI / 'data' / 'app.json'
TML = 'https://stats.tennismylife.org/data/'
ODDS = 'https://api.the-odds-api.com/v4/sports'
# Poids appris sur 2 240 matchs de 1er tour en Grand Chelem (2017-2025) : rang, forme 3 mois, surface 2 ans
POIDS = (0.4966, 0.2521, 0.6228)
TOURNOIS = [  # clé, nom, surface, dernier jour possible (mois, jour), période
    ('tennis_atp_aus_open_singles', 'Australian Open', 'Hard', (2, 2), 'mi-janvier'),
    ('tennis_atp_french_open', 'Roland Garros', 'Clay', (6, 10), 'fin mai'),
    ('tennis_atp_wimbledon', 'Wimbledon', 'Grass', (7, 14), 'fin juin'),
    ('tennis_atp_us_open', 'US Open', 'Hard', (9, 15), 'fin août'),
]
TIRAGES = {('Australian Open', 2027): '2027-01-14'}


def lire(url):
    q = urllib.request.Request(url, headers={'User-Agent': 'atp-bet-spqr (usage personnel)'})
    with urllib.request.urlopen(q, timeout=60) as r:
        return r.read(), r.headers


def cle_nom(n):
    n = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower()
    return tuple(re.sub(r'[^a-z ]', ' ', n.replace("'", '')).split())


def prochain(jour):
    for y in (jour.year, jour.year + 1):
        for k, nom, surf, (m, d), per in TOURNOIS:
            if jour <= D.date(y, m, d):
                return dict(cle=k, nom=nom, annee=y, surface=surf, periode=per, tirage=TIRAGES.get((nom, y)))


def lignes(texte):
    for r in csv.DictReader(io.StringIO(texte)):
        try:
            d = D.datetime.strptime(r['tourney_date'], '%Y%m%d').date()
        except (KeyError, ValueError, TypeError):
            continue
        if r.get('winner_name') and r.get('loser_name'):
            yield d, r


class Base:
    """Historique des joueurs."""

    def __init__(self):
        self.h, self.rang, self.vus, self.jusqua = {}, {}, set(), None

    def ajoute(self, texte, bilan=True):
        n = 0
        for d, r in lignes(texte):
            for qui in ('winner', 'loser'):  # le classement le plus récent
                k = cle_nom(r[qui + '_name'])
                try:
                    g = int(float(r[qui + '_rank']))
                except (KeyError, ValueError, TypeError):
                    continue
                if k not in self.rang or d >= self.rang[k][0]:
                    self.rang[k] = (d, g, r[qui + '_name'])
            if not bilan or re.search(r'W/?O', (r.get('score') or '').upper()):
                continue
            w, l = cle_nom(r['winner_name']), cle_nom(r['loser_name'])
            sig = (d, r.get('tourney_name'), r.get('round'), frozenset((w, l)))
            if sig in self.vus:  # un tournoi en cours peut figurer dans deux fichiers
                continue
            self.vus.add(sig)
            n += 1
            self.h.setdefault(w, []).append((d, r.get('surface'), 1, r.get('tourney_level')))
            self.h.setdefault(l, []).append((d, r.get('surface'), 0, r.get('tourney_level')))
            self.jusqua = max(self.jusqua or d, d)
        return n

    def trouve(self, nom):
        """Rapproche les noms des deux sources (accents, tirets, ordre, prénoms composés)."""
        k = cle_nom(nom)
        if k in self.rang:
            return k
        s = set(k)
        c = [q for q in self.rang if set(q) == s] or [q for q in self.rang if len(s & set(q)) >= 2 and (s <= set(q) or set(q) <= s)]
        if not c and len(k) > 1:
            c = [q for q in self.rang if q[-1] == k[-1] and q[0][0] == k[0][0]]
        return c[0] if len(c) == 1 else None

    def fiche(self, k, surface, jour):
        h = [x for x in self.h.get(k, []) if (15 if x[3] == 'G' else 0) < (jour - x[0]).days <= 730]
        f = [x[2] for x in h if (jour - x[0]).days <= 92]
        s = [x[2] for x in h if x[1] == surface]
        rg = self.rang.get(k)
        return dict(r=rg[1] if rg and (jour - rg[0]).days < 400 else None, f=[sum(f), len(f) - sum(f)], s=[sum(s), len(s) - sum(s)])


def force(x):
    return (-math.log(x['r'] or 400) * POIDS[0] + (x['f'][0] + 2) / (sum(x['f']) + 4) * 5 * POIDS[1]
            + (x['s'][0] + 4) / (sum(x['s']) + 8) * 5 * POIDS[2])


def proba(a, b):
    return 1 / (1 + math.exp(force(b) - force(a)))


def premier_tour(ev):
    """Garde les matchs dont aucun des deux joueurs n'a encore joué dans le tournoi."""
    vus, ok = set(), []
    for e in sorted(ev, key=lambda e: e['date']):
        j = {cle_nom(e['a']), cle_nom(e['b'])}
        if not j & vus:
            ok.append(e)
        vus |= j
    return ok[:64]


def lit_cotes(e):
    o = {}
    for b in e.get('bookmakers', []):
        for m in b.get('markets', []):
            if m.get('key') == 'h2h':
                p = {x['name']: x['price'] for x in m['outcomes']}
                if e['home_team'] in p and e['away_team'] in p:
                    o[b['key']] = [p[e['home_team']], p[e['away_team']]]
    return o


def cherche_cotes(cle, t, anciens, now):
    """Renvoie (statut, crédits restants, évènements)."""
    ev = {e['id']: e for e in anciens}
    if not cle:
        return 'sans_cle', None, list(ev.values())
    q = urllib.parse.quote(cle)
    try:
        txt, h = lire(f'{ODDS}/?apiKey={q}')  # appel gratuit
        reste = h.get('x-requests-remaining')
        if t['cle'] not in {s['key'] for s in json.loads(txt) if s.get('active')}:
            return 'attente', reste, list(ev.values())
        iso = now.strftime('%Y-%m-%dT%H:%M:%SZ')
        if len(premier_tour(ev.values())) == 64 and all(e['date'] <= iso for e in premier_tour(ev.values())):
            return 'ok', reste, list(ev.values())
        for region in ('fr', 'eu'):
            txt, h = lire(f"{ODDS}/{t['cle']}/odds?apiKey={q}&regions={region}&markets=h2h&oddsFormat=decimal")
            reste, brut = h.get('x-requests-remaining'), json.loads(txt)
            if any(e.get('bookmakers') for e in brut):
                break
        for e in brut:
            if e['commence_time'] <= iso and e['id'] in ev:
                continue  # match commencé : on garde les cotes d'avant-match
            c = {} if e['commence_time'] <= iso else lit_cotes(e)
            ev[e['id']] = dict(id=e['id'], date=e['commence_time'], a=e['home_team'], b=e['away_team'], cotes=c)
        return 'ok' if ev else 'attente', reste, list(ev.values())
    except urllib.error.HTTPError as x:
        print('Cotes : erreur', x.code)
        return {401: 'cle_refusee', 429: 'quota'}.get(x.code, 'erreur'), None, list(ev.values())
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as x:
        print('Cotes : erreur', type(x).__name__)
        return 'erreur', None, list(ev.values())


def construit(base, t, ev, statut, credits, now):
    r1 = premier_tour(ev)
    jour = min((D.date.fromisoformat(e['date'][:10]) for e in r1), default=now.date())
    M, inconnus = [], []
    for e in r1:
        f = []
        for n in (e['a'], e['b']):
            k = base.trouve(n)
            if not k:
                inconnus.append(n)
            f.append(dict(n=n, connu=bool(k), **base.fiche(k or (), t['surface'], jour)))
        M.append(dict(id=e['id'], date=e['date'], a=f[0], b=f[1], p=round(proba(*f), 4), cotes=e['cotes']))
    top = []
    for k, (d, g, n) in base.rang.items():
        if (now.date() - d).days <= 120 and g <= 100:
            x = base.fiche(k, t['surface'], now.date())
            if sum(x['s']) >= 10:
                top.append(dict(n=n, **x, z=force(x)))
    top = sorted(top, key=lambda x: -x.pop('z'))[:20]
    if inconnus:
        print('Joueurs non rapprochés :', ', '.join(inconnus))
    return dict(maj=now.strftime('%Y-%m-%dT%H:%M:%SZ'), statut=statut, credits=credits,
                resultats=base.jusqua.isoformat() if base.jusqua else None,
                tournoi={k: v for k, v in t.items() if k != 'cle'}, matchs=M, forme=top, evenements=ev)


def main():
    now = D.datetime.now(D.timezone.utc)
    t, base = prochain(now.date()), Base()
    y = now.year
    for f in [f'{a}_challenger.csv' for a in (y - 1, y)] + ['challenger_ongoing_tourneys.csv']:
        try:
            base.ajoute(lire(TML + f)[0].decode('utf-8-sig'), bilan=False)
        except (urllib.error.URLError, TimeoutError) as x:
            print(f, 'indisponible', getattr(x, 'code', ''))
    for f in [f'{a}.csv' for a in (y - 2, y - 1, y)] + ['ongoing_tourneys.csv']:
        try:
            print(f, base.ajoute(lire(TML + f)[0].decode('utf-8-sig')), 'matchs')
        except (urllib.error.URLError, TimeoutError) as x:
            print(f, 'indisponible', getattr(x, 'code', ''))
    if len(base.vus) < 2000:
        sys.exit('Résultats insuffisants : on garde les données précédentes.')
    try:
        av = json.loads(SORTIE.read_text())
        anciens = av['evenements'] if (av['tournoi']['nom'], av['tournoi']['annee']) == (t['nom'], t['annee']) else []
    except (OSError, ValueError, KeyError):
        anciens = []
    statut, credits, ev = cherche_cotes(os.environ.get('ODDS_API_KEY', '').strip(), t, anciens, now)
    d = construit(base, t, ev, statut, credits, now)
    SORTIE.write_text(json.dumps(d, ensure_ascii=False, indent=0) + '\n')
    print('Statut :', statut, '| matchs :', len(d['matchs']), '| résultats au', d['resultats'])


if __name__ == '__main__':
    main()
