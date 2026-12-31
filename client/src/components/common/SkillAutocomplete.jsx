import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SKILL_SUGGESTIONS } from '../../constants/skills';

const parseValue = (value) => {
  const list = Array.isArray(value)
    ? value
    : String(value || '').split(',');
  const seen = new Set();
  return list
    .map((item) => String(item || '').trim())
    .filter((item) => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

/**
 * Tags input with skill autocomplete.
 * `value` may be a comma-separated string or an array; `onChange` receives
 * the same type, so existing form state and API payloads keep working.
 * Typing even one letter (e.g. "H") suggests matches (e.g. "HTML").
 * Pick with click, Enter or Tab; arrow keys navigate; Esc closes.
 * A custom skill not in the list can still be added with Enter/comma.
 */
export default function SkillAutocomplete({
  id,
  value,
  onChange,
  placeholder = 'Type a skill, e.g. HTML',
  suggestions = SKILL_SUGGESTIONS,
  ariaLabel,
}) {
  const isArray = Array.isArray(value);
  const [tags, setTags] = useState(() => parseValue(value));
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef(null);
  const lastEmitted = useRef(null);
  const listId = useId();

  // Sync when the parent loads/resets the value (not for our own emissions,
  // which include the in-progress draft so nothing typed is lost on save).
  useEffect(() => {
    const incoming = parseValue(value).join(',').toLowerCase();
    if (incoming === lastEmitted.current) return;
    lastEmitted.current = incoming;
    setTags(parseValue(value));
    setDraft('');
    setOpen(false);
  }, [value]);

  const emit = (nextTags, nextDraft) => {
    const all = parseValue([...nextTags, nextDraft]);
    lastEmitted.current = all.join(',').toLowerCase();
    onChange(isArray ? all : all.join(', '));
  };

  const matches = useMemo(() => {
    const query = draft.trim().toLowerCase();
    if (!query) return [];
    const chosen = new Set(tags.map((tag) => tag.toLowerCase()));
    const starts = [];
    const contains = [];
    for (const skill of suggestions) {
      const lower = skill.toLowerCase();
      if (chosen.has(lower)) continue;
      if (lower.startsWith(query)) starts.push(skill);
      else if (lower.includes(query)) contains.push(skill);
    }
    return [...starts, ...contains].slice(0, 8);
  }, [draft, suggestions, tags]);

  const showDropdown = open && draft.trim().length > 0 && matches.length > 0;

  function addTag(raw) {
    const name = String(raw || '').trim().replace(/,+$/, '').trim();
    if (!name) return;
    // Use the canonical spelling when it matches a known skill.
    const canonical = suggestions.find((s) => s.toLowerCase() === name.toLowerCase()) || name;
    const nextTags = parseValue([...tags, canonical]);
    setTags(nextTags);
    setDraft('');
    setHighlight(0);
    setOpen(false);
    emit(nextTags, '');
  }

  function removeTag(tag) {
    const nextTags = tags.filter((item) => item !== tag);
    setTags(nextTags);
    emit(nextTags, draft);
    inputRef.current?.focus();
  }

  function handleDraftChange(e) {
    const text = e.target.value;
    if (text.includes(',')) {
      // Comma commits a skill; pasted comma lists commit each complete item.
      const parts = text.split(',');
      const complete = text.endsWith(',') ? parts : parts.slice(0, -1);
      const rest = text.endsWith(',') ? '' : parts[parts.length - 1];
      let nextTags = tags;
      for (const part of complete) {
        const name = part.trim();
        if (!name) continue;
        const canonical = suggestions.find((s) => s.toLowerCase() === name.toLowerCase()) || name;
        nextTags = parseValue([...nextTags, canonical]);
      }
      setTags(nextTags);
      setDraft(rest);
      setHighlight(0);
      setOpen(Boolean(rest.trim()));
      emit(nextTags, rest);
      return;
    }
    setDraft(text);
    setHighlight(0);
    setOpen(true);
    emit(tags, text);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown' && matches.length) {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % matches.length);
    } else if (e.key === 'ArrowUp' && matches.length) {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showDropdown && matches[highlight]) addTag(matches[highlight]);
      else addTag(draft);
    } else if (e.key === 'Tab') {
      if (showDropdown && matches[highlight]) {
        e.preventDefault();
        addTag(matches[highlight]);
      } else if (draft.trim()) {
        addTag(draft); // commit, then let focus move on naturally
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Backspace' && !draft && tags.length) {
      removeTag(tags[tags.length - 1]);
    }
  }

  return (
    <div className="relative">
      <div
        className="flex w-full flex-wrap items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-2 text-sm transition focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/20"
        onClick={() => inputRef.current?.focus()}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[13px] font-medium text-navy"
          >
            {tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              className="rounded-full text-teal transition hover:text-red-600"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
            >
              <X size={13} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          className="min-w-[140px] flex-1 bg-transparent px-1 py-0.5 outline-none placeholder:text-slate2/70"
          value={draft}
          placeholder={tags.length ? 'Add another…' : placeholder}
          aria-label={ariaLabel}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          onChange={handleDraftChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => { if (draft.trim()) addTag(draft); setOpen(false); }}
        />
      </div>
      {showDropdown && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-line bg-white py-1 shadow-[0_10px_30px_rgba(23,43,77,0.14)]"
        >
          {matches.map((skill, index) => (
            <li key={skill} role="option" aria-selected={index === highlight}>
              <button
                type="button"
                className={`block w-full px-3.5 py-2 text-left text-sm transition ${
                  index === highlight ? 'bg-mint font-semibold text-navy' : 'text-charcoal hover:bg-mint/60'
                }`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => addTag(skill)}
              >
                {skill}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
