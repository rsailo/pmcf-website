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
  if (dobInput) dobInput.value = data.dateOfBirth ? new Date(data.dateOfBirth).toISOString().slice(0,10) : '';
  if (parentNameInput) parentNameInput.value = data.parentName || '';
  if (parentContactInput) parentContactInput.value = data.parentContact || '';

  // role, status, joined
  const roleInput = document.getElementById('role');
  const statusSelect = document.getElementById('status');
  const joinedInput = document.getElementById('joinedAt');
  if (roleInput) roleInput.value = data.role || 'member';
  if (statusSelect) statusSelect.value = data.status || 'active';
  if (joinedInput) joinedInput.value = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '';

  // Handle Awm chhan
  if (["Zirlai", "Hnathawk"].includes(data.awmChhan)) {
    awmSelect.value = data.awmChhan;
  } else {
    awmSelect.value = "Others";
    otherGroup.style.display = "block";
    otherInput.value = data.awmChhan;
    otherInput.required = true;
  }

  // Tuna status
  tunaStatus.value = data.tunaStatus;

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
    tunaStatus: tunaStatus.value,
    status: document.getElementById('status') ? document.getElementById('status').value : undefined,
    dateOfBirth: document.getElementById('dateOfBirth') ? document.getElementById('dateOfBirth').value : undefined,
    parentName: document.getElementById('parentName') ? document.getElementById('parentName').value : undefined,
    parentContact: document.getElementById('parentContact') ? document.getElementById('parentContact').value : undefined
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
