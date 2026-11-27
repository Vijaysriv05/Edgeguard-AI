import {
  Clock,
  Cpu,
  Plus,
  Power,
  Radio,
  Search,
  Trash2,
  UserCheck,
  Wifi,
  WifiOff,
  X
} from "lucide-react";
import { useState } from "react";
import {
  DEFAULT_LOCATION_BY_ZONE,
  DEFAULT_PHYSICAL_LOCATION,
  DEFAULT_SECURITY_ZONE,
  PHYSICAL_LOCATIONS,
  SECURITY_ZONES
} from "../../constants/zones";
import { edgeApi } from "../../services/api";

function AdminDevicesSection({
  devices,
  unregisteredIds,
  users,
  summary,
  loading,
  onDevicesChanged,
  onNotify
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [ownerFilter, setOwnerFilter] = useState("All");
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  const [newDeviceId, setNewDeviceId] = useState("");
  const [newName, setNewName] = useState("");
  const [newZone, setNewZone] = useState(DEFAULT_SECURITY_ZONE);
  const [newLocation, setNewLocation] = useState(DEFAULT_PHYSICAL_LOCATION);
  const [newOwnerId, setNewOwnerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const filteredDevices = devices.filter((d) => {
    if (statusFilter === "Online" && (!d.active || d.status !== "Online")) return false;
    if (statusFilter === "Offline" && (d.active && d.status === "Online")) return false;
    if (statusFilter === "Inactive" && d.active) return false;
    if (ownerFilter !== "All" && d.ownerUserId !== ownerFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${d.deviceId} ${d.name} ${d.zone} ${d.location} ${d.ownerName || ""} ${d.ownerEmail || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleOpenQuickRegister = (suggestedId = "") => {
    setNewDeviceId(suggestedId);
    setNewName(suggestedId ? `Edge Node ${suggestedId}` : "");
    setShowRegisterModal(true);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!newDeviceId.trim()) return;
    setSaving(true);
    try {
      const res = await edgeApi.admin.registerDevice({
        deviceId: newDeviceId.trim(),
        name: newName.trim() || newDeviceId.trim(),
        zone: newZone.trim() || "Sector A",
        location: newLocation.trim() || "Main Perimeter",
        ownerUserId: newOwnerId || null
      });
      onNotify("success", res.message || "Device registered.");
      setShowRegisterModal(false);
      setNewDeviceId("");
      setNewName("");
      setNewOwnerId("");
      await onDevicesChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to register device.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDevice = async (dev) => {
    setBusyId(dev.id);
    try {
      const nextActive = !dev.active;
      const res = await edgeApi.admin.updateDevice(dev.id, {
        active: nextActive,
        status: nextActive ? "Online" : "Offline"
      });
      onNotify("success", res.message);
      await onDevicesChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to update device.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignOwner = async (dev, ownerUserId) => {
    setBusyId(dev.id);
    try {
      const res = await edgeApi.admin.updateDevice(dev.id, {
        ownerUserId: ownerUserId || null
      });
      onNotify("success", res.message);
      await onDevicesChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to assign owner.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDevice = async (dev) => {
    setBusyId(dev.id);
    try {
      await edgeApi.admin.deleteDevice(dev.id);
      onNotify("success", `Removed registered device ${dev.deviceId}.`);
      await onDevicesChanged();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Failed to remove device.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Device Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Register perimeter edge nodes, assign responsible users, monitor connectivity status, and enable or deactivate hardware.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenQuickRegister("")}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Register Device</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl edge-animated-border-subtle p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Registered Devices</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
              {summary?.total ?? devices.length}
            </div>
          </div>
          <Cpu className="h-5 w-5 text-cyan-500" />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Online Devices</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {summary?.online ?? 0}
            </div>
          </div>
          <Wifi className="h-5 w-5 text-emerald-500" />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Offline / Deactivated</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-red-600 dark:text-red-400">
              {summary?.offline ?? 0}
            </div>
          </div>
          <WifiOff className="h-5 w-5 text-red-500" />
        </div>
      </div>

      {/* Detected unregistered device IDs from real telemetry */}
      {unregisteredIds.length > 0 && (
        <div className="rounded-xl border border-cyan-500/35 bg-cyan-50/70 dark:bg-cyan-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-cyan-900 dark:text-cyan-200">
            <Radio className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span>
              Telemetry activity detected from unregistered device ID(s):{" "}
              <strong className="font-mono">{unregisteredIds.join(", ")}</strong>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unregisteredIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleOpenQuickRegister(id)}
                className="px-2.5 py-1 rounded-md bg-cyan-600 text-white hover:bg-cyan-700 font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                + Register {id}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by device ID, name, zone, or assigned user..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="All">All Connectivity Statuses</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
          <option value="Inactive">Deactivated</option>
        </select>
        <select
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-900 dark:text-slate-100"
        >
          <option value="All">All Assigned Users</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </select>
      </div>

      {/* Devices List / Grid */}
      {loading && devices.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] py-16 text-center text-xs text-slate-500">
          Loading registered devices...
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] py-16 text-center space-y-2 px-4">
          <Cpu className="h-7 w-7 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No registered devices found
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Register an authentic edge node (for example <span className="font-mono">EDGE-NODE-01</span>) to manage connectivity, assigned users, and activation state.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredDevices.map((dev) => {
            const isOnline = dev.active && dev.status === "Online";
            return (
              <div
                key={dev.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1322] p-5 space-y-4 hover:border-cyan-500/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {dev.name}
                    </h3>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {dev.deviceId} · {dev.zone} · {dev.location}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                      isOnline
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                    <span>{dev.active ? dev.status : "Deactivated"}</span>
                  </span>
                </div>

                {/* Device Registration & Connectivity Metadata */}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Connectivity</div>
                    <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {dev.active ? (dev.status === "Online" ? "Connected" : "Disconnected") : "Disabled"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Alerts</div>
                    <div
                      className={`mt-0.5 font-mono tabular-nums font-semibold ${
                        dev.activeAlertsCount > 0 ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {dev.totalAlerts ?? 0} ({dev.activeAlertsCount ?? 0} active)
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Registered</div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {dev.createdAt ? new Date(dev.createdAt).toLocaleDateString() : "—"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    Last Seen: {dev.lastSeenAt ? new Date(dev.lastSeenAt).toLocaleString() : "Awaiting activity"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <select
                      aria-label={`Assign user to ${dev.deviceId}`}
                      disabled={busyId === dev.id}
                      value={dev.ownerUserId || ""}
                      onChange={(e) => void handleAssignOwner(dev, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-xs text-slate-800 dark:text-slate-200"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === dev.id}
                      onClick={() => void handleToggleDevice(dev)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                        dev.active
                          ? "border-amber-300 dark:border-amber-500/35 text-amber-700 dark:text-amber-300"
                          : "border-emerald-300 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{dev.active ? "Deactivate" : "Activate"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === dev.id}
                      onClick={() => void handleDeleteDevice(dev)}
                      title="Remove Device"
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register Device Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => void handleRegister(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Register Perimeter Device
              </h3>
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Device Identifier *
                </label>
                <input
                  required
                  type="text"
                  value={newDeviceId}
                  onChange={(e) => setNewDeviceId(e.target.value)}
                  placeholder="e.g. EDGE-NODE-01"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Device Name *
                </label>
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Main Entry Gate Node"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Security Zone
                  </label>
                  <select
                    value={newZone}
                    onChange={(e) => {
                      const nextZone = e.target.value;
                      setNewZone(nextZone);
                      if (DEFAULT_LOCATION_BY_ZONE[nextZone]) {
                        setNewLocation(DEFAULT_LOCATION_BY_ZONE[nextZone]);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {SECURITY_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Physical Location
                  </label>
                  <select
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    {PHYSICAL_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Assigned User (Optional)
                </label>
                <select
                  value={newOwnerId}
                  onChange={(e) => setNewOwnerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E1A] text-slate-900 dark:text-slate-100"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? "Registering..." : "Save Device"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export { AdminDevicesSection };
