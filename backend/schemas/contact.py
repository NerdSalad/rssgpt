from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


class ContactMessageRequest(BaseModel):
    """One submission from the landing page contact form."""

    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    message: str = Field(min_length=10, max_length=5000)
    address: Optional[str] = Field(default=None, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=40)
    # Hidden field. A person never sees it, so anything here came from a bot
    # filling every input on the page. Cheaper and quieter than a captcha.
    website: Optional[str] = Field(default=None, max_length=200)


class ContactMessageResponse(BaseModel):
    message: str


# ── RSS-GPT forms ───────────────────────────────────────────────────────────
# One request shape for every public form: Contact, Join, Donate, and the
# role-change request in Settings. `kind` names the form; the extra fields are
# only filled by the forms that ask for them.

ContactKind = Literal["contact", "join", "donate", "role_change"]


class RssContactRequest(BaseModel):
    kind: ContactKind = "contact"
    name: str = Field(min_length=2, max_length=120)
    # Many karyakartas reach us by phone first, so either one will do.
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, pattern=r"^[6-9]\d{9}$")
    state: Optional[str] = Field(default=None, max_length=80)
    city: Optional[str] = Field(default=None, max_length=80)
    # Join: how they want to help. Donate: an amount they have in mind.
    help: Optional[str] = Field(default=None, max_length=120)
    amount: Optional[str] = Field(default=None, max_length=40)
    message: str = Field(default="", max_length=3000)
    # Honeypot, as on ContactMessageRequest.
    website: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def _reachable(self) -> "RssContactRequest":
        if not self.email and not self.phone:
            raise ValueError("Give an email address or a phone number.")
        # The contact form is only a message; the others can be details alone.
        if self.kind in ("contact", "role_change") and len(self.message.strip()) < 10:
            raise ValueError("Write a message of at least 10 characters.")
        return self


# ── Corpus contributions ────────────────────────────────────────────────────
# A book (or other material) offered for the Dalit corpus. The file goes
# straight from the browser to S3 with a presigned upload, because a book is
# usually larger than the 10 MB the API gateway accepts in one request; this
# API only hands out the upload and records the submission afterwards.

class CorpusUploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_type: str = Field(default="application/octet-stream", max_length=120)
    size: int = Field(gt=0)


class CorpusUploadResponse(BaseModel):
    url: str
    fields: dict
    key: str
    max_bytes: int


class CorpusContributionRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    title: str = Field(min_length=2, max_length=300)
    author: Optional[str] = Field(default=None, max_length=200)
    language: Optional[str] = Field(default=None, max_length=60)
    description: Optional[str] = Field(default=None, max_length=3000)
    rights_confirmed: bool = False
    file_key: str = Field(min_length=10, max_length=400)
    file_name: str = Field(min_length=1, max_length=200)
    website: Optional[str] = Field(default=None, max_length=200)   # honeypot
