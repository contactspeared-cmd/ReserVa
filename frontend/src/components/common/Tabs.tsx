import React from 'react';
import { Icon, IconName } from './Icon';

export interface TabItem {
  id: string;
  label: string;
  count?: number | string;
  icon?: IconName;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  variant?: 'underline' | 'pill' | 'segmented';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = '',
}) => {
  return (
    <div className={`res-tabs ${className}`} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`res-tab ${isActive ? 'res-tab--active' : ''}`}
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
                  backgroundColor: isActive ? 'var(--color-primary-tint)' : 'var(--color-border)',
                  color: isActive ? 'var(--color-primary)' : 'var(--color-text-muted)'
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
