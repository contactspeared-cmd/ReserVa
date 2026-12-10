import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Skeleton } from '../common/Skeleton';
import { Callout } from '../common/Callout';

/** Loads an authenticated OR/CR file and previews it (image or PDF). */
export function DocumentPreview({ vehicleId, height = 420 }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    let url = null;
    setDoc(null);
    setError(null);
    api
      .fetchVehicleDocument(vehicleId)
      .then((res) => {
        url = res.url;
        if (active) setDoc(res);
        else URL.revokeObjectURL(res.url);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [vehicleId]);

  if (error) return <Callout tone="warning" title="Document unavailable">{error}</Callout>;
  if (!doc) return <Skeleton height={`${height}px`} />;

  return (
    <div className="res-stack res-stack--sm">
      {doc.type === 'application/pdf' ? (
        <iframe title="OR/CR document" src={doc.url} style={{ width: '100%', height, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-input)' }} />
      ) : (
        <img
          src={doc.url}
          alt="Uploaded OR/CR document"
          style={{ width: '100%', maxHeight: height, objectFit: 'contain', background: 'var(--color-surface-sunken)', borderRadius: 'var(--radius-input)' }}
        />
      )}
      <a href={doc.url} target="_blank" rel="noopener noreferrer" className="res-text-sm">
        Open full size
      </a>
    </div>
  );
}
