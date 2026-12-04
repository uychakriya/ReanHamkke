import asyncio
import json

from app.retrieval import LexicalRetriever
from app.schemas import Document, TutorRequest
from app.tutor import build_prompt, parse_model_output

from .conftest import DOCUMENTS, make_request

RETRIEVED = LexicalRetriever().retrieve(
    "Why do we use 는 in 저는 학생이에요?", "저는 학생이에요.", [Document(**d) for d in DOCUMENTS], 4
)


def test_parse_valid_json_filters_unknown_sources():
    text = json.dumps({
        "lessonBased": "는 marks the topic.",
        "aiGenerated": "Example: 친구는 의사예요.",
        "practiceQuestion": "Which particle follows 저?",
        "sourceIds": [{"type": "SECTION", "id": 12}, {"type": "SECTION", "id": 999}, "SECTION:13"],
    }, ensure_ascii=False)
    d = parse_model_output("```json\n" + text + "\n```", RETRIEVED)
    assert d.lesson_based == "는 marks the topic."
    assert d.ai_generated.startswith("Example")
    assert d.source_ids == [("SECTION", 12), ("SECTION", 13)]


def test_parse_json_embedded_in_prose():
    d = parse_model_output('Sure! {"lessonBased": "ok", "aiGenerated": null, "sourceIds": []} hope it helps', RETRIEVED)
    assert d.lesson_based == "ok" and d.ai_generated is None and d.practice_question is None


def test_parse_fallback_on_non_json():
    raw = "는 is the topic particle; {not json"
    d = parse_model_output(raw, RETRIEVED)
    assert d.lesson_based == raw
    assert d.source_ids == [] and d.ai_generated is None


def test_prompt_contains_only_retrieved_docs_and_history():
    history = [{"role": "USER", "content": f"q{i}"} if i % 2 == 0 else {"role": "ASSISTANT", "content": f"a{i}"}
               for i in range(10)]
    req = TutorRequest(**make_request(history=history, intent="EXPLAIN_WRONG_ANSWER", learnerAnswer="저은"))
    system, messages = build_prompt(req, RETRIEVED[:2], history_turns=6)
    assert "lessonBased" in system and "Never create lessons" in system
    last = messages[-1]["content"]
    assert messages[0]["role"] == "user"
    assert all(messages[i]["role"] != messages[i + 1]["role"] for i in range(len(messages) - 1))
    assert "q0" not in json.dumps(messages, ensure_ascii=False)  # only the last 6 turns
    assert "Learner's answer: 저은" in last
    ids = [f'id="{sd.document.id}"' for sd in RETRIEVED[:2]]
    assert all(i in last for i in ids)
    kept = {sd.document.id for sd in RETRIEVED[:2]}
    for d in DOCUMENTS:
        if d["id"] not in kept:
            assert f'id="{d["id"]}"' not in last  # only retrieved docs reach the prompt
