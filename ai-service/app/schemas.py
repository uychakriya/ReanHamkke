"""Request/response models for the internal Spring Boot -> FastAPI contract (docs/api-contract.md)."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

TutorIntent = Literal[
    "ASK",
    "EXPLAIN",
    "SIMPLIFY",
    "TRANSLATE",
    "EXAMPLES",
    "COMPARE",
    "CORRECT_WRITING",
    "EXPLAIN_WRONG_ANSWER",
]
DocumentType = Literal["SECTION", "VOCABULARY", "GRAMMAR"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)


class UserRef(_Model):
    id: int
    displayName: str | None = Field(default=None, max_length=200)


class LessonRef(_Model):
    id: int
    title: str = Field(max_length=300)
    topic: str | None = Field(default=None, max_length=100)


class HistoryTurn(_Model):
    role: Literal["USER", "ASSISTANT"]
    content: str = Field(max_length=8000)

    @field_validator("role", mode="before")
    @classmethod
    def _upper(cls, v: object) -> object:
        return v.upper() if isinstance(v, str) else v


class Document(_Model):
    type: DocumentType
    id: int
    title: str = Field(default="", max_length=300)
    text: str = Field(default="", max_length=20000)

    @field_validator("type", mode="before")
    @classmethod
    def _upper(cls, v: object) -> object:
        return v.upper() if isinstance(v, str) else v


class TutorRequest(_Model):
    user: UserRef | None = None
    language: str = Field(default="Korean", max_length=50)
    level: str | None = Field(default=None, max_length=50)
    course: str | None = Field(default=None, max_length=300)
    lesson: LessonRef | None = None
    selectedText: str | None = Field(default=None, max_length=1000)
    question: str = Field(min_length=1, max_length=1000)
    intent: TutorIntent = "ASK"
    learnerAnswer: str | None = Field(default=None, max_length=1000)
    history: list[HistoryTurn] = Field(default_factory=list, max_length=50)
    documents: list[Document] = Field(default_factory=list, max_length=50)

    @field_validator("intent", mode="before")
    @classmethod
    def _intent(cls, v: object) -> object:
        if v is None:
            return "ASK"
        return v.upper() if isinstance(v, str) else v

    @field_validator("selectedText", "learnerAnswer", mode="after")
    @classmethod
    def _empty_to_none(cls, v: str | None) -> str | None:
        return v or None


class SourceId(BaseModel):
    type: DocumentType
    id: int


class TutorResponse(BaseModel):
    lessonBased: str | None
    aiGenerated: str | None
    practiceQuestion: str | None
    sourceIds: list[SourceId]
    provider: str
    model: str
    devAdapter: bool


class HealthResponse(BaseModel):
    status: str
    provider: str
    model: str
    devAdapter: bool
