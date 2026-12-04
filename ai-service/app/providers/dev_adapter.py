"""Development adapter: no language model, answers are assembled from the lesson content only.

It is deterministic and honest: it quotes the retrieved lesson passages that best match the
question/selection, never invents examples (`aiGenerated` is always null) and says plainly
that no AI model is configured.
"""

from __future__ import annotations

from ..retrieval import ScoredDocument, best_sentences, features
from ..schemas import TutorRequest
from .base import Draft, Provider

DEV_NOTE = (
    "(Development adapter: no AI model is configured, so this answer is assembled "
    "from your lesson content only.)"
)

_LEADS = {
    "ASK": "Here is what your lesson says about this:",
    "EXPLAIN": "Here is how your lesson explains this:",
    "SIMPLIFY": "The key points from your lesson:",
    "TRANSLATE": "Your lesson has these passages with meanings and translations:",
    "EXAMPLES": "Examples from your lesson:",
    "COMPARE": "Your lesson covers the points to compare here:",
    "CORRECT_WRITING": "I can't check writing without an AI model, but these lesson passages cover the pattern you used:",
    "EXPLAIN_WRONG_ANSWER": "Compare your answer with what the lesson says:",
}


class DevAdapter(Provider):
    name = "dev-adapter"
    model = "none"
    dev_adapter = True

    def __init__(self, max_documents: int = 3) -> None:
        self.max_documents = max_documents

    def compose(self, req: TutorRequest, retrieved: list[ScoredDocument]) -> Draft:
        matched = [sd for sd in retrieved if sd.matched][: self.max_documents]
        lesson = f' "{req.lesson.title}"' if req.lesson else ""
        lines: list[str] = []

        if not matched:
            lines.append(
                f"I couldn't find a passage in your lesson{lesson} that matches this question. "
                "Try selecting the word or sentence you are asking about, or rephrase the question "
                "using words from the lesson."
            )
            lines += ["", DEV_NOTE]
            return Draft("\n".join(lines))

        lines.append(f"From your lesson{lesson} — {_LEADS[req.intent]}")
        if req.intent == "EXPLAIN_WRONG_ANSWER" and req.learnerAnswer:
            lines.append(f"Your answer was: {req.learnerAnswer}")
        lines.append("")

        query = features(req.question, drop_stopwords=True)
        if req.selectedText:
            query.update(features(req.selectedText))
        for sd in matched:
            excerpt = best_sentences(sd.document.text, query)
            title = sd.document.title or sd.document.type.title()
            lines.append(f"• {title}: {excerpt}" if excerpt else f"• {title}")

        if req.selectedText:
            holders = [sd.document.title or sd.document.type.title() for sd in matched if sd.contains_selection]
            if holders:
                lines += ["", f'Your selection "{req.selectedText}" appears in: {", ".join(holders)}.']

        lines += ["", DEV_NOTE]
        return Draft(
            lesson_based="\n".join(lines),
            ai_generated=None,
            practice_question=None,
            source_ids=[(sd.document.type, sd.document.id) for sd in matched],
        )
