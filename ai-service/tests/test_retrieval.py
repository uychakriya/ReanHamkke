from app.retrieval import LexicalRetriever, features
from app.schemas import Document

from .conftest import DOCUMENTS

DOCS = [Document(**d) for d in DOCUMENTS]


def test_doc_containing_selected_sentence_ranks_first():
    ranked = LexicalRetriever().retrieve(
        "Why do we use 는 in 저는 학생이에요?", "저는 학생이에요.", DOCS, top_k=4
    )
    assert (ranked[0].document.type, ranked[0].document.id) == ("SECTION", 13)
    assert ranked[0].contains_selection
    assert len(ranked) <= 4


def test_selection_boost_beats_lexical_score():
    # The selection is only in the vocabulary doc; the question matches the grammar doc better.
    ranked = LexicalRetriever().retrieve(
        "topic particle 은 는 topic particle", "학생 (haksaeng)", DOCS, top_k=3
    )
    assert ranked[0].document.id == 30


def test_grammar_question_without_selection_finds_pattern():
    ranked = LexicalRetriever().retrieve("When do I use 은 or 는?", None, DOCS, top_k=3)
    assert 12 in [sd.document.id for sd in ranked]


def test_hangul_ngrams():
    f = features("저는 학생")
    assert f["1:는"] == 1 and f["2:저는"] == 1 and f["3:학생"] == 0 and f["2:학생"] == 1


def test_unmatched_query_falls_back_to_lesson_order():
    ranked = LexicalRetriever().retrieve("xyzzy", None, DOCS, top_k=2)
    assert [sd.document.id for sd in ranked] == [11, 12]
    assert not any(sd.matched for sd in ranked)
