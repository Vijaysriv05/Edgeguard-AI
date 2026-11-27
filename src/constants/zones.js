export const SECURITY_ZONES = [
  "Perimeter Entry Zone A",
  "Main Entry Lab",
  "Server Room Door",
  "Perimeter Gate West",
  "Vault & Restricted Storage",
  "Control & Command Center"
];

export const PHYSICAL_LOCATIONS = [
  "Main Perimeter Entry",
  "Main Lab North Entrance",
  "Data Center Server Rack Corridor",
  "West Perimeter Fence Line",
  "Restricted Vault Doorway",
  "Security Operations Command Room"
];

export const DEFAULT_LOCATION_BY_ZONE = {
  "Perimeter Entry Zone A": "Main Perimeter Entry",
  "Main Entry Lab": "Main Lab North Entrance",
  "Server Room Door": "Data Center Server Rack Corridor",
  "Perimeter Gate West": "West Perimeter Fence Line",
  "Vault & Restricted Storage": "Restricted Vault Doorway",
  "Control & Command Center": "Security Operations Command Room"
};

export const DEFAULT_SECURITY_ZONE = SECURITY_ZONES[0];
export const DEFAULT_PHYSICAL_LOCATION = PHYSICAL_LOCATIONS[0];

export function resolveSecurityZone(value) {
  if (typeof value === "string" && SECURITY_ZONES.includes(value.trim())) {
    return value.trim();
  }
  return DEFAULT_SECURITY_ZONE;
}

export function resolvePhysicalLocation(value) {
  if (typeof value === "string" && PHYSICAL_LOCATIONS.includes(value.trim())) {
    return value.trim();
  }
  return DEFAULT_PHYSICAL_LOCATION;
}
