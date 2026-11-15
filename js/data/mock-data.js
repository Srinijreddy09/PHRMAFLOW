import {
  getDatabase,
  saveDatabase
} from "../shared/storage.js";

const OPERATIONAL_DEMO_IDS = {
  equipment: new Set(["EQ-1", "EQ-2"]),
  slots: new Set(["SL-1", "SL-2", "SL-3"]),
  bookings: new Set(["BR-2410", "BK-2405", "BK-2402", "BK-2398", "BK-2388"])
};

function removeLegacyOperationalDemoData(database) {
  database.equipment = (database.equipment || []).filter(item => !OPERATIONAL_DEMO_IDS.equipment.has(item
  .id));
  database.slots = (database.slots || []).filter(item => !OPERATIONAL_DEMO_IDS.slots.has(item.id));
  database.bookings = (database.bookings || []).filter(item => !OPERATIONAL_DEMO_IDS.bookings.has(item.id));
  database.ratings ||= [];
}

export function seedDatabase() {
  const existingDatabase = getDatabase();
  if (existingDatabase) {
    existingDatabase.registrations = (existingDatabase.registrations || []).filter(item => {
      return item.id !== "REG-2001" && item.email !== "quality@example.com";
    });
    existingDatabase.users = (existingDatabase.users || []).filter(item => {
      return item.id !== "USR-2001" && item.email !== "quality@example.com";
    });
    removeLegacyOperationalDemoData(existingDatabase);
    saveDatabase(existingDatabase);
    return;
  }

  saveDatabase({
    schemaVersion: 3,
    users: [{
      id: "ADM-001",
      name: "Administrator",
      email: "admin@pharmaflow.com",
      password: "Admin@123",
      role: "ADMIN",
      status: "APPROVED",
      labId: null
    }, {
      id: "USR-1001",
      name: "Requester Contact",
      email: "requester@novapharma.com",
      password: "Request@123",
      role: "REQUESTER",
      status: "APPROVED",
      labId: "LAB-R1"
    }, {
      id: "USR-1002",
      name: "Provider Contact",
      email: "provider@pharmaresearch.com",
      password: "Provider@123",
      role: "PROVIDER",
      status: "APPROVED",
      labId: "LAB-P1"
    }],
    laboratories: [{
      id: "LAB-R1",
      name: "Nova Pharma Lab",
      type: "REQUESTER",
      address: "Mumbai, Maharashtra",
      licence: "LIC-REQ-2026-014",
      authority: "State Drugs Control Authority",
      issue: "2026-01-01",
      expiry: "2028-12-31",
      status: "ACTIVE",
      verified: true,
      approvalState: "APPROVED",
      description: "Pharmaceutical laboratory requesting external analytical services.",
      contact: "Requester Contact",
      mobile: "9876543210"
    }, {
      id: "LAB-P1",
      name: "Pharma Research Lab",
      type: "PROVIDER",
      address: "Pune, Maharashtra",
      licence: "LIC-2026-001",
      authority: "State Drugs Control Authority",
      issue: "2026-01-01",
      expiry: "2028-12-31",
      status: "ACTIVE",
      verified: true,
      approvalState: "APPROVED",
      description: "Verified analytical laboratory.",
      contact: "Provider Contact",
      mobile: "9876500001"
    }],
    registrations: [],
    equipment: [],
    slots: [],
    bookings: [],
    ratings: []
  });
}