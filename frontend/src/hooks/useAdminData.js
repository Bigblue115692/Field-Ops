import { useCallback, useMemo } from "react";
import { listLocations } from "../api/locations.js";
import { listReports } from "../api/reports.js";
import { listTechnicians } from "../api/users.js";
import useApiData from "./useApiData.js";

// Loads the three admin collections once for the dashboard; each
// section reloads only what its mutation changed.
export default function useAdminData() {
  const reports = useApiData(listReports, []);
  const locations = useApiData(listLocations, []);
  const technicians = useApiData(listTechnicians, []);

  const locationsById = useMemo(
    () => new Map((locations.data || []).map((l) => [l.id, l])),
    [locations.data],
  );
  const techniciansById = useMemo(
    () => new Map((technicians.data || []).map((t) => [t.id, t])),
    [technicians.data],
  );

  const technicianEmail = useCallback(
    (id) => (id == null ? null : techniciansById.get(id)?.email || `Technician #${id}`),
    [techniciansById],
  );

  return { reports, locations, technicians, locationsById, techniciansById, technicianEmail };
}
