import React, { useRef } from 'react';
import { Icon } from './Icon';

/** Tablist with roving arrow-key navigation (Left/Right/Home/End). */
export const Tabs = ({ tabs, activeTab, onChange, variant = 'underline', className = '', label }) => {
  const refs = useRef([]);

  const handleKeyDown = (e, index) => {
    const last = tabs.length - 1;
    let next = null;
    if (e.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    if (e.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onChange(tabs[next].id);
  };

  return (
    <div className={`res-tabs res-tabs--${variant} ${className}`.trim()} role="tablist" aria-label={label}>
      {tabs.map((tab, i) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={`res-tab res-tab--${variant} ${isActive ? 'res-tab--active' : ''}`.trim()}
          >
            {tab.icon && <Icon name={tab.icon} size={14} />}
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="res-tab__count">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
};
