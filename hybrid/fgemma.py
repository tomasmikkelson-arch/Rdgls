"""FunctionGemma 270M: вибір однієї дозволеної функції зі строго обмеженими слотами (етап 2h).
Модель не пише тексту відповіді. Декодування обмежене: на кожному кроці дозволені лише токени, що продовжують один із дозволених варіантів,
тож вихід завжди валідний, а ймовірність слота це частка серед дозволених варіантів. Мережа не потрібна."""
import time, numpy as np

LET = 'ABCDEFGH'
ASPECTS = ['who', 'head', 'founder', 'created', 'contact', 'site', 'owner', 'money', 'rules', 'count', 'who_makes', 'how_to_join', 'why', 'compare', 'list', 'law', 'steps', 'number', 'period', 'relation', 'more', 'other']
INTENTS = ['person', 'org', 'project', 'imi', 'stats', 'rights', 'standards', 'search', 'bot', 'other']
STATES = ['active', 'ambiguous', 'closed']
E = '<escape>'
_en = lambda xs: '[' + ','.join(E + x + E for x in xs) + ']'
_p = lambda name, d, enum: f"{name}:{{description:{E}{d}{E},enum:{_en(enum)},type:{E}STRING{E}}}"
DECL = ''.join(f"<start_function_declaration>declaration:{n}{{description:{E}{d}{E},parameters:{{properties:{{{','.join(p)}}},required:{_en(r)},type:{E}OBJECT{E}}}}}<end_function_declaration>" for n, d, p, r in [
    ('show_topic', 'Answer the message with one topic from the list', [_p('aspect', 'What exactly is asked', ASPECTS), _p('follow', 'Whether the message continues the current subject', ['yes', 'no']), _p('intent', 'Kind of question', INTENTS), _p('topic', 'Letter of the topic', list(LET))], ['aspect', 'follow', 'intent', 'topic']),
    ('safety_help', 'Somebody is threatened, attacked, followed, missing or hurt', [_p('state', 'State of the event', STATES)], ['state']),
    ('small_talk', 'Greeting, thanks, joke, emotion, chat; nothing to look up', [], []),
    ('no_topic', 'A question, but none of the topics answers it', [], [])])
PREFIX = '<bos><start_of_turn>developer\nYou are a model that can do function calling with the following functions' + DECL + '<end_of_turn>\n'

# стислий опис тих самих функцій для донавченої моделі: переліки значень вона вже знає з навчання, а обмежене декодування не дасть вийти за них
_D = lambda n, d, r: f"<start_function_declaration>declaration:{n}{{description:{E}{d}{E},parameters:{{required:{_en(r)},type:{E}OBJECT{E}}}}}<end_function_declaration>"
SHORT = '<bos><start_of_turn>developer\nYou are a model that can do function calling with the following functions' + _D('show_topic', 'Answer with one topic from the list', ['aspect', 'follow', 'intent', 'topic']) + _D('safety_help', 'Somebody is in danger', ['state']) + _D('small_talk', 'Nothing to look up', []) + _D('no_topic', 'No topic fits', []) + '<end_of_turn>\n'

def user(text, cands, target='', prev=''):
    """cands: [(id, назва)], не більше 8"""
    c = lambda s, n: ' '.join(str(s).replace('<', ' ').replace('>', ' ').split())[:n]
    return ('<start_of_turn>user\n' + (f'Subject: {c(target, 60)}\n' if target else '') + (f'Before: {c(prev, 140)}\n' if prev else '') + 'Topics:\n' + ''.join(f'{LET[i]}. {c(t, 60)}\n' for i, (_, t) in enumerate(cands[:8])) + f'Message: {c(text, 400)}<end_of_turn>\n<start_of_turn>model\n')

def call(fn, **a):
    return '<start_function_call>call:' + fn + '{' + ','.join(f'{k}:{E}{v}{E}' for k, v in sorted(a.items())) + '}<end_function_call>'

class FG:
    def __init__(s, path, threads=2, n_ctx=1536, short=True):
        import llama_cpp; s.L = llama_cpp; s.m = llama_cpp.Llama(path, n_ctx=n_ctx, n_batch=512, n_threads=threads, n_threads_batch=threads, verbose=False)
        s.tok = lambda t: s.m.tokenize(t.encode(), add_bos=False, special=True); s.pre = s.tok(SHORT if short else PREFIX); s.m.reset(); s.m.eval(s.pre); s.cache = {}
    def _rewind(s, n): s.m._ctx.kv_cache_seq_rm(-1, n, -1); s.m.n_tokens = n
    def _logits(s): return np.ctypeslib.as_array(s.L.llama_get_logits_ith(s.m.ctx, -1), shape=(s.m.n_vocab(),))
    def _pick(s, opts, tail):
        """жадібний вибір варіанта з opts; tail: спільний хвіст, щоб межі токенів були природні. Повертає (варіант, ймовірності)"""
        T = s.cache.setdefault((tuple(opts), tail), {o: s.tok(o + tail) for o in opts}); live = dict(T); k = 0; probs = {o: 1.0 for o in opts}
        while len(live) > 1:
            nx = {o: t[k] for o, t in live.items()}; ids = sorted(set(nx.values())); lg = s._logits()[ids].astype(np.float64); p = np.exp(lg - lg.max()); p /= p.sum(); P = dict(zip(ids, p))
            for o in live: probs[o] *= P[nx[o]]
            b = ids[int(p.argmax())]
            for o in opts:
                if o in live and nx[o] != b: live.pop(o)
            s.m.eval([b]); k += 1
        o = next(iter(live)); rest = T[o][k:]
        if rest: s.m.eval(rest)
        return o, probs
    def interpret(s, text, cands, target='', prev=''):
        t0 = time.perf_counter(); s._rewind(len(s.pre)); s.m.eval(s.tok(user(text, cands, target, prev)) + s.tok('<start_function_call>call:'))
        fn, pf = s._pick(['show_topic', 'safety_help', 'small_talk', 'no_topic'] if cands else ['safety_help', 'small_talk', 'no_topic'], '{'); r = {'fn': fn, 'p': {k: round(v, 4) for k, v in pf.items()}}
        slot = lambda name, opts, end: s._pick(opts, E + end + ('' if end == '}' else ''))
        if fn == 'show_topic':
            s.m.eval(s.tok('aspect:' + E)); a, pa = s._pick(ASPECTS, E); s.m.eval(s.tok(',follow:' + E)); f, pw = s._pick(['yes', 'no'], E); s.m.eval(s.tok(',intent:' + E)); i, pi = s._pick(INTENTS, E); s.m.eval(s.tok(',topic:' + E)); t, pt = s._pick(list(LET[:len(cands)]), E)
            r.update(aspect=a, p_aspect=round(pa[a], 4), follow=f == 'yes', intent=i, p_intent=round(pi[i], 4), topic=cands[LET.index(t)][0], p_topic=round(pt[t], 4), topics=[(cands[LET.index(k)][0], round(v, 4)) for k, v in sorted(pt.items(), key=lambda x: -x[1])])
        elif fn == 'safety_help': s.m.eval(s.tok('state:' + E)); st, ps = s._pick(STATES, E); r.update(state=st, p_state=round(ps[st], 4))
        r['ms'] = round((time.perf_counter() - t0) * 1000, 1); return r
