import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Callout } from '../../components/common/Callout';
import { ErrorState } from '../../components/common/EmptyState';

const minutesToTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const timeToMinutes = (value) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

export const AdminSettingsPage = () => {
  const toast = useToast();
  const [settings, setSettings] = useState([]);
  const [values, setValues] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAdminSettings();
      setSettings(res.settings);
      setValues(Object.fromEntries(res.settings.map((s) => [s.key, String(s.value)])));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const groups = [...new Set(settings.map((s) => s.group))];

  const handleSave = async (e) => {
    e.preventDefault();
    const changes = {};
    for (const setting of settings) {
      const raw = values[setting.key];
      const numeric = setting.unit === 'time' ? timeToMinutes(raw) : Number(raw);
      if (Number.isFinite(numeric) && numeric !== setting.value) changes[setting.key] = numeric;
    }

    if (Object.keys(changes).length === 0) {
      toast.info('Nothing changed.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.updateAdminSettings(changes);
      setSettings(res.settings);
      setValues(Object.fromEntries(res.settings.map((s) => [s.key, String(s.value)])));
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = (setting) => {
    setValues((prev) => ({ ...prev, [setting.key]: String(setting.defaultValue) }));
  };

  if (error) {
    return (
      <div className="res-page">
        <PageHeader title="Settings" description="Booking rules and limits for the whole campus." />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="res-page">
      <PageHeader
        title="Settings"
        description="Booking rules and limits for the whole campus. Changes apply to new bookings immediately."
      />

      {isLoading ? (
        <p className="res-text-muted">Loading settings…</p>
      ) : (
        <form onSubmit={handleSave} className="res-stack">
          <Callout tone="info" title="These rules apply everywhere">
            They are enforced by the server for new bookings, waitlist offers, walk-ins and extensions. Existing
            bookings keep their original window.
          </Callout>

          {groups.map((group) => (
            <Card key={group} title={group}>
              <div className="res-grid-2">
                {settings
                  .filter((s) => s.group === group)
                  .map((setting) => (
                    <div key={setting.key} className="res-stack res-stack--sm">
                      {setting.unit === 'time' ? (
                        <Input
                          label={`${setting.label} (${setting.unit})`}
                          type="time"
                          value={values[setting.key] ?? ''}
                          onChange={(e) => setValues((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                          helperText={setting.help}
                        />
                      ) : (
                        <Input
                          label={`${setting.label} (${setting.unit})`}
                          type="number"
                          min={setting.min}
                          max={setting.max}
                          value={values[setting.key] ?? ''}
                          onChange={(e) => setValues((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                          helperText={setting.help || `Allowed: ${setting.min}–${setting.max}`}
                        />
                      )}
                      <div className="res-cluster" style={{ justifyContent: 'space-between' }}>
                        <span className="res-text-sm res-text-muted">
                          Default: {setting.unit === 'time' ? minutesToTime(setting.defaultValue) : setting.defaultValue}
                        </span>
                        <Button type="button" variant="ghost" size="sm" onClick={() => handleReset(setting)}>
                          Use default
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </Card>
          ))}

          <div className="res-cluster" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" icon="check" isLoading={isSaving}>
              Save settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
