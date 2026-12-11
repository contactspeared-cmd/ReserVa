import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Table } from '../../components/common/Table';
import { Callout } from '../../components/common/Callout';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { formatDateTime } from '../../utils/format';

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'Everyone with an active account' },
  { value: 'drivers', label: 'Drivers only' },
  { value: 'staff', label: 'Parking staff and administrators' },
  { value: 'active', label: 'Drivers with an active booking' },
  { value: 'zone', label: 'Drivers with an active booking in one zone' },
];

const AUDIENCE_LABEL = Object.fromEntries(AUDIENCE_OPTIONS.map((o) => [o.value, o.label]));

const MAX_TITLE = 80;
const MAX_MESSAGE = 600;

export const AdminAnnouncementsPage = () => {
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState('all');
  const [zoneId, setZoneId] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [formError, setFormError] = useState(null);

  const [historySearch, setHistorySearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all');

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAnnouncements();
      setHistory(res.announcements || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSend = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (audience === 'zone' && !zoneId) {
      setFormError('Choose the zone to notify.');
      return;
    }
    setIsSending(true);
    try {
      const res = await api.sendAnnouncement({
        title: title.trim(),
        message: message.trim(),
        audience,
        ...(audience === 'zone' ? { zoneId: Number(zoneId) } : {}),
      });
      toast.success(res.message);
      setTitle('');
      setMessage('');
      await loadHistory();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Announcements"
        description="Send a notice to drivers or staff. It appears in their notifications immediately."
      />

      <Card title="New announcement" subtitle="Keep it short and say what people need to do.">
        <form onSubmit={handleSend} className="res-stack res-stack--sm">
          {formError && <Callout tone="danger">{formError}</Callout>}

          <Input
            label="Title"
            required
            maxLength={MAX_TITLE}
            placeholder="e.g. Campus B closes early on Friday"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            helperText={`${title.length}/${MAX_TITLE}`}
          />

          <div className="res-form-group">
            <label htmlFor="announcement-message" className="res-label">
              Message
            </label>
            <textarea
              id="announcement-message"
              className="res-input-field"
              rows={4}
              required
              maxLength={MAX_MESSAGE}
              placeholder="What is happening, when, and what should drivers do?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <p className="res-helper-text">{message.length}/{MAX_MESSAGE}</p>
          </div>

          <div className="res-grid-2">
            <Select
              label="Audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              options={AUDIENCE_OPTIONS}
            />
            {audience === 'zone' && (
              <Select
                label="Zone"
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                options={[
                  { value: '', label: 'Choose a zone' },
                  ...zones.map((z) => ({ value: String(z.id), label: z.name })),
                ]}
              />
            )}
          </div>

          <div className="res-cluster" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" icon="bell" isLoading={isSending} disabled={!title.trim() || !message.trim()}>
              Send announcement
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Sent announcements" flush>
        <div className="res-filter-bar" style={{ padding: 'var(--space-4)' }}>
          <Input
            groupClassName="res-filter-bar__search res-form-group--flush"
            label="Search"
            type="search"
            leftIcon="search"
            placeholder="Title, message or sender"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
          />
          <Select
            groupClassName="res-form-group--flush"
            label="Audience"
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any audience' },
              ...AUDIENCE_OPTIONS,
            ]}
          />
        </div>
        {error ? (
          <div style={{ padding: 'var(--space-4)' }}>
            <ErrorState message={error} onRetry={loadHistory} />
          </div>
        ) : (
          <Table
            caption="Sent announcements"
            pageSize={10}
            noun="announcement"
            isLoading={isLoading}
            columns={[
              {
                key: 'title',
                header: 'Announcement',
                render: (a) => (
                  <div>
                    <span className="res-cell-primary">{a.title}</span>
                    <span className="res-cell-secondary">{a.message}</span>
                  </div>
                ),
              },
              { key: 'audience', header: 'Audience', render: (a) => AUDIENCE_LABEL[a.audience] || a.audience },
              { key: 'recipientCount', header: 'Sent to', align: 'right', render: (a) => <span className="res-nums">{a.recipientCount}</span> },
              { key: 'sentBy', header: 'By', render: (a) => a.sentByName || '—' },
              { key: 'createdAt', header: 'When', render: (a) => formatDateTime(a.createdAt) },
            ]}
            data={history.filter((a) => {
              if (audienceFilter !== 'all' && a.audience !== audienceFilter) return false;
              const q = historySearch.trim().toLowerCase();
              if (q && !`${a.title} ${a.message} ${a.sentByName || ''}`.toLowerCase().includes(q)) return false;
              return true;
            })}
            keyExtractor={(a) => a.id}
            empty={<EmptyState icon="bell" title="Nothing sent yet" description="Announcements you send will be listed here." />}
          />
        )}
      </Card>
    </div>
  );
};
