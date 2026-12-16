"""
Machine translation for text that people write (report titles, descriptions, comments, notes).

The interface itself is translated by hand in the frontend dictionaries. But nobody can write
a dictionary for what citizens type, so that text goes through a translation service:

    MyMemory (https://mymemory.translated.net): free, no API key, supports Nepali.

Every result is saved in the Translation table, so each sentence is translated ONCE and then
served from our own database (fast, and it keeps us far below the service's daily limit).
If the service is down or the limit is reached, the original text is returned unchanged:
translation must never break the page.
"""
import hashlib
import json
import logging
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from .models import Translation

logger = logging.getLogger(__name__)

LANGUAGES = ('en', 'ne')
SERVICE_URL = 'https://api.mymemory.translated.net/get'
CHUNK = 450  # the service accepts up to 500 BYTES per request: 450 English letters (1 byte each)
CHUNK_NE = 150  # ...but only about 150 Devanagari letters (3 bytes each in UTF-8)
DEVANAGARI = re.compile(r'[\u0900-\u097F]')
LETTER = re.compile(r'[A-Za-z\u0900-\u097F]')
WORD = re.compile(r'[a-z]{2,}')  # a real English word, not just capitals like CP


def detect_language(text):
    """'ne' if most letters are Devanagari, else 'en'. Good enough for these two languages."""
    letters = LETTER.findall(text)
    if not letters or not (DEVANAGARI.search(text) or WORD.search(text)):
        return None  # numbers, case IDs like CP-00012, emoji: nothing to translate
    devanagari = sum(1 for ch in letters if DEVANAGARI.match(ch))
    return 'ne' if devanagari / len(letters) > 0.5 else 'en'


def _hash(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def _chunks(text, limit=CHUNK):
    """Split long text at sentence ends (or spaces) into pieces the service accepts."""
    pieces, current = [], ''
    for sentence in re.split(r'(?<=[.!?।])\s+', text):
        while len(sentence) > limit:  # one very long sentence: cut at a space
            cut = sentence.rfind(' ', 0, limit)
            cut = cut if cut > 0 else limit
            pieces.append(sentence[:cut])
            sentence = sentence[cut:].lstrip()
        if current and len(current) + 1 + len(sentence) > limit:
            pieces.append(current)
            current = sentence
        else:
            current = f'{current} {sentence}'.strip()
    if current:
        pieces.append(current)
    return pieces


def call_service(text, source, target):
    """Translate one piece of text. Raises on any failure (the caller falls back to the original)."""
    query = urllib.parse.urlencode({'q': text, 'langpair': f'{source}|{target}'})
    request = urllib.request.Request(f'{SERVICE_URL}?{query}', headers={'User-Agent': 'CivicProof/1.0'})
    with urllib.request.urlopen(request, timeout=8) as response:
        data = json.loads(response.read().decode('utf-8'))
    if data.get('responseStatus') != 200 or data.get('quotaFinished'):
        raise RuntimeError(f"translation service: {data.get('responseDetails') or data.get('responseStatus')}")
    return data['responseData']['translatedText']


def translate_texts(texts, target):
    """
    {original: translation} for each text. Text already in the target language comes back
    as it is. Saved translations come from the database; the rest from the service.
    """
    result = {}
    todo = {}
    for text in set(texts):
        source = detect_language(text)
        if source is None or source == target:
            result[text] = text
        else:
            todo[_hash(text)] = (text, source)

    saved = Translation.objects.filter(source_hash__in=todo.keys(), target=target)
    for row in saved:
        result[row.source_text] = row.translated_text
        todo.pop(row.source_hash, None)

    # Ask the service for several texts at the same time (each call waits on the network),
    # then save the answers here, in this thread
    def work(item):
        key, (text, source) = item
        try:
            limit = CHUNK_NE if source == 'ne' else CHUNK
            return key, text, ' '.join(call_service(piece, source, target) for piece in _chunks(text, limit))
        except Exception as error:  # network down, daily limit, bad answer: show the original
            logger.warning('Translation failed, showing original: %s', error)
            return key, text, None

    with ThreadPoolExecutor(max_workers=6) as pool:
        for key, text, translated in pool.map(work, todo.items()):
            if translated is None:
                result[text] = text  # not saved, so it is tried again next time
                continue
            Translation.objects.get_or_create(
                source_hash=key, target=target,
                defaults={'source_text': text, 'translated_text': translated})
            result[text] = translated
    return result
