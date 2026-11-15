import {
  initializePage
} from "../shared/app.js";
import {
  getDatabase
} from "../shared/storage.js";

export function initRequester() {
  const session = initializePage("REQUESTER");
  if (!session) return null;

  const database = getDatabase();
  const laboratory = database.laboratories.find(item => item.id === session.labId);

  document.querySelectorAll("[data-laboratory-name]").forEach(element => {
    element.textContent = laboratory?.name || session.name;
  });
  document.querySelectorAll("[data-user-email]").forEach(element => {
    element.textContent = session.email;
  });

  const openBookings = database.bookings.filter(booking => {
    return booking.requesterLabId === session.labId &&
      ![
        "SERVICE_COMPLETED",
        "BOOKING_REJECTED",
        "CANCELLED_BY_REQUESTER",
        "CANCELLED_BY_PROVIDER"
      ].includes(booking.status);
  }).length;

  document.querySelectorAll('[data-count-for="My Testing Requests"]').forEach(element => {
    element.textContent = openBookings || "";
  });

  return session;
}

export function equipmentFor(database, equipmentId) {
  return database.equipment.find(equipment => equipment.id === equipmentId);
}

export function serviceFor(database, serviceId) {
  for (const equipment of database.equipment) {
    const service = equipment.services.find(item => item.id === serviceId);
    if (service) return service;
  }
  return null;
}

export function providerRating(database, providerLabId) {
  const ratings = database.ratings.filter(rating => rating.providerLabId === providerLabId);
  if (!ratings.length) return null;
  return ratings.reduce((total, rating) => total + rating.rating, 0) / ratings.length;
}

export function isApprovedActiveProvider(database, laboratory) {
  if (!laboratory || laboratory.type !== "PROVIDER") return false;
  const linkedUser = database.users.find(user => user.labId === laboratory.id);
  const approved = Boolean(laboratory.approved) ||
    laboratory.approvalState === "APPROVED" ||
    linkedUser?.status === "APPROVED";
  return approved && laboratory.verified === true && laboratory.status === "ACTIVE";
}

export function todayAsLocalDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}