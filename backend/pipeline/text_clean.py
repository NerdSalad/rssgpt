"""
Text tidying shared by the post writer and the news API, with no heavy imports.
"""
import re


def strip_ai_tells(text: str) -> str:
    """
    Remove the em dash habit from generated posts.

    The prompt forbids it, but instructions on punctuation are followed
    inconsistently, and a single stray dash is enough to make a post read as
    machine-written. Substituting deterministically is more reliable than
    asking again: an em dash used parenthetically reads correctly as a comma,
    and one used as a sentence break reads correctly as a full stop.
    """
    if not text:
        return text
    # A range between numbers is a hyphen, not a pause: "110–157" stays a range.
    out = re.sub(r"(?<=\d)[ \t]*[—–][ \t]*(?=\d)", "-", text)
    # A dash at the start or end of a line has nothing to join: it just goes.
    out = re.sub(r"(?m)^[ \t]*[—–][ \t]*|[ \t]*[—–][ \t]*$", "", out)
    # " word — word "  ->  " word, word ". Spaces and tabs only around the dash:
    # \s would swallow a line break and weld two lines of a couplet together.
    out = re.sub(r"[ \t]*[—–][ \t]*", ", ", out)
    # Tidy the artefacts that substitution can create.
    out = re.sub(r",\s*,", ",", out)
    out = re.sub(r"\s+,", ",", out)
    out = re.sub(r",(\s*)([.!?।])", r"\2", out)
    # A comma directly before a closing quote or bracket reads wrong. Match only
    # when the comma abuts the quote: with whitespace between them the quote is
    # opening, not closing, and stripping there welds the words together
    # (`कह दीजिए — "देश` became `कह दीजिए"देश`).
    out = re.sub(r",([\"'’”)\]])", r"\1", out)
    return out


def no_dashes(text: str | None) -> str | None:
    """
    A story's headline or summary without the em dash. A Sangh summary ends
    with its quote and the speaker, `“…” — name`: that becomes `“…” (name)`.
    """
    if not text:
        return text
    out = re.sub(r"([”\"])[ \t]*[—–][ \t]*([^\n]+)$", r"\1 (\2)", text.rstrip())
    return strip_ai_tells(out)
