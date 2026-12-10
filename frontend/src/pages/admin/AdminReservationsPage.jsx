import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { ReservationsConsole } from '../../components/console/ReservationsConsole';
import { useToast } from '../../context/ToastContext';

export const AdminReservationsPage = () => {
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [filters, setFilters] = useState({});
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => setZones([]));
  }, []);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await api.exportAdminReservations(filters);
      toast.success('CSV downloaded with every reservation matching the current filters.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Reservations"
        description="Every booking across campus. Check drivers in and out, or release a slot when plans change."
        actions={
          <Button variant="outline" icon="download" onClick={handleExport} isLoading={isExporting} loadingText="Preparing CSV">
            Export CSV
          </Button>
        }
      />
      <ReservationsConsole
        zones={zones}
        showZone
        onFiltersChange={setFilters}
        fetchPage={(params) => api.getAdminReservations(params)}
        perform={(r, status, reason, opts) => api.updateReservationStatus(r.id, status, reason, opts)}
      />
    </div>
  );
};
