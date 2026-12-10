import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../common/Icon';

/**
 * ⌘K / Ctrl+K quick navigation for the console. `commands` is
 * [{ id, label, icon, to?, run?, hint?, keywords? }].
 */
export function CommandPalette({ commands, open, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.keywords || ''}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const runCommand = (cmd) => {
    onClose();
    if (cmd.run) cmd.run();
    else if (cmd.to) navigate(cmd.to);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    }
    if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      runCommand(results[active]);
    }
  };

  return createPortal(
    <div className="res-palette" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="res-palette__panel" role="dialog" aria-modal="true" aria-label="Go to">
        <input
          ref={inputRef}
          className="res-palette__input"
          placeholder="Go to a page or action…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls="res-palette-list"
          aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
        />
        <ul id="res-palette-list" role="listbox" className="res-palette__list">
          {results.length === 0 && <li className="res-palette__empty">No matching pages or actions.</li>}
          {results.map((cmd, i) => (
            <li
              key={cmd.id}
              id={`cmd-${cmd.id}`}
              role="option"
              aria-selected={i === active}
              className="res-palette__item"
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                runCommand(cmd);
              }}
            >
              <Icon name={cmd.icon || 'arrow'} size={16} />
              <span>{cmd.label}</span>
              {cmd.hint && <span className="res-palette__hint">{cmd.hint}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body
  );
}

/** Opens on ⌘K / Ctrl+K. */
export function usePaletteShortcut(setOpen) {
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);
}
