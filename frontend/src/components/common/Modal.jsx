import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openCount = 0;

/**
 * Accessible dialog: rendered in a portal, traps keyboard focus, closes on Escape
 * or backdrop click, restores focus to the opener and locks page scroll.
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'md',
  closeOnBackdrop = true,
  initialFocusRef,
}) => {
  const titleId = useId();
  const descId = useId();
  const modalRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // On touch screens, a tap handled early (e.g. by the map) is followed by simulated
  // mouse events. Without this pause they land on the dialog that just opened and
  // close it, or press one of its buttons.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    setArmed(false);
    if (!isOpen) return undefined;
    const t = setTimeout(() => setArmed(true), 350);
    return () => clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.activeElement;
    openCount += 1;
    document.body.style.overflow = 'hidden';

    const focusFirst = () => {
      const node = initialFocusRef?.current || modalRef.current?.querySelector('[data-autofocus]') || modalRef.current;
      node?.focus();
    };
    const raf = requestAnimationFrame(focusFirst);

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !modalRef.current) return;
      const nodes = Array.from(modalRef.current.querySelectorAll(FOCUSABLE)).filter(
        (n) => !n.closest('[hidden], [aria-hidden="true"]')
      );
      if (nodes.length === 0) {
        e.preventDefault();
        modalRef.current.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKey);
      openCount -= 1;
      if (openCount <= 0) {
        openCount = 0;
        document.body.style.overflow = '';
      }
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, [isOpen, initialFocusRef]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="res-modal-backdrop"
      style={armed ? undefined : { pointerEvents: 'none' }}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        tabIndex={-1}
        className={`res-modal res-modal--${maxWidth}`}
      >
        <div className="res-modal__header">
          <div>
            <h2 id={titleId} className="res-modal__title">
              {title}
            </h2>
            {subtitle && (
              <p id={descId} className="res-modal__subtitle">
                {subtitle}
              </p>
            )}
          </div>
          <button type="button" className="res-modal__close" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="res-modal__body">{children}</div>

        {footer && <div className="res-modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};
