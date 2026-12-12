"""Render the JobDesk résumé using the reference PDF's typography and geometry."""
import io
import re
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

FONTS = Path(__file__).with_name("fonts")
HEADING = "Carlito-Bold"
BODY = "LiberationSerif-Regular"
BOLD = "LiberationSerif-Bold"
for name in (HEADING, BODY, BOLD):
    pdfmetrics.registerFont(TTFont(name, str(FONTS / f"{name}.ttf")))

WIDTH, HEIGHT = 595.304, 841.89
LEFT, RIGHT = 48.3, 547.05
SIZE, LEADING = 10.5, 12.45

SECTIONS = (
    ("education", "EDUCATION"),
    ("experience", "PROFESSIONAL EXPERIENCE"),
    ("projects", "PROJECTS"),
    ("skills", "TECHNICAL SKILLS"),
    ("activities", "CAMPUS ACTIVITIES AND TRAINING"),
)


def wrap(text, font, size, width, first_width=None):
    lines = []
    limit = width if first_width is None else first_width
    remaining = text.strip()
    while remaining:
        line = ""
        for match in re.finditer(r"[^\s-]+-?|[-]+", remaining):
            candidate = remaining[:match.end()]
            if pdfmetrics.stringWidth(candidate, font, size) > limit:
                break
            line = candidate
        if not line:
            split_at = 1
            while split_at < len(remaining) and pdfmetrics.stringWidth(remaining[:split_at + 1], font, size) <= limit:
                split_at += 1
            line = remaining[:split_at]
        lines.append(line)
        remaining = remaining[len(line):].lstrip()
        limit = width
    return lines


class ResumePage:
    def __init__(self, destination):
        self.pdf = Canvas(destination, pagesize=(WIDTH, HEIGHT), initialFontName=BODY, invariant=True)
        self.y = 61.8

    def reserve(self, points):
        if self.y + points > HEIGHT - 48:
            self.pdf.showPage()
            self.y = 48

    def text(self, text, x, font=BODY, size=SIZE, alignment="left"):
        self.pdf.setFont(font, size)
        if alignment == "center":
            self.pdf.drawCentredString(x, HEIGHT - self.y, text)
        elif alignment == "right":
            self.pdf.drawRightString(x, HEIGHT - self.y, text)
        else:
            self.pdf.drawString(x, HEIGHT - self.y, text)

    def header(self, name, contact):
        for line in wrap(name.upper(), HEADING, 21, RIGHT - LEFT):
            self.text(line, WIDTH / 2, HEADING, 21, "center")
            self.y += 23
        self.y -= 5.8
        for line in wrap(contact, BODY, 10, RIGHT - LEFT):
            self.text(line, WIDTH / 2, BODY, 10, "center")
            self.y += 12.45
        self.y += 6.55

    def section(self, title, first_line_gap):
        self.reserve(36)
        self.text(title, LEFT, HEADING, 11)
        self.pdf.setStrokeGray(0.2)
        self.pdf.setLineWidth(0.6)
        rule_y = HEIGHT - self.y - 4.25
        self.pdf.line(LEFT, rule_y, RIGHT, rule_y)
        self.y += first_line_gap

    def entry(self, heading):
        title, _, date = heading.partition(" || ")
        date_width = pdfmetrics.stringWidth(date, HEADING, SIZE) + 12 if date else 0
        lines = wrap(title, HEADING, SIZE, RIGHT - LEFT, RIGHT - LEFT - min(date_width, 150))
        if date_width > 150:
            lines = wrap(f"{title} | {date}", HEADING, SIZE, RIGHT - LEFT)
            date = ""
        self.reserve(LEADING * len(lines) + 14)
        for index, line in enumerate(lines):
            self.text(line, LEFT, HEADING)
            if index == 0 and date:
                self.text(date, RIGHT, HEADING, alignment="right")
            self.y += LEADING
        self.y += 2

    def paragraph(self, line):
        bullet = line.startswith(("- ", "• "))
        label, delimiter, content = line.partition(" :: ") if not bullet else ("", "", line[2:])
        if not delimiter and not bullet:
            content = line
            label = ""
        x = 60.6 if bullet else LEFT
        if label and pdfmetrics.stringWidth(label, BOLD, SIZE) + 6 >= (RIGHT - LEFT) / 2:
            self.entry(label)
            label = ""
        prefix = pdfmetrics.stringWidth(label, BOLD, SIZE) + 6 if label else 0
        lines = wrap(content, BODY, SIZE, RIGHT - x, RIGHT - x - prefix) or [""]
        self.reserve(0)
        if bullet:
            self.pdf.circle(53, HEIGHT - self.y + 2.65, 1.55, stroke=0, fill=1)
        if label:
            self.text(label, x, BOLD)
        for index, row in enumerate(lines):
            self.reserve(0)
            self.text(row, x + (prefix if index == 0 else 0))
            self.y += LEADING
        if not bullet:
            self.y += 1.5


def render_resume(source):
    buffer = io.BytesIO()
    page = ResumePage(buffer)
    page.header(source["name"], source.get("contact", ""))
    for key, title in SECTIONS:
        lines = [line.strip() for line in source.get(key, "").splitlines() if line.strip()]
        if key == "activities" and source.get("languages", "").strip():
            lines.append("Languages :: " + " ".join(source["languages"].split()))
        if not lines:
            continue
        page.section(title, 16.25 if key == "skills" else 18)
        for index, line in enumerate(lines):
            if line.startswith("# "):
                if index and lines[index - 1].startswith(("- ", "• ")):
                    page.y += 3.2
                page.entry(line[2:])
            else:
                if key in {"experience", "projects"} and not line.startswith(("- ", "• ")):
                    line = "- " + line
                page.paragraph(line)
        page.y += 6.65 if lines[-1].startswith(("- ", "• ")) else 5.15
    page.pdf.save()
    return buffer.getvalue()
