import {
  seedDatabase
} from "../data/mock-data.js";
import {
  getDatabase,
  saveDatabase
} from "../shared/storage.js";

seedDatabase();

const recovery = document.getElementById("recovery");
const recoveryMessage = document.getElementById("recoveryMessage");
let currentUser = null;
let attempts = 0;

function showEmailStep() {
  recovery.innerHTML = `
    <div class="form-group">
      <label class="required">Registered Email</label>
      <input class="form-control" id="recoveryEmail" />
    </div>
    <div class="actions">
      <a class="btn" href="login.html">Back</a>
      <button class="btn btn-primary" id="continueButton" type="button">Continue</button>
    </div>
  `;

  document.getElementById("continueButton").addEventListener("click", () => {
    const email = document.getElementById("recoveryEmail").value;
    currentUser = getDatabase().users.find(user => user.email === email);

    if (!currentUser?.security) {
      recoveryMessage.innerHTML = '<div class="notice error">Registered account not found.</div>';
      return;
    }

    showQuestionStep();
  });
}

function showQuestionStep() {
  recovery.innerHTML = currentUser.security.slice(0, 3).map((_, index) => `
    <div class="form-group">
      <label>Security Answer ${index + 1}</label>
      <input class="form-control" id="answer${index}" />
    </div>
  `).join("") + `
    <div class="actions">
      <button class="btn btn-primary" id="verifyButton" type="button">Verify Answers</button>
    </div>
  `;

  document.getElementById("verifyButton").addEventListener("click", event => {
    const correct = currentUser.security.slice(0, 3).every((answer, index) => {
      return answer === document.getElementById(`answer${index}`).value.trim().toLowerCase();
    });

    if (!correct) {
      attempts += 1;
      recoveryMessage.innerHTML =
        `<div class="notice error">Incorrect answers. ${3 - attempts} attempts remaining.</div>`;
      if (attempts >= 3) event.currentTarget.disabled = true;
      return;
    }

    showPasswordStep();
  });
}

function showPasswordStep() {
  recovery.innerHTML = `
    <div class="form-group">
      <label>New Password</label>
      <input class="form-control" id="newPassword" type="password" />
    </div>
    <div class="form-group">
      <label>Confirm New Password</label>
      <input class="form-control" id="confirmPassword" type="password" />
    </div>
    <div class="actions">
      <button class="btn btn-primary" id="resetPasswordButton" type="button">Reset Password</button>
    </div>
  `;

  document.getElementById("resetPasswordButton").addEventListener("click", () => {
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      recoveryMessage.innerHTML =
        '<div class="notice error">Enter matching passwords with at least 8 characters.</div>';
      return;
    }

    const database = getDatabase();
    database.users.find(user => user.id === currentUser.id).password = newPassword;
    saveDatabase(database);
    recovery.innerHTML = `
      <div class="notice success">Password Reset Successfully.</div>
      <a class="btn btn-primary" href="login.html">Return to Login</a>
    `;
    recoveryMessage.innerHTML = "";
  });
}

showEmailStep();