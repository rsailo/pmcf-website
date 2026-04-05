const userRaw = localStorage.getItem("user");
let email = localStorage.getItem("memberEmail");
if (!email && userRaw) {
  try {
    const user = JSON.parse(userRaw);
    email = user.email || "";
  } catch (err) {
    email = "";
  }
}
if (!email) {
  window.location.href = "/login.html";
}

const awmSelect = document.getElementById("awmChhan");
const otherGroup = document.getElementById("otherReasonGroup");
const otherInput = document.getElementById("otherReason");
const tunaStatusSelect = document.getElementById("tunaStatus");
const pmcfProgramRoleOtherToggle = document.getElementById("pmcfProgramRoleOtherToggle");
const pmcfProgramRoleOtherGroup = document.getElementById("pmcfProgramRoleOtherGroup");
const pmcfProgramRoleOtherInput = document.getElementById("pmcfProgramRoleOther");
const PROGRAM_ROLE_OPTIONS = [
  "Ṭantu (Bible Reading & Prayer)",
  "Receptionist/Ushering",
  "Zai Hruai (Worship Lead)",
  "Zai (Singing)",
  "Hla Hril",
  "Guitarist",
  "Bassist",
  "Keyboardist",
  "Drummer",
  "Khuangpu"
];

function canonicalizeTunaStatus(value) {
  const normalized = String(value || "Awm mek(Present)")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

  if (normalized === "awmtawhloleftpune" || normalized === "awmtawhlo") {
    return "Awm tawh lo(Left Pune)";
  }

  return "Awm mek(Present)";
}

function normalizeAwmChhan(value) {
  const raw = String(value || "").trim();
  const normalized = raw.toLowerCase();

  if (["zirlai", "zirlai (studies)"].includes(normalized)) return "Zirlai";
  if (["hna", "hna (employment)", "hnathawk", "hnathawk (employment)"].includes(normalized)) return "Hna";
  if (["chhungkua", "chhungkua (family)"].includes(normalized)) return "Chhungkua";
  if (normalized === "others") return "Others";

  return raw;
}

/* ================= TOGGLE OTHERS ================= */
awmSelect.addEventListener("change", () => {
  if (awmSelect.value === "Others") {
    otherGroup.style.display = "block";
    otherInput.required = true;
  } else {
    otherGroup.style.display = "none";
    otherInput.required = false;
    otherInput.value = "";
  }
});

function toggleProgramRoleOtherField() {
  const showOther = pmcfProgramRoleOtherToggle?.checked;
  if (!pmcfProgramRoleOtherGroup || !pmcfProgramRoleOtherInput) return;
  pmcfProgramRoleOtherGroup.style.display = showOther ? "block" : "none";
  pmcfProgramRoleOtherInput.required = Boolean(showOther);
  if (!showOther) {
    pmcfProgramRoleOtherInput.value = "";
  }
}

pmcfProgramRoleOtherToggle?.addEventListener("change", toggleProgramRoleOtherField);

function setSelectedProgramRoles(selectedRoles = []) {
  const normalizedRoles = Array.isArray(selectedRoles) ? selectedRoles.filter(Boolean) : [];
  const roleSet = new Set(normalizedRoles);
  let otherRole = "";

  document.querySelectorAll('input[name="pmcfProgramRoles"]').forEach((input) => {
    if (input.value === "__other__") {
      return;
    }
    input.checked = roleSet.has(input.value);
  });

  otherRole = normalizedRoles.find((role) => !PROGRAM_ROLE_OPTIONS.includes(role)) || "";
  if (pmcfProgramRoleOtherToggle) {
    pmcfProgramRoleOtherToggle.checked = Boolean(otherRole);
  }
  if (pmcfProgramRoleOtherInput) {
    pmcfProgramRoleOtherInput.value = otherRole;
  }
  toggleProgramRoleOtherField();
}

function getSelectedProgramRoles() {
  const selectedRoles = Array.from(document.querySelectorAll('input[name="pmcfProgramRoles"]:checked'))
    .map((input) => input.value)
    .filter((value) => value !== "__other__");

  if (pmcfProgramRoleOtherToggle?.checked) {
    const customRole = String(pmcfProgramRoleOtherInput?.value || "").trim();
    if (customRole) {
      selectedRoles.push(customRole);
    }
  }

  return selectedRoles;
}

/* ================= LOAD PROFILE ================= */
async function loadProfile() {
  const res = await fetch(`/api/member/profile?email=${email}`);
  const data = await res.json();

  name.value = data.name || "";
  phone.value = data.phone || "";
  document.getElementById("email").value = data.email || "";
  puneAddress.value = data.puneAddress || "";
  mizoramAddress.value = data.mizoramAddress || "";
  // DOB and parent
  const dobInput = document.getElementById('dateOfBirth');
  const parentNameInput = document.getElementById('parentName');
  const parentContactInput = document.getElementById('parentContact');
  const emergencyContactNameInput = document.getElementById('emergencyContactName');
  const emergencyContactNumberInput = document.getElementById('emergencyContactNumber');
  const puneSinceDateInput = document.getElementById('puneSinceDate');
  if (dobInput) dobInput.value = data.dateOfBirth ? new Date(data.dateOfBirth).toISOString().slice(0,10) : '';
  if (parentNameInput) parentNameInput.value = data.parentName || '';
  if (parentContactInput) parentContactInput.value = data.parentContact || '';
  if (emergencyContactNameInput) emergencyContactNameInput.value = data.emergencyContactName || '';
  if (emergencyContactNumberInput) emergencyContactNumberInput.value = data.emergencyContactNumber || '';
  if (puneSinceDateInput) puneSinceDateInput.value = data.puneSinceDate ? new Date(data.puneSinceDate).toISOString().slice(0,10) : '';

  // role, status, joined
  const roleInput = document.getElementById('role');
  const joinedInput = document.getElementById('joinedAt');
  if (roleInput) roleInput.value = data.role || 'member';
  if (joinedInput) joinedInput.value = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '';

  // Handle Awm chhan
  const canonicalAwmChhan = normalizeAwmChhan(data.awmChhan);
  if (["Zirlai", "Hna", "Chhungkua"].includes(canonicalAwmChhan)) {
    awmSelect.value = canonicalAwmChhan;
  } else {
    awmSelect.value = "Others";
    otherGroup.style.display = "block";
    otherInput.value = data.awmChhan;
    otherInput.required = true;
  }

  // Tuna status
  tunaStatusSelect.value = canonicalizeTunaStatus(data.tunaStatus);
  setSelectedProgramRoles(data.pmcfProgramRoles || []);

  // ensure floating labels show as filled when we set values
  setHasValueOnGroups();
}

function setHasValueOnGroups() {
  const groups = Array.from(document.querySelectorAll('.input-group'));
  groups.forEach((g) => {
    const input = g.querySelector('input, select');
    if (!input) return;
    const val = (input.value || '').toString().trim();
    if (val) g.classList.add('has-value');
    else g.classList.remove('has-value');
  });
}

loadProfile();

/* ================= UPDATE PROFILE ================= */
profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const finalAwm =
    awmSelect.value === "Others" ? otherInput.value : awmSelect.value;

  const payload = {
    email,
    name: name.value,
    phone: phone.value,
    puneAddress: puneAddress.value,
    mizoramAddress: mizoramAddress.value,
    awmChhan: finalAwm,
    tunaStatus: tunaStatusSelect.value,
    dateOfBirth: document.getElementById('dateOfBirth') ? document.getElementById('dateOfBirth').value : undefined,
    parentName: document.getElementById('parentName') ? document.getElementById('parentName').value : undefined,
    parentContact: document.getElementById('parentContact') ? document.getElementById('parentContact').value : undefined,
    emergencyContactName: document.getElementById('emergencyContactName') ? document.getElementById('emergencyContactName').value : undefined,
    emergencyContactNumber: document.getElementById('emergencyContactNumber') ? document.getElementById('emergencyContactNumber').value : undefined,
    puneSinceDate: document.getElementById('puneSinceDate') ? document.getElementById('puneSinceDate').value : undefined,
    pmcfProgramRoles: getSelectedProgramRoles()
  };

  const res = await fetch("/api/member/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  alert(data.msg || "Profile updated");

  window.location.href = "/";
});
