import React from 'react';
import { Icon } from './Icon';

export const Tabs = ({
  tabs,
  activeTab,
  onChange,
  variant = 'underline',
  className = '',
}) => {
  return (
    <div className={`res-tabs res-tabs--${variant} ${className}`.trim()} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const isPillActive = variant === 'pill' && isActive;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`res-tab res-tab--${variant} ${isActive ? 'res-tab--active' : ''}`.trim()}
          >
            {tab.icon && <Icon name={tab.icon} size={14} />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                style={{
                  display: 'inline-block',
                  marginLeft: '6px',
                  padding: '2px 6px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 600,
                  backgroundColor: isPillActive
                    ? 'rgba(255, 255, 255, 0.2)'
                    : isActive
                    ? 'var(--color-primary-tint)'
                    : 'var(--color-border)',
                  color: isPillActive
                    ? '#FFFFFF'
                    : isActive
                    ? 'var(--color-primary)'
                    : 'var(--color-text-muted)',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
