import {
  seedDatabase
} from "../data/mock-data.js";
import {
  getDatabase,
  saveDatabase,
  setSession
} from "../shared/storage.js";
import {
  validators,
  clearErrors,
  setError
} from "../shared/validation.js";
import {
  openOverlay,
  closeOverlay
} from "../shared/modal.js";
seedDatabase();
const form = document.getElementById("loginForm");
let recoveryUser = null;
let recoveryAttempts = 0;
togglePassword.onclick = () => {
  const showPassword = password.type === "password";
  password.type = showPassword ? "text" : "password";
  togglePassword.classList.toggle("is-visible", showPassword);
  togglePassword.setAttribute("aria-pressed", String(showPassword));
  togglePassword.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
};
form.onsubmit = event => {
  event.preventDefault();
  sessionStorage.removeItem("deactivatedAccountUserId");
  clearErrors(form);
  message.innerHTML = "";
  if (!validators.email(email.value)) setError(form, "email", "Enter a valid email address.");
  if (!password.value) setError(form, "password", "Password is required.");
  if (!validators.email(email.value) || !password.value) return;
  const database = getDatabase();
  const user = database.users.find(item => item.email === email.value && item.password === password.value);
  if (!user) {
    message.innerHTML =
      '<div class="login-error" role="alert">Invalid email address or password. Please try again.</div>';
    return;
  }
  const laboratory = (database.laboratories || []).find(item => item.id === user.labId);
  if (user.status === "INACTIVE" || laboratory?.status === "INACTIVE") {
    sessionStorage.setItem("deactivatedAccountUserId", user.id);
    location.href = "account-deactivated.html";
    return;
  }
  if (["PENDING", "REJECTED"].includes(user.status)) {
    const registration = (database.registrations || []).find(item => item.userId === user.id);
    if (registration) sessionStorage.setItem("registrationId", registration.id);
    location.href = "registration-status.html";
    return;
  }
  if (user.status !== "APPROVED") {
    message.innerHTML =
      '<div class="login-error">The account is inactive. Contact the Administrator.</div>';
    return;
  }
  setSession(user);
  location.href = {
    ADMIN: "../admin/dashboard.html",
    REQUESTER: "../requester/dashboard.html",
    PROVIDER: "../provider/dashboard.html"
  } [user.role];
};

function emailStep() {
  recoveryTitle.textContent = "Recover Password";
  recoveryBody.innerHTML =
    `<p class="muted">Enter the registered email address to continue with security-question verification.</p><div class="form-group"><label class="required">Registered Email Address</label><input class="form-control" id="recoveryEmail" type="email"><div class="field-error" id="recoveryError"></div></div><div class="actions"><button class="btn" id="cancelRecovery" type="button">Cancel</button><button class="btn btn-primary" id="continueRecovery" type="button">Continue</button></div>`;
  cancelRecovery.onclick = () => closeOverlay("recoveryOverlay");
  continueRecovery.onclick = () => {
    recoveryUser = getDatabase().users.find(user => user.email === recoveryEmail.value);
    if (!recoveryUser?.security) {
      recoveryError.textContent = "Registered account not found.";
      return;
    }
    questionStep();
  };
}

function normalizeSecurityQuestions(user) {
  const standardQuestions = [
    "What was the name of your first school?",
    "What is your favourite sport?",
    "In which city were you born?",
    "What is your favourite food?",
    "What is the name of a memorable place?"
  ];

  if (!Array.isArray(user.security)) return [];

  return user.security.map((entry, index) => {
    const fallbackQuestion = standardQuestions[index] ||
      `Security Question ${index + 1}`;

    if (entry && typeof entry === "object") {
      const savedQuestion = String(entry.question || "").trim();
      const normalizedQuestion = savedQuestion.toLowerCase();
      const isGenericQuestion = !savedQuestion ||
        /^security question \d+/.test(normalizedQuestion) ||
        normalizedQuestion.includes("legacy account") ||
        normalizedQuestion.includes("question text was stored");

      return {
        question: isGenericQuestion ? fallbackQuestion : savedQuestion,
        answer: String(entry.answer || "").trim().toLowerCase()
      };
    }

    return {
      question: fallbackQuestion,
      answer: String(entry || "").trim().toLowerCase()
    };
  });
}

function questionStep() {
  const securityQuestions = normalizeSecurityQuestions(recoveryUser).slice(0, 3);

  recoveryTitle.textContent = "Verify Security Answers";
  recoveryBody.innerHTML = `
    <p class="muted">
      Answer the same questions configured during registration.
      Three failed attempts block this recovery session.
    </p>
    ${securityQuestions.map((entry, index) => `
      <div class="form-group">
        <label class="required" for="securityAnswer${index}">${entry.question}</label>
        <input class="form-control" id="securityAnswer${index}" autocomplete="off">
      </div>
    `).join("")}
    <div class="field-error" id="securityRecoveryError"></div>
    <p class="help" id="attemptMessage">Attempts remaining: ${3 - recoveryAttempts}</p>
    <div class="actions">
      <button class="btn" id="backRecovery" type="button">Back</button>
      <button class="btn btn-primary" id="verifyAnswers" type="button">Verify Answers</button>
    </div>
  `;

  backRecovery.onclick = emailStep;
  verifyAnswers.onclick = () => {
    const allAnswered = securityQuestions.every((_, index) => {
      return document.getElementById(`securityAnswer${index}`).value.trim();
    });

    if (!allAnswered) {
      securityRecoveryError.textContent = "Answer all displayed security questions.";
      return;
    }

    const correct = securityQuestions.every((entry, index) => {
      const enteredAnswer = document
        .getElementById(`securityAnswer${index}`)
        .value
        .trim()
        .toLowerCase();
      return entry.answer === enteredAnswer;
    });

    if (!correct) {
      recoveryAttempts += 1;
      securityRecoveryError.textContent = "One or more answers are incorrect.";
      attemptMessage.textContent = `Attempts remaining: ${Math.max(0, 3 - recoveryAttempts)}`;
      if (recoveryAttempts >= 3) verifyAnswers.disabled = true;
      return;
    }

    passwordStep();
  };
}

function passwordVisibilityButton(buttonId, inputId) {
  return `
    <button
      id="${buttonId}"
      type="button"
      aria-label="Show password"
      aria-pressed="false"
      data-password-input="${inputId}"
      style="position:absolute;top:50%;right:10px;z-index:20;display:grid;place-items:center;width:36px;height:36px;padding:0;transform:translateY(-50%);border:0;border-radius:6px;background:#ffffff;color:#526a75;cursor:pointer"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" style="display:block;width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;pointer-events:none">
        <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path>
        <circle cx="12" cy="12" r="2.75"></circle>
      </svg>
    </button>
  `;
}

const RECOVERY_EYE_OPEN = `
  <svg viewBox="0 0 24 24" aria-hidden="true" style="display:block;width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;pointer-events:none">
    <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path>
    <circle cx="12" cy="12" r="2.75"></circle>
  </svg>
`;

const RECOVERY_EYE_CLOSED = `
  <svg viewBox="0 0 24 24" aria-hidden="true" style="display:block;width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;pointer-events:none">
    <path d="M3 3l18 18"></path>
    <path d="M10.7 6.15A10.3 10.3 0 0 1 12 6c6 0 9.5 6 9.5 6a16.8 16.8 0 0 1-2.25 3"></path>
    <path d="M6.15 6.15C3.85 7.7 2.5 12 2.5 12s3.5 6 9.5 6a9.9 9.9 0 0 0 4.05-.85"></path>
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path>
  </svg>
`;

function bindRecoveryPasswordToggle(buttonId) {
  const button = document.getElementById(buttonId);
  const input = document.getElementById(button.dataset.passwordInput);

  button.addEventListener("click", () => {
    const showPassword = input.type === "password";
    input.type = showPassword ? "text" : "password";
    button.innerHTML = showPassword ? RECOVERY_EYE_CLOSED : RECOVERY_EYE_OPEN;
    button.setAttribute("aria-pressed", String(showPassword));
    button.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
    input.focus({
      preventScroll: true
    });
    input.setSelectionRange(input.value.length, input.value.length);
  });
}

function passwordStep() {
  recoveryTitle.textContent = "Create New Password";
  recoveryBody.innerHTML = `
    <p class="muted">
      Use at least 8 characters with uppercase, lowercase, a number, and a special character.
    </p>
    <div class="form-group">
      <label class="required" for="newPassword">New Password</label>
      <div class="password-control" style="position:relative;width:100%">
        <input class="form-control" id="newPassword" type="password" autocomplete="new-password" style="padding-right:58px">
        ${passwordVisibilityButton("toggleNewPassword", "newPassword")}
      </div>
    </div>
    <div class="form-group">
      <label class="required" for="confirmNewPassword">Confirm New Password</label>
      <div class="password-control" style="position:relative;width:100%">
        <input class="form-control" id="confirmNewPassword" type="password" autocomplete="new-password" style="padding-right:58px">
        ${passwordVisibilityButton("toggleConfirmNewPassword", "confirmNewPassword")}
      </div>
    </div>
    <div class="field-error" id="passwordRecoveryError" role="alert"></div>
    <div class="actions">
      <button class="btn" id="cancelPassword" type="button">Cancel</button>
      <button class="btn btn-primary" id="resetPassword" type="button">Reset Password</button>
    </div>
  `;

  bindRecoveryPasswordToggle("toggleNewPassword");
  bindRecoveryPasswordToggle("toggleConfirmNewPassword");

  cancelPassword.onclick = () => closeOverlay("recoveryOverlay");
  resetPassword.onclick = () => {
    passwordRecoveryError.textContent = "";

    if (!validators.password(newPassword.value)) {
      passwordRecoveryError.textContent = "The password does not meet the security rule.";
      return;
    }
    if (newPassword.value !== confirmNewPassword.value) {
      passwordRecoveryError.textContent = "Passwords do not match.";
      return;
    }

    const database = getDatabase();
    database.users.find(user => user.id === recoveryUser.id).password = newPassword.value;
    saveDatabase(database);
    successStep();
  };
}

function successStep() {
  recoveryTitle.textContent = "Password Reset Successfully";
  recoveryBody.innerHTML =
    `<div style="text-align:center;padding:24px 0"><div style="font-size:42px;color:var(--success)">✓</div><p class="muted">Use the new password to login to PharmaFlow.</p><button class="btn btn-primary" id="returnToLogin" type="button" style="width:100%">Return to Login</button></div>`;
  returnToLogin.onclick = () => closeOverlay("recoveryOverlay");
}
forgotPassword.onclick = () => {
  recoveryAttempts = 0;
  recoveryUser = null;
  emailStep();
  openOverlay("recoveryOverlay");
};