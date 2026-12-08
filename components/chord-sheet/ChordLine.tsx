'use client';

import { Fragment } from 'react';
import { parseLine, extractLyricText, lineHasLyrics } from '@/lib/utils/music';
import { PlusIcon } from '@/components/ui/Icons';
import { ChordBadge } from './ChordBadge';

/**
 * Splits a chord's lyric text into an indivisible anchor (wide enough to sit under
 * the chord without creating gaps after 1-letter words like "I" or "a") plus the
 * remaining inline text that can wrap naturally across lines.
 */
function splitChordAnchor(
  text: string,
  minChars: number
): { leadingSpace: string; anchor: string; rest: string } {
  const leadingMatch = text.match(/^(\s*)([\s\S]*)$/);
  const leadingSpace = leadingMatch ? leadingMatch[1] : '';
  const body = leadingMatch ? leadingMatch[2] : text;
  if (!body) {
    return { leadingSpace: '', anchor: text || '\u00A0', rest: '' };
  }
  const tokenRe = /\S+\s*/g;
  let endIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(body)) !== null) {
    endIdx = match.index + match[0].trimEnd().length;
    if (endIdx >= minChars) break;
  }
  if (endIdx === 0) {
    return { leadingSpace, anchor: body, rest: '' };
  }
  return {
    leadingSpace,
    anchor: body.slice(0, endIdx),
    rest: body.slice(endIdx),
  };
}

interface ChordLineProps {
  line: string;
  onChordTap: (chord: string) => void;
  displayMode?: 'both' | 'lyrics-only' | 'chords-only';
  /** When false (Slideshow mode), chords render as non-interactive badges so full-screen tap zones work cleanly. */
  interactiveChords?: boolean;
  /** High-contrast pill surface when rendered inside a tinted Chorus card in chords-only mode. */
  inChorus?: boolean;
  // Edit mode props
  editMode?: boolean;
  selectedSegIdx?: number | null;
  onChordSelect?: (segIdx: number) => void;
  onAddChord?: (charPos: number) => void;
}

export function ChordLine({
  line,
  onChordTap,
  displayMode = 'both',
  interactiveChords = true,
  inChorus = false,
  editMode = false,
  selectedSegIdx = null,
  onChordSelect,
  onAddChord,
}: ChordLineProps) {
  const segments = parseLine(line);
  const hasChords = segments.some((s) => s.chord);

  const renderChord = (chord: string, size: 'normal' | 'lg' = 'normal') => {
    if (interactiveChords) {
      return <ChordBadge chord={chord} onTap={onChordTap} size={size} />;
    }
    if (size === 'lg') {
      const toneCls = inChorus
        ? 'bg-[var(--surface)] text-[var(--accent-ink)]'
        : 'bg-[var(--primary-container)] text-[var(--on-primary-container)]';
      return (
        <span
          className={`inline-flex items-center px-3.5 py-1.5 rounded-full font-mono font-semibold text-[1.08em] leading-none ${toneCls} select-none`}
        >
          <span className="sr-only">Acorde </span>
          {chord}
          <span className="sr-only"> </span>
        </span>
      );
    }
    return (
      <span className="inline-block font-mono font-bold text-[0.95em] leading-none tracking-[-0.01em] text-[var(--accent-ink)] pr-1.5 select-none">
        {chord}
        <span className="sr-only"> </span>
      </span>
    );
  };

  if (!editMode) {
    if (displayMode === 'lyrics-only') {
      // Skip chord-only or bar-grid lines (e.g. "| [C] | [Am] |") when singing
      if (!line.trim()) {
        return <div className="h-3" aria-hidden="true" />;
      }
      if (!lineHasLyrics(line)) {
        return null;
      }
      const text = extractLyricText(line).replace(/\s{2,}/g, ' ').trim();
      return (
        <p
          className={`text-[1.3em] tracking-[-0.01em] text-[var(--ink)] whitespace-pre-wrap ${
            interactiveChords ? 'leading-[1.7] font-normal' : 'leading-[1.58] font-[450]'
          }`}
        >
          {text}
        </p>
      );
    }

    if (displayMode === 'chords-only') {
      if (!hasChords) return null;
      return (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-1">
          {segments
            .filter((seg) => seg.chord)
            .map((seg, i) => (
              <span key={i}>{renderChord(seg.chord!, 'lg')}</span>
            ))}
        </div>
      );
    }

    if (!hasChords) {
      return (
        <div
          className={`min-h-[1.45em] whitespace-pre-wrap text-[var(--ink)] ${
            interactiveChords ? 'leading-relaxed' : 'leading-[1.45] font-[450]'
          }`}
        >
          {line || '\u00A0'}
        </div>
      );
    }

    // Compact horizontal chord grid for instrumental / chord-only lines (no phantom blank lyric row)
    if (!lineHasLyrics(line)) {
      return (
        <div
          className={`flex flex-wrap items-center text-[var(--ink)] ${
            interactiveChords ? 'gap-x-1.5 gap-y-1 py-0.5' : 'gap-x-2.5 gap-y-1.5 py-1'
          }`}
        >
          {segments.map((seg, i) => {
            const extra = seg.text.trim();
            return (
              <span key={i} className="inline-flex items-center gap-1.5">
                {seg.chord ? renderChord(seg.chord) : null}
                {extra ? <span className="text-[var(--muted)] text-[0.9em]">{extra}</span> : null}
              </span>
            );
          })}
        </div>
      );
    }

    return (
      <div
        className={`block text-[var(--ink)] ${
          interactiveChords ? 'leading-relaxed' : 'leading-[1.42] font-[450] tracking-[-0.005em]'
        }`}
      >
        {segments.map((seg, i) => {
          const prevEndsWithSpace = i > 0 && /\s$/.test(segments[i - 1].text);
          const rawText =
            seg.chord && (i === 0 || prevEndsWithSpace) && /^ \S/.test(seg.text)
              ? seg.text.slice(1)
              : seg.text;

          if (!seg.chord) {
            return (
              <span key={i} className="whitespace-pre-wrap">
                {rawText}
              </span>
            );
          }

          const { leadingSpace, anchor, rest } = splitChordAnchor(rawText, seg.chord.length + 2);
          return (
            <Fragment key={i}>
              {leadingSpace ? <span className="whitespace-pre-wrap">{leadingSpace}</span> : null}
              <span className="inline-block align-baseline">
                <span
                  className={`block leading-none ${
                    interactiveChords ? 'min-h-[1.35em] mb-[0.06em]' : 'min-h-[1.2em] mb-[0.12em]'
                  }`}
                >
                  {renderChord(seg.chord)}
                </span>
                <span className="block whitespace-pre">{anchor}</span>
              </span>
              {rest ? <span className="whitespace-pre-wrap">{rest}</span> : null}
            </Fragment>
          );
        })}
      </div>
    );
  }

  // ── Edit mode ────────────────────────────────────────────────────────────────
  let charCursor = 0;
  const segCharPositions: number[] = [];
  for (const seg of segments) {
    segCharPositions.push(charCursor);
    charCursor += seg.text.length;
  }

  if (!hasChords) {
    return (
      <div className="flex items-center gap-1 min-h-[2.4em]">
        <span className="whitespace-pre-wrap text-[var(--ink)]">{line || '\u00A0'}</span>
        <button
          type="button"
          onClick={() => onAddChord?.(0)}
          className="ml-1 w-7 h-7 rounded-full bg-[var(--surface2)] hover:bg-[var(--accent)] text-[var(--muted)] hover:text-[var(--on-accent)] flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
          title="Adicionar acorde aqui"
          aria-label="Adicionar acorde aqui"
        >
          <PlusIcon size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-end leading-relaxed">
      {segments.map((seg, i) => {
        const isSelected = selectedSegIdx === i;
        const textCharPos = segCharPositions[i] + seg.text.length;

        return (
          <span key={i} className="inline-flex flex-col">
            <span className="min-h-[2em] flex items-center">
              {seg.chord ? (
                <button
                  type="button"
                  onClick={() => onChordSelect?.(i)}
                  className={`gm3-edit-chord-btn px-2 py-1 rounded-lg text-[0.85em] font-bold font-mono select-none cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] ring-2 ring-[var(--accent-ink)] scale-105'
                      : 'bg-[var(--surface2)] text-[var(--accent-ink)] hover:bg-[var(--accent-dim)]'
                  }`}
                >
                  {seg.chord}
                </button>
              ) : null}
            </span>

            <span className="flex items-center gap-0.5">
              <span className="whitespace-pre-wrap text-[var(--ink)]">
                {seg.text || '\u00A0'}
              </span>
              <button
                type="button"
                onClick={() => onAddChord?.(textCharPos)}
                className="w-7 h-7 rounded-full bg-[var(--surface2)] hover:bg-[var(--accent)] text-[var(--muted)] hover:text-[var(--on-accent)] flex items-center justify-center transition-colors flex-shrink-0 leading-none cursor-pointer"
                title="Adicionar acorde aqui"
                aria-label="Adicionar acorde aqui"
              >
                <PlusIcon size={13} />
              </button>
            </span>
          </span>
        );
      })}
    </div>
  );
}
