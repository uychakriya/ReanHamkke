"""Retrieval over the curated lesson documents Spring Boot sends with each request.

The default retriever is dependency-free lexical scoring (BM25-style) over features that work
for both English and Hangul: whole Latin words, plus Hangul character unigrams, bigrams and
trigrams (Korean attaches particles to words, so 저는 / 는 / 학생이에요 need sub-word matching).
Documents that contain the learner's selected text get a strong boost.

A vector retriever (e.g. pgvector) can be added by implementing the `Retriever` protocol.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from typing import Protocol, Sequence

from .schemas import Document

_HANGUL = re.compile(r"[가-힣ᄀ-ᇿ㄰-㆏]+")
_LATIN_WORD = re.compile(r"[a-z0-9]+(?:'[a-z]+)?")
_NON_TEXT = re.compile(r"[\s\W_]+", re.UNICODE)

_STOPWORDS = frozenset(
    """a an the and or but if of to in on at for with by from as is are was were be been being
    do does did doing done we you i me my our your it its this that these those there here
    what why how when where which who whom can could should would will shall may might must
    use used using mean means meaning please tell explain say said about into than then so
    not no yes just also very more most some any""".split()
)

# Feature weights: longer Hangul n-grams are more specific than single syllables.
_W_WORD = 1.0
_W_UNI = 0.35
_W_BI = 1.0
_W_TRI = 1.3
_W_TOKEN = 3.0


def normalize(text: str) -> str:
    return unicodedata.normalize("NFC", text or "").lower()


def features(text: str, *, drop_stopwords: bool = False) -> Counter[str]:
    """Weighted lexical features for `text`."""
    text = normalize(text)
    feats: Counter[str] = Counter()
    for word in _LATIN_WORD.findall(text):
        if drop_stopwords and word in _STOPWORDS:
            continue
        if len(word) > 1 or word.isdigit():
            feats["w:" + word] += 1
    for run in _HANGUL.findall(text):
        # The whole Hangul token: a particle or word written on its own ("는", "은/는", "학생")
        # is usually exactly what the learner is asking about.
        feats["t:" + run] += 1
        for i, ch in enumerate(run):
            feats["1:" + ch] += 1
            if i + 1 < len(run):
                feats["2:" + run[i : i + 2]] += 1
            if i + 2 < len(run):
                feats["3:" + run[i : i + 3]] += 1
    return feats


def _weight(feature: str) -> float:
    return {"w": _W_WORD, "1": _W_UNI, "2": _W_BI, "3": _W_TRI, "t": _W_TOKEN}[feature[0]]


def compact(text: str) -> str:
    """Lowercased text with whitespace and punctuation removed, for containment checks."""
    return _NON_TEXT.sub("", normalize(text))


@dataclass(frozen=True)
class ScoredDocument:
    document: Document
    score: float
    contains_selection: bool

    @property
    def matched(self) -> bool:
        return self.score > 0 or self.contains_selection


class Retriever(Protocol):
    def retrieve(
        self,
        question: str,
        selected_text: str | None,
        documents: Sequence[Document],
        top_k: int,
    ) -> list[ScoredDocument]:
        """Return up to `top_k` documents, most relevant first."""
        ...


class LexicalRetriever:
    """BM25-style scoring over word + Hangul n-gram features, with a selected-text boost."""

    k1 = 1.2
    b = 0.75
    title_repeat = 2  # titles count twice

    def score_all(
        self, question: str, selected_text: str | None, documents: Sequence[Document]
    ) -> list[ScoredDocument]:
        if not documents:
            return []
        query = features(question, drop_stopwords=True)
        if selected_text:
            # Union, not sum: the question often repeats the selection verbatim.
            for feat, count in features(selected_text, drop_stopwords=True).items():
                query[feat] = max(query[feat], count)

        doc_feats = [
            features(((d.title + "\n") * self.title_repeat) + d.text) for d in documents
        ]
        lengths = [sum(f.values()) or 1 for f in doc_feats]
        avg_len = sum(lengths) / len(lengths)
        n = len(documents)
        df: Counter[str] = Counter()
        for f in doc_feats:
            df.update(f.keys())

        sel = compact(selected_text) if selected_text else ""
        scored: list[ScoredDocument] = []
        for doc, feats, length in zip(documents, doc_feats, lengths):
            s = 0.0
            for feat, qtf in query.items():
                tf = feats.get(feat, 0)
                if not tf:
                    continue
                idf = math.log(1 + (n - df[feat] + 0.5) / (df[feat] + 0.5))
                norm_tf = tf * (self.k1 + 1) / (tf + self.k1 * (1 - self.b + self.b * length / avg_len))
                s += _weight(feat) * idf * norm_tf * (1 + math.log(qtf))
            contains = bool(sel) and sel in compact(doc.title + " " + doc.text)
            scored.append(ScoredDocument(doc, s, contains))
        return scored

    def retrieve(
        self,
        question: str,
        selected_text: str | None,
        documents: Sequence[Document],
        top_k: int,
    ) -> list[ScoredDocument]:
        scored = self.score_all(question, selected_text, documents)
        # Stable sort: selection-containing docs first, then by score; ties keep lesson order.
        ranked = sorted(scored, key=lambda sd: (sd.contains_selection, sd.score), reverse=True)
        matched = [sd for sd in ranked if sd.matched]
        if matched:
            return matched[:top_k]
        # Nothing matched lexically: fall back to the first documents in lesson order so the
        # tutor still sees the lesson it is being asked about (flagged as unmatched).
        return list(scored[:top_k])


def best_sentences(text: str, query: Counter[str], limit: int = 2, max_chars: int = 320) -> str:
    """Pick the sentences of `text` that overlap most with `query`, kept in original order."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?。])\s+(?=[A-Z\uac00-\ud7a3\"'(])|\n+", text) if p.strip()]
    if not parts:
        return ""
    if len(parts) <= limit:
        chosen = parts
    else:
        def overlap(p: str) -> float:
            f = features(p)
            return sum(_weight(k) * min(v, f.get(k, 0)) for k, v in query.items())

        scores = [overlap(p) for p in parts]
        top = sorted(range(len(parts)), key=lambda i: scores[i], reverse=True)[:limit]
        if all(scores[i] == 0 for i in top):
            top = list(range(limit))
        chosen = [parts[i] for i in sorted(top)]
    out = " ".join(chosen)
    if len(out) > max_chars:
        out = out[: max_chars - 1].rstrip() + "…"
    return out
